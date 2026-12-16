import { CaptionCue, VideoFormat } from "@/types/video";

export type MotionSceneTemplate =
  | "phone_chat_pain"
  | "phone_search_rank"
  | "laptop_showcase"
  | "checklist_reveal"
  | "stat_rating_card"
  | "bar_chart_growth"
  | "notifications_stack"
  | "quote_spotlight_card"
  | "split_comparison_card"
  | "visual_kinetic_card"
  | "cta_endcard";

export type SceneTheme = "light" | "dark" | "accent";

export type TransitionKind = "slide_left" | "slide_up" | "wipe" | "fade";

export interface MotionSceneSpec {
  id: string;
  index: number;
  template: MotionSceneTemplate;
  theme: SceneTheme;
  transition: TransitionKind;
  durationSec: number;
  durationInFrames: number;
  startFrame: number;
  narration: string;
  headline: string;
  highlightWords: string[];
  watermarkText: string;
  badgeText?: string;
  uiTitle?: string;
  uiSubtitle?: string;
  uiItems?: string[];
  statFrom?: string;
  statTo?: string;
  indexLabel?: string; // e.g., "01", "02", "03"
  imageSrc?: string; // Optional data URI or local HTTP path for visual_kinetic_card
  sfxFrames: number[]; // Relative frames within this scene to trigger UI pop SFX
}

export type RemotionCompositionProps = {
  title: string;
  format: VideoFormat;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  accentColor: string;
  tickerText: string;
  diagonalTickerText: string;
  scenes: MotionSceneSpec[];
  captions: CaptionCue[];
  showBottomCaptions: boolean;
  audioSrc?: string;
};
