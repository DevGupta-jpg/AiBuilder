import React from "react";
import { Composition } from "remotion";
import { ExplainerComposition } from "./ExplainerComposition";
import { RemotionCompositionProps } from "./types";

const DEFAULT_PROPS: RemotionCompositionProps = {
  title: "AI Video Studio Explainer",
  format: "reels-9-16",
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 180,
  accentColor: "#F97316",
  tickerText: "AI VIDEO STUDIO • SHORT-FORM CREATOR • ",
  diagonalTickerText: "SMART SCRIPTS + MOTION GRAPHICS + ",
  scenes: [
    {
      id: "scene-1",
      index: 1,
      template: "phone_chat_pain",
      theme: "light",
      transition: "slide_left",
      durationSec: 6,
      durationInFrames: 180,
      startFrame: 0,
      narration: "Your ideas deserve motion-graphics quality.",
      headline: "YOUR IDEAS DESERVE MOTION GRAPHICS",
      highlightWords: ["MOTION", "GRAPHICS"],
      watermarkText: "STUDIO",
      uiTitle: "AI Video Studio",
      uiItems: ["Kinetic headlines", "Animated mockups", "Synced voiceover"],
      sfxFrames: [12],
    },
  ],
  captions: [],
  showBottomCaptions: true,
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ExplainerVideo"
      component={ExplainerComposition}
      durationInFrames={DEFAULT_PROPS.durationInFrames}
      fps={DEFAULT_PROPS.fps}
      width={DEFAULT_PROPS.width}
      height={DEFAULT_PROPS.height}
      defaultProps={DEFAULT_PROPS}
      calculateMetadata={({ props }) => {
        const p = props as RemotionCompositionProps;
        const fpsVal = Number(p.fps) || 30;
        const framesVal = Number(p.durationInFrames) || 180;
        const clampedFrames = Math.min(60 * fpsVal, Math.max(30, framesVal));
        return {
          durationInFrames: clampedFrames,
          fps: fpsVal,
          width: Number(p.width) || 1080,
          height: Number(p.height) || 1920,
        };
      }}
    />
  );
};
