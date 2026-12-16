import {
  DEFAULT_VIDEO_SETTINGS,
  STRICT_MAX_DURATION_SEC,
  STRICT_MIN_DURATION_SEC,
  VideoProject,
  VideoSettings,
} from "@/types/video";

const VIDEOS_KEY = "ai_video_studio_videos_v1";
const SETTINGS_KEY = "ai_video_studio_settings_v1";
const DRAFT_PROMPT_KEY = "ai_video_studio_draft_prompt_v1";

export function clampVideoDuration(sec: number): number {
  if (!Number.isFinite(sec)) return 30;
  return Math.min(STRICT_MAX_DURATION_SEC, Math.max(STRICT_MIN_DURATION_SEC, Math.round(sec)));
}

export function loadLocalVideos(): VideoProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VIDEOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalVideos(videos: VideoProject[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VIDEOS_KEY, JSON.stringify(videos));
  } catch {
    // Ignore quota errors
  }
}

export function upsertLocalVideo(video: VideoProject): VideoProject[] {
  const existing = loadLocalVideos();
  const idx = existing.findIndex((v) => v.id === video.id);
  const next =
    idx >= 0
      ? existing.map((v) => (v.id === video.id ? video : v))
      : [video, ...existing];
  saveLocalVideos(next);
  return next;
}

export function getLocalVideoById(id: string): VideoProject | null {
  return loadLocalVideos().find((v) => v.id === id) ?? null;
}

export function deleteLocalVideo(id: string): VideoProject[] {
  const next = loadLocalVideos().filter((v) => v.id !== id);
  saveLocalVideos(next);
  return next;
}

export function loadDefaultSettings(): VideoSettings {
  if (typeof window === "undefined") return DEFAULT_VIDEO_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_VIDEO_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_VIDEO_SETTINGS,
      ...parsed,
      durationSec: clampVideoDuration(parsed?.durationSec ?? DEFAULT_VIDEO_SETTINGS.durationSec),
    };
  } catch {
    return DEFAULT_VIDEO_SETTINGS;
  }
}

export function saveDefaultSettings(settings: VideoSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        ...settings,
        durationSec: clampVideoDuration(settings.durationSec),
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function setDraftPrompt(prompt: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DRAFT_PROMPT_KEY, prompt);
}

export function consumeDraftPrompt(): string | null {
  if (typeof window === "undefined") return null;
  const val = window.localStorage.getItem(DRAFT_PROMPT_KEY);
  if (val) {
    window.localStorage.removeItem(DRAFT_PROMPT_KEY);
  }
  return val;
}
