import fs from "fs/promises";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { FORMAT_OPTIONS, VideoFormat } from "@/types/video";

const execFileAsync = promisify(execFile);

function getDimensions(format: VideoFormat): { width: number; height: number } {
  const found = FORMAT_OPTIONS.find((f) => f.value === format);
  return found ? { width: found.width, height: found.height } : { width: 1080, height: 1920 };
}

async function generateFallbackImage(
  outPath: string,
  width: number,
  height: number,
  sceneIndex: number
): Promise<void> {
  // Subtle warm dark/orange gradient frame generated locally via FFmpeg
  const palette = ["#18181b", "#1e1b18", "#171717", "#271911", "#1c1917"];
  const color = palette[(sceneIndex - 1) % palette.length];
  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=${color}:s=${width}x${height}:d=1`,
    "-vf",
    `drawbox=x=0:y=${Math.round(height * 0.88)}:w=${width}:h=12:color=#F97316@0.9:t=fill`,
    "-frames:v",
    "1",
    outPath,
  ]);
}

async function tryFetchPexelsImage(
  prompt: string,
  format: VideoFormat,
  outPath: string
): Promise<boolean> {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) return false;

  const orientation =
    format === "landscape-16-9"
      ? "landscape"
      : format === "square-1-1"
      ? "square"
      : "portrait";

  try {
    const query = prompt.split(/[,.]/)[0].slice(0, 80);
    const res = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(
        query
      )}&orientation=${orientation}&per_page=3`,
      { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return false;
    const data = await res.json();
    const photoUrl: string | undefined = data?.photos?.[0]?.src?.large2x;
    if (!photoUrl) return false;

    const imgRes = await fetch(photoUrl, { signal: AbortSignal.timeout(10000) });
    if (!imgRes.ok) return false;
    const buf = Buffer.from(await imgRes.arrayBuffer());
    await fs.writeFile(outPath, buf);
    return true;
  } catch {
    return false;
  }
}

async function tryFetchPollinationsImage(
  prompt: string,
  width: number,
  height: number,
  seed: number,
  outPath: string
): Promise<boolean> {
  try {
    // Keep dimensions reasonable for fast free generation, FFmpeg scales to exact 1080p
    const genW = width > height ? 960 : 576;
    const genH = height > width ? 1024 : height === width ? 768 : 540;
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      prompt
    )}?width=${genW}&height=${genH}&seed=${seed}&nologo=true`;

    const res = await fetch(url, { signal: AbortSignal.timeout(18000) });
    if (!res.ok) return false;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("image")) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < 2000) return false;
    await fs.writeFile(outPath, buf);
    return true;
  } catch {
    return false;
  }
}

export async function generateSceneVisual(
  visualPrompt: string,
  format: VideoFormat,
  sceneIndex: number,
  workDir: string
): Promise<string> {
  await fs.mkdir(workDir, { recursive: true });
  const outPath = path.join(workDir, `scene-${sceneIndex}-${Date.now()}.jpg`);
  const { width, height } = getDimensions(format);

  // 1. Try Pexels free stock photo if key configured
  const gotPexels = await tryFetchPexelsImage(visualPrompt, format, outPath);
  if (gotPexels) return outPath;

  // 2. Try free Pollinations AI image generation (no API key required)
  const seed = Math.floor(Math.random() * 100000) + sceneIndex;
  const gotPollinations = await tryFetchPollinationsImage(
    visualPrompt,
    width,
    height,
    seed,
    outPath
  );
  if (gotPollinations) return outPath;

  // 3. Local FFmpeg fallback (always succeeds even offline)
  const pngPath = outPath.replace(/\.jpg$/, ".png");
  await generateFallbackImage(pngPath, width, height, sceneIndex);
  return pngPath;
}
