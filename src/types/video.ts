export type VideoFormat = "reels-9-16" | "shorts-9-16" | "landscape-16-9" | "square-1-1";
export type VideoLanguage = "en" | "hi";
export type VideoStyle =
  | "Cinematic"
  | "Educational"
  | "Motivational"
  | "Documentary"
  | "Professional"
  | "Animated"
  | "Business";
export type VoiceGender = "female" | "male";
export type CaptionStyle = "clean" | "highlighted" | "reels";
export type CaptionPosition = "bottom" | "center" | "top";

export type GenerationStepKey =
  | "understanding_prompt"
  | "writing_script"
  | "planning_scenes"
  | "generating_visuals"
  | "creating_voiceover"
  | "creating_captions"
  | "rendering_video"
  | "completed"
  | "cancelled"
  | "failed";

export interface VideoScene {
  id: string;
  index: number;
  narration: string;
  visualPrompt: string;
  durationSec: number;
  mediaUrl?: string;
  mediaType?: "image" | "video";
}

export interface CaptionCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  highlightWord?: string;
}

export interface VideoSettings {
  format: VideoFormat;
  language: VideoLanguage;
  style: VideoStyle;
  durationSec: number; // Strictly 1 to 60 (calculated from script/narration, never forced)
  autoDuration?: boolean;
  voiceGender: VoiceGender;
  voiceSpeed: number; // 0.85 to 1.25
  captionStyle: CaptionStyle;
  captionFontSize: number; // 18 to 42
  captionPosition: CaptionPosition;
  musicTrack: string;
  musicVolume: number; // 0 to 100
}

export interface VideoProject {
  id: string;
  userId: string;
  conversationId?: string;
  title: string;
  prompt: string;
  hook: string;
  fullScript: string;
  detectedLanguage?: "en" | "hi-devanagari" | "hi-roman" | "hinglish";
  scriptSource?: "generated" | "user_provided";
  settings: VideoSettings;
  scenes: VideoScene[];
  captions: CaptionCue[];
  status: GenerationStepKey;
  progress: number; // 0 to 100
  statusMessage: string;
  startedAt?: string;
  etaSeconds?: number;
  renderedFrames?: number;
  totalFrames?: number;
  errorMessage?: string;
  videoUrl?: string;
  videoStoragePath?: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
  actualDurationSec?: number;
  createdAt: string;
  updatedAt: string;
}

export const STRICT_MIN_DURATION_SEC = 1;
export const STRICT_MAX_DURATION_SEC = 60;

export const DURATION_PRESETS = [15, 30, 45, 60] as const;

export const FORMAT_OPTIONS: {
  value: VideoFormat;
  label: string;
  ratio: string;
  width: number;
  height: number;
}[] = [
  { value: "reels-9-16", label: "Instagram Reels", ratio: "9:16", width: 1080, height: 1920 },
  { value: "shorts-9-16", label: "YouTube Shorts", ratio: "9:16", width: 1080, height: 1920 },
  { value: "landscape-16-9", label: "Landscape", ratio: "16:9", width: 1920, height: 1080 },
  { value: "square-1-1", label: "Square", ratio: "1:1", width: 1080, height: 1080 },
];

export const STYLE_OPTIONS: VideoStyle[] = [
  "Motivational",
  "Cinematic",
  "Educational",
  "Documentary",
  "Professional",
  "Animated",
  "Business",
];

export const MUSIC_TRACKS = [
  { id: "ambient-focus", name: "Warm Ambient Focus (Free)" },
  { id: "uplifting-pulse", name: "Uplifting Minimal Pulse (Free)" },
  { id: "cinematic-soft", name: "Soft Cinematic Pad (Free)" },
  { id: "none", name: "No Background Music" },
] as const;

export const GENERATION_STEPS: { key: GenerationStepKey; label: string }[] = [
  { key: "understanding_prompt", label: "Understanding your idea" },
  { key: "writing_script", label: "Writing the script" },
  { key: "planning_scenes", label: "Planning scenes" },
  { key: "generating_visuals", label: "Generating visuals" },
  { key: "creating_voiceover", label: "Creating voiceover" },
  { key: "creating_captions", label: "Synchronizing captions" },
  { key: "rendering_video", label: "Rendering final video" },
];

export const DEFAULT_VIDEO_SETTINGS: VideoSettings = {
  format: "reels-9-16",
  language: "en",
  style: "Motivational",
  durationSec: 20,
  autoDuration: true,
  voiceGender: "female",
  voiceSpeed: 1.0,
  captionStyle: "reels",
  captionFontSize: 28,
  captionPosition: "bottom",
  musicTrack: "ambient-focus",
  musicVolume: 20,
};
