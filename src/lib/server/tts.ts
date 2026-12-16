import fs from "fs/promises";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { VideoLanguage, VoiceGender } from "@/types/video";

const execFileAsync = promisify(execFile);

function pickVoice(language: VideoLanguage, gender: VoiceGender): string {
  if (language === "hi") {
    return gender === "male" ? "hi-IN-MadhurNeural" : "hi-IN-SwaraNeural";
  }
  return gender === "male" ? "en-US-GuyNeural" : "en-US-JennyNeural";
}

function formatRate(speed: number): string {
  const pct = Math.round((speed - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export interface VoiceoverResult {
  audioPath: string;
  vttPath: string | null;
  usedFallback: boolean;
}

export async function generateVoiceover(
  fullScript: string,
  language: VideoLanguage,
  gender: VoiceGender,
  speed: number,
  durationSec: number,
  workDir: string
): Promise<VoiceoverResult> {
  await fs.mkdir(workDir, { recursive: true });
  const audioPath = path.join(workDir, "voiceover.mp3");
  const vttPath = path.join(workDir, "voiceover.vtt");

  const voice = pickVoice(language, gender);
  const rate = formatRate(speed);

  try {
    await execFileAsync(
      "python",
      [
        "-m",
        "edge_tts",
        "--voice",
        voice,
        `--rate=${rate}`,
        "--text",
        fullScript,
        "--write-media",
        audioPath,
        "--write-subtitles",
        vttPath,
      ],
      { timeout: 45000 }
    );

    const stat = await fs.stat(audioPath);
    if (stat.size > 500) {
      let hasVtt = false;
      try {
        const vttStat = await fs.stat(vttPath);
        hasVtt = vttStat.size > 10;
      } catch {
        hasVtt = false;
      }
      return {
        audioPath,
        vttPath: hasVtt ? vttPath : null,
        usedFallback: false,
      };
    }
  } catch {
    // Fallback to silent audio track if edge-tts is offline
  }

  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `anullsrc=r=44100:cl=stereo`,
    "-t",
    String(Math.min(60, Math.max(1, durationSec))),
    "-c:a",
    "libmp3lame",
    audioPath,
  ]);

  return {
    audioPath,
    vttPath: null,
    usedFallback: true,
  };
}
