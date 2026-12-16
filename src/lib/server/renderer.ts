import fs from "fs/promises";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import {
  CaptionCue,
  FORMAT_OPTIONS,
  STRICT_MAX_DURATION_SEC,
  VideoScene,
  VideoSettings,
} from "@/types/video";
import { MotionSceneSpec, RemotionCompositionProps } from "@/remotion/types";

const execFileAsync = promisify(execFile);

function getDimensions(format: VideoSettings["format"]): { width: number; height: number } {
  const found = FORMAT_OPTIONS.find((f) => f.value === format);
  return found ? { width: found.width, height: found.height } : { width: 1080, height: 1920 };
}

function escapeFfmpegFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/:/g, "\\:");
}

export async function probeDurationSec(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const parsed = Number(stdout.trim());
  return Number.isFinite(parsed) ? Number(parsed.toFixed(2)) : 0;
}

export async function renderMotionVideoWithRemotion(params: {
  title: string;
  motionScenes: MotionSceneSpec[];
  captions: CaptionCue[];
  accentColor: string;
  tickerText: string;
  diagonalTickerText: string;
  masterAudioPath: string;
  settings: VideoSettings;
  workDir: string;
  outputMp4Path: string;
}): Promise<{ actualDurationSec: number; engine: "remotion" | "ffmpeg-fallback" }> {
  const {
    title,
    motionScenes,
    captions,
    accentColor,
    tickerText,
    diagonalTickerText,
    masterAudioPath,
    settings,
    workDir,
    outputMp4Path,
  } = params;

  const fps = 30;
  const targetDuration = Math.min(STRICT_MAX_DURATION_SEC, Math.max(1, settings.durationSec));
  const { width, height } = getDimensions(settings.format);
  const totalFrames = Math.min(
    STRICT_MAX_DURATION_SEC * fps,
    Math.max(fps, motionScenes.reduce((a, s) => a + s.durationInFrames, 0))
  );

  // Convert any local scene image files into data URIs so Remotion Chromium loads them reliably
  const hydratedScenes: MotionSceneSpec[] = await Promise.all(
    motionScenes.map(async (sc) => {
      if (sc.imageSrc && !sc.imageSrc.startsWith("data:") && !sc.imageSrc.startsWith("http")) {
        try {
          const buf = await fs.readFile(sc.imageSrc);
          const ext = sc.imageSrc.endsWith(".png") ? "png" : "jpeg";
          return { ...sc, imageSrc: `data:image/${ext};base64,${buf.toString("base64")}` };
        } catch {
          return { ...sc, imageSrc: undefined };
        }
      }
      return sc;
    })
  );

  const props: RemotionCompositionProps = {
    title,
    format: settings.format,
    width,
    height,
    fps,
    durationInFrames: totalFrames,
    accentColor,
    tickerText,
    diagonalTickerText,
    scenes: hydratedScenes,
    captions,
    showBottomCaptions: true,
  };

  await fs.mkdir(workDir, { recursive: true });
  await fs.mkdir(path.dirname(outputMp4Path), { recursive: true });

  const propsPath = path.join(workDir, "remotion-props.json");
  const silentVideoPath = path.join(workDir, "remotion-silent.mp4");
  await fs.writeFile(propsPath, JSON.stringify(props), "utf8");

  const scriptPath = path.resolve(process.cwd(), "scripts", "render-remotion.mjs");
  await execFileAsync("node", [scriptPath, propsPath, silentVideoPath], {
    timeout: 240_000,
    maxBuffer: 10 * 1024 * 1024,
  });

  // Mux Remotion video + FFmpeg master audio (voiceover + ducked music + SFX) with strict -t <= 60s
  await execFileAsync("ffmpeg", [
    "-y",
    "-i",
    silentVideoPath,
    "-i",
    masterAudioPath,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-t",
    String(targetDuration),
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    outputMp4Path,
  ]);

  const probed = await probeDurationSec(outputMp4Path);
  if (probed > STRICT_MAX_DURATION_SEC + 0.5) {
    throw new Error(
      `Rendered video exceeded 60s limit (${probed}s). Aborting per strict 60s policy.`
    );
  }

  return {
    actualDurationSec: Math.min(STRICT_MAX_DURATION_SEC, probed || targetDuration),
    engine: "remotion",
  };
}

// Legacy FFmpeg fallback kept for resilience
export async function renderFinalMp4(params: {
  scenes: VideoScene[];
  sceneImagePaths: string[];
  voiceoverPath: string;
  assPath: string;
  settings: VideoSettings;
  workDir: string;
  outputMp4Path: string;
}): Promise<{ actualDurationSec: number }> {
  const {
    scenes,
    sceneImagePaths,
    voiceoverPath,
    assPath,
    settings,
    workDir,
    outputMp4Path,
  } = params;

  const targetDuration = Math.min(STRICT_MAX_DURATION_SEC, Math.max(1, settings.durationSec));
  const { width, height } = getDimensions(settings.format);
  const fps = 30;

  const clipPaths: string[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const imgPath = sceneImagePaths[i];
    const clipPath = path.join(workDir, `clip-${i + 1}.mp4`);
    const frames = Math.max(fps, Math.round(scene.durationSec * fps));

    await execFileAsync("ffmpeg", [
      "-y",
      "-loop",
      "1",
      "-i",
      imgPath,
      "-vf",
      `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${
        width * 2
      }:${height * 2},zoompan=z='min(zoom+0.0008,1.12)':d=${frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${width}x${height}:fps=${fps},format=yuv420p`,
      "-t",
      String(scene.durationSec),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-pix_fmt",
      "yuv420p",
      clipPath,
    ]);
    clipPaths.push(clipPath);
  }

  const concatListPath = path.join(workDir, "concat.txt");
  const concatBody = clipPaths
    .map((p) => `file '${p.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`)
    .join("\n");
  await fs.writeFile(concatListPath, concatBody, "utf8");

  const videoOnlyPath = path.join(workDir, "video-only.mp4");
  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    concatListPath,
    "-t",
    String(targetDuration),
    "-c",
    "copy",
    videoOnlyPath,
  ]);

  await fs.mkdir(path.dirname(outputMp4Path), { recursive: true });
  const escapedAss = escapeFfmpegFilterPath(assPath);

  await execFileAsync("ffmpeg", [
    "-y",
    "-i",
    videoOnlyPath,
    "-i",
    voiceoverPath,
    "-vf",
    `ass='${escapedAss}'`,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-t",
    String(targetDuration),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    outputMp4Path,
  ]);

  const probed = await probeDurationSec(outputMp4Path);
  if (probed > STRICT_MAX_DURATION_SEC + 0.5) {
    throw new Error(`Rendered video exceeded 60s limit (${probed}s).`);
  }

  return { actualDurationSec: Math.min(STRICT_MAX_DURATION_SEC, probed || targetDuration) };
}
