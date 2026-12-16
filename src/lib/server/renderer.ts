import fs from "fs/promises";
import os from "os";
import path from "path";
import { execFile, spawn } from "child_process";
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

export interface RemotionProgressUpdate {
  pct: number;
  renderedFrames: number;
  totalFrames: number;
  etaSec: number;
}

function runRemotionWorker(
  scriptPath: string,
  propsPath: string,
  outputPath: string,
  onProgress?: (info: RemotionProgressUpdate) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("node", [scriptPath, propsPath, outputPath], {
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderrBuf = "";
    let stdoutPartial = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill("SIGKILL");
        reject(new Error("Remotion render timed out; switching to fast FFmpeg renderer."));
      }
    }, 210_000);

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutPartial += chunk.toString();
      const lines = stdoutPartial.split(/\r?\n/);
      stdoutPartial = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("REMOTION_PROGRESS:")) {
          const [, pctStr, rfStr, tfStr, etaStr] = line.split(":");
          const pct = Number(pctStr) || 0;
          const renderedFrames = Number(rfStr) || 0;
          const totalFrames = Number(tfStr) || 0;
          const etaSec = Number(etaStr) || 0;
          onProgress?.({ pct, renderedFrames, totalFrames, etaSec });
        }
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderrBuf += chunk.toString();
      if (stderrBuf.length > 4000) stderrBuf = stderrBuf.slice(-4000);
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (code === 0) resolve();
      else reject(new Error(`Remotion worker exited (${code}): ${stderrBuf.slice(-400)}`));
    });
  });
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
  fps?: number;
  workDir: string;
  outputMp4Path: string;
  onRenderProgress?: (info: RemotionProgressUpdate) => void;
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
    fps = 30,
    workDir,
    outputMp4Path,
    onRenderProgress,
  } = params;

  const targetDuration = Math.min(STRICT_MAX_DURATION_SEC, Math.max(1, settings.durationSec));
  const { width, height } = getDimensions(settings.format);
  const totalFrames = Math.min(
    STRICT_MAX_DURATION_SEC * fps,
    Math.max(fps, motionScenes.reduce((a, s) => a + s.durationInFrames, 0))
  );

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
  await runRemotionWorker(scriptPath, propsPath, silentVideoPath, onRenderProgress);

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

// Fast, low-RAM FFmpeg fallback (no heavy zoompan on low-CPU containers)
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
  const rawDims = getDimensions(settings.format);
  const isLowMemory =
    os.totalmem() < 1.5 * 1024 * 1024 * 1024 || Boolean(process.env.RENDER);
  const width = isLowMemory ? Math.round(rawDims.width * 0.6667) : rawDims.width;
  const height = isLowMemory ? Math.round(rawDims.height * 0.6667) : rawDims.height;

  const clipPaths: string[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const imgPath = sceneImagePaths[i];
    const clipPath = path.join(workDir, `clip-${i + 1}.mp4`);

    await execFileAsync("ffmpeg", [
      "-y",
      "-loop",
      "1",
      "-i",
      imgPath,
      "-vf",
      `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},format=yuv420p`,
      "-r",
      "24",
      "-t",
      String(scene.durationSec),
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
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
    "ultrafast",
    "-crf",
    "24",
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
