import { NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import { isFirebaseAdminConfigured } from "@/lib/firebaseAdmin";
import { isFirebaseClientConfigured } from "@/lib/firebaseClient";

const execFileAsync = promisify(execFile);

export async function GET() {
  let ffmpeg = false;
  let edgeTts = false;

  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 4000 });
    ffmpeg = true;
  } catch {
    ffmpeg = false;
  }

  try {
    await execFileAsync("python", ["-m", "edge_tts", "--version"], { timeout: 5000 });
    edgeTts = true;
  } catch {
    edgeTts = false;
  }

  return NextResponse.json({
    ffmpeg,
    edgeTts,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    pexelsConfigured: Boolean(process.env.PEXELS_API_KEY),
    firebaseAdminConfigured: isFirebaseAdminConfigured(),
    firebaseClientConfigured: isFirebaseClientConfigured(),
  });
}
