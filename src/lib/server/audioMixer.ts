import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { MotionSceneSpec } from "@/remotion/types";

const execFileAsync = promisify(execFile);

async function synthesizeWhooshSfx(outPath: string): Promise<void> {
  // Smooth 0.38s aerodynamic swoosh for scene transitions
  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "anoisesrc=color=pink:sample_rate=44100:duration=0.38",
    "-af",
    "bandpass=f=850:width_type=h:w=700,afade=t=in:st=0:d=0.14,afade=t=out:st=0.16:d=0.22,volume=0.32",
    outPath,
  ]);
}

async function synthesizePopSfx(outPath: string): Promise<void> {
  // Crisp 0.08s UI pop/click cue for checkboxes, cards, and cursor taps
  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "aevalsrc=0.35*sin(2*PI*880*t)*exp(-40*t)+0.2*sin(2*PI*1320*t)*exp(-55*t):s=44100:d=0.09",
    "-af",
    "afade=t=out:st=0.04:d=0.05",
    outPath,
  ]);
}

async function synthesizeUpbeatMusic(
  trackId: string,
  durationSec: number,
  outPath: string
): Promise<void> {
  // Clean rhythmic ambient/corporate bed synthesized locally with FFmpeg
  const expr =
    trackId === "cinematic-soft"
      ? "aevalsrc=0.12*sin(2*PI*146.83*t)+0.08*sin(2*PI*220*t)+0.05*sin(2*PI*293.66*t):s=44100:d="
      : trackId === "uplifting-pulse"
      ? "aevalsrc=(0.11*sin(2*PI*220*t)+0.07*sin(2*PI*330*t))*(0.55+0.45*sin(2*PI*2*t))+0.05*sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*4*t)):s=44100:d="
      : "aevalsrc=(0.10*sin(2*PI*174.61*t)+0.07*sin(2*PI*261.63*t)+0.04*sin(2*PI*349.23*t))*(0.65+0.35*sin(2*PI*1.5*t)):s=44100:d=";

  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `${expr}${durationSec}`,
    "-af",
    `lowpass=f=1100,afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(
      0,
      durationSec - 1.2
    )}:d=1.2`,
    outPath,
  ]);
}

export async function buildMasterAudioTrack(params: {
  voiceoverPath: string;
  scenes: MotionSceneSpec[];
  musicTrack: string;
  musicVolume: number;
  durationSec: number;
  fps: number;
  workDir: string;
}): Promise<string> {
  const {
    voiceoverPath,
    scenes,
    musicTrack,
    musicVolume,
    durationSec,
    fps,
    workDir,
  } = params;

  const whooshPath = path.join(workDir, "sfx_whoosh.wav");
  const popPath = path.join(workDir, "sfx_pop.wav");
  const bgmPath = path.join(workDir, "bgm_bed.wav");
  const masterPath = path.join(workDir, "master_audio.m4a");

  await synthesizeWhooshSfx(whooshPath);
  await synthesizePopSfx(popPath);

  const hasMusic = musicTrack !== "none" && musicVolume > 0;
  if (hasMusic) {
    await synthesizeUpbeatMusic(musicTrack, durationSec, bgmPath);
  }

  // Collect SFX timing events in milliseconds (max 12 events to keep filtergraph clean)
  const sfxEvents: { type: "whoosh" | "pop"; ms: number }[] = [];
  for (let i = 1; i < scenes.length; i++) {
    const ms = Math.round((scenes[i].startFrame / fps) * 1000);
    sfxEvents.push({ type: "whoosh", ms });
  }
  for (const sc of scenes) {
    for (const relF of sc.sfxFrames) {
      if (sfxEvents.length < 14) {
        const ms = Math.round(((sc.startFrame + relF) / fps) * 1000);
        if (ms > 150 && ms < durationSec * 1000 - 200) {
          sfxEvents.push({ type: "pop", ms });
        }
      }
    }
  }

  const inputs = ["-i", voiceoverPath];
  const filterParts: string[] = [];
  const mixLabels: string[] = ["[voice]"];

  if (hasMusic) {
    inputs.push("-i", bgmPath);
    const bgmGain = Math.min(1, Math.max(0, musicVolume / 100)) * 0.42;
    // Duck music gently whenever voiceover speaks using sidechaincompress
    filterParts.push(
      `[0:a]asplit=2[voice][vsc]`,
      `[1:a]volume=${bgmGain.toFixed(3)}[bgmraw]`,
      `[bgmraw][vsc]sidechaincompress=threshold=0.03:ratio=4:attack=25:release=250[bgmducked]`
    );
    mixLabels.push("[bgmducked]");
  } else {
    filterParts.push(`[0:a]acopy[voice]`);
  }

  // Append SFX inputs with adelay
  let inputIdx = hasMusic ? 2 : 1;
  sfxEvents.forEach((ev, idx) => {
    inputs.push("-i", ev.type === "whoosh" ? whooshPath : popPath);
    const lbl = `[sfx${idx}]`;
    const vol = ev.type === "whoosh" ? "0.45" : "0.38";
    filterParts.push(
      `[${inputIdx}:a]adelay=${ev.ms}|${ev.ms},volume=${vol}${lbl}`
    );
    mixLabels.push(lbl);
    inputIdx++;
  });

  filterParts.push(
    `${mixLabels.join("")}amix=inputs=${mixLabels.length}:duration=longest:normalize=0[mixed]`,
    `[mixed]apad,atrim=0:${durationSec},loudnorm=I=-16:TP=-1.5:LRA=11[out]`
  );

  await execFileAsync("ffmpeg", [
    "-y",
    ...inputs,
    "-filter_complex",
    filterParts.join(";"),
    "-map",
    "[out]",
    "-t",
    String(durationSec),
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    masterPath,
  ]);

  return masterPath;
}
