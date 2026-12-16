import { execFile } from "child_process";
import { promisify } from "util";
import os from "os";
import path from "path";

const execFileAsync = promisify(execFile);

let cachedFfmpegOk: boolean | null = null;

export async function isFfmpegAvailable(): Promise<boolean> {
  if (cachedFfmpegOk !== null) return cachedFfmpegOk;
  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 3000 });
    cachedFfmpegOk = true;
  } catch {
    cachedFfmpegOk = false;
  }
  return cachedFfmpegOk;
}

export function getTempWorkRoot(): string {
  return process.env.VERCEL
    ? path.join(os.tmpdir(), "ai-video-studio-tmp")
    : path.join(process.cwd(), ".tmp_renders");
}

export function getRenderOutputPath(videoId: string): string {
  return process.env.VERCEL
    ? path.join(os.tmpdir(), "ai-video-studio-renders", `${videoId}.mp4`)
    : path.join(process.cwd(), "public", "renders", `${videoId}.mp4`);
}
