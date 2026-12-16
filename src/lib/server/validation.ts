import { z } from "zod";
import {
  STRICT_MAX_DURATION_SEC,
  STRICT_MIN_DURATION_SEC,
} from "@/types/video";

export const VideoSettingsSchema = z.object({
  format: z.enum(["reels-9-16", "shorts-9-16", "landscape-16-9", "square-1-1"]),
  language: z.enum(["en", "hi"]),
  style: z.enum([
    "Cinematic",
    "Educational",
    "Motivational",
    "Documentary",
    "Professional",
    "Animated",
    "Business",
  ]),
  durationSec: z
    .number()
    .int()
    .min(STRICT_MIN_DURATION_SEC, `Duration must be at least ${STRICT_MIN_DURATION_SEC} second.`)
    .max(
      STRICT_MAX_DURATION_SEC,
      `Maximum video duration is strictly ${STRICT_MAX_DURATION_SEC} seconds. Videos of 61s+ or 3 minutes are not allowed.`
    ),
  voiceGender: z.enum(["female", "male"]).default("female"),
  voiceSpeed: z.number().min(0.85).max(1.25).default(1.0),
  captionStyle: z.enum(["clean", "highlighted", "reels"]).default("reels"),
  captionFontSize: z.number().min(18).max(42).default(28),
  captionPosition: z.enum(["bottom", "center", "top"]).default("bottom"),
  musicTrack: z.string().default("ambient-focus"),
  musicVolume: z.number().min(0).max(100).default(20),
});

export const GenerateVideoRequestSchema = z.object({
  prompt: z.string().trim().min(5, "Prompt must be at least 5 characters.").max(1000),
  settings: VideoSettingsSchema,
  userId: z.string().optional(),
});

// Simple in-memory rate limiter & duplicate request guard
const recentRequests = new Map<string, number>();

export function checkDuplicateOrRateLimit(key: string): string | null {
  const now = Date.now();
  const last = recentRequests.get(key);
  if (last && now - last < 4000) {
    return "Duplicate or too-frequent request. Please wait a few seconds.";
  }
  recentRequests.set(key, now);

  // Clean old entries
  if (recentRequests.size > 500) {
    for (const [k, ts] of recentRequests.entries()) {
      if (now - ts > 60_000) recentRequests.delete(k);
    }
  }
  return null;
}
