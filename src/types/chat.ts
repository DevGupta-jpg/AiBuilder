import { VideoFormat, VideoProject, VideoStyle, VoiceGender } from "./video";

export type DetectedLanguage = "en" | "hi-devanagari" | "hi-roman" | "hinglish";

export type ThemeMode = "light" | "dark";

export interface ScriptPreview {
  title: string;
  hook: string;
  fullScript: string;
  language: DetectedLanguage;
  estimatedDurationSec: number;
  scenes: {
    index: number;
    narration: string;
    visualPrompt: string;
    durationSec: number;
  }[];
  exceedsLimit?: boolean;
}

export interface ChatAttachment {
  name: string;
  size: number;
  textPreview: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  detectedLanguage?: DetectedLanguage;
  scriptPreview?: ScriptPreview;
  videoId?: string;
  videoSnapshot?: VideoProject;
  attachments?: ChatAttachment[];
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  messages: ChatMessage[];
  activeVideoId?: string;
  activeScript?: ScriptPreview;
  detectedLanguage: DetectedLanguage;
  summary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  theme: ThemeMode;
  defaultFormat: VideoFormat;
  defaultVoiceGender: VoiceGender;
  defaultStyle: VideoStyle;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: "light",
  defaultFormat: "reels-9-16",
  defaultVoiceGender: "female",
  defaultStyle: "Motivational",
};
