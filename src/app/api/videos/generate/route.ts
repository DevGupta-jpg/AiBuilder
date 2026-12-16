import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  checkDuplicateOrRateLimit,
  GenerateVideoRequestSchema,
} from "@/lib/server/validation";
import { runVideoPipeline, saveProjectRecord } from "@/lib/server/jobStore";
import { isFfmpegAvailable } from "@/lib/server/runtimeCapabilities";
import { VideoProject } from "@/types/video";
import { detectLanguage, estimateSpeechDurationSec } from "@/lib/languageDetect";
import { z } from "zod";

export const maxDuration = 60;

const ExtendedGenerateSchema = GenerateVideoRequestSchema.extend({
  providedScript: z.string().max(4000).optional(),
  conversationId: z.string().optional(),
  settings: GenerateVideoRequestSchema.shape.settings.extend({
    autoDuration: z.boolean().optional(),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ExtendedGenerateSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid video request.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const { prompt, providedScript, settings, userId, conversationId } = parsed.data;

    // Optional remote Docker worker forwarding (e.g. when frontend is hosted on Vercel)
    const workerUrl = process.env.VIDEO_WORKER_URL?.replace(/\/$/, "");
    if (workerUrl) {
      const forwardRes = await fetch(`${workerUrl}/api/videos/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, providedScript, settings, userId, conversationId }),
      });
      const forwardData = await forwardRes.json().catch(() => ({}));
      return NextResponse.json(forwardData, { status: forwardRes.status });
    }

    const ip = req.headers.get("x-forwarded-for") || "local";
    const rateError = checkDuplicateOrRateLimit(`${ip}:${prompt.slice(0, 40)}`);
    if (rateError) {
      return NextResponse.json({ error: rateError }, { status: 429 });
    }

    const hasFfmpeg = await isFfmpegAvailable();
    if (!hasFfmpeg) {
      return NextResponse.json(
        {
          error:
            "MP4 video rendering requires FFmpeg & Remotion on the server, which are not available in Vercel's serverless runtime. Script & AI chat work here, and full MP4 rendering runs locally (`npm run dev`) or on a Docker/VPS host (Railway/Render).",
        },
        { status: 422 }
      );
    }

    const detectedLang = detectLanguage(providedScript || prompt);
    const autoDur = providedScript
      ? estimateSpeechDurationSec(providedScript, settings.voiceSpeed)
      : settings.durationSec;

    const id = `vid_${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();

    const project: VideoProject = {
      id,
      userId: userId || "local-user",
      conversationId,
      title: prompt.slice(0, 65),
      prompt,
      hook: "",
      fullScript: providedScript || "",
      detectedLanguage: detectedLang,
      scriptSource: providedScript ? "user_provided" : "generated",
      settings: {
        ...settings,
        language: detectedLang === "en" ? "en" : "hi",
        durationSec: Math.min(60, Math.max(1, autoDur)),
      },
      scenes: [],
      captions: [],
      status: "understanding_prompt",
      progress: 5,
      statusMessage: "Queued for AI video generation...",
      createdAt: now,
      updatedAt: now,
    };

    await saveProjectRecord(project);
    void runVideoPipeline(project, { providedScript });

    return NextResponse.json({ project }, { status: 202 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to parse video generation request.",
      },
      { status: 500 }
    );
  }
}
