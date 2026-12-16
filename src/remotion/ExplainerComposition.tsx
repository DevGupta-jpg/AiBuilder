import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { MotionSceneSpec, RemotionCompositionProps } from "./types";
import { BackdropLayer } from "./components/BackdropLayer";
import { KineticHeadline } from "./components/KineticHeadline";
import { MotionStage } from "./components/DeviceMockups";

const SceneSlide: React.FC<{
  scene: MotionSceneSpec;
  accentColor: string;
  tickerText: string;
  diagonalTickerText: string;
  width: number;
  height: number;
  isFirst: boolean;
}> = ({
  scene,
  accentColor,
  tickerText,
  diagonalTickerText,
  width,
  height,
  isFirst,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isPortrait = height >= width;

  // Fast reference-style entrance wipe / slide (first 10 frames)
  const transProg = isFirst
    ? 1
    : spring({
        frame,
        fps,
        config: { damping: 18, stiffness: 220, mass: 0.7 },
      });

  let containerTransform = "none";
  let clipPath = "none";

  if (!isFirst) {
    if (scene.transition === "slide_left") {
      const tx = interpolate(transProg, [0, 1], [width * 0.25, 0]);
      containerTransform = `translateX(${tx}px)`;
    } else if (scene.transition === "slide_up") {
      const ty = interpolate(transProg, [0, 1], [height * 0.18, 0]);
      containerTransform = `translateY(${ty}px)`;
    } else if (scene.transition === "wipe") {
      const pct = interpolate(transProg, [0, 1], [0, 100]);
      clipPath = `inset(0 ${100 - pct}% 0 0)`;
    }
  }

  return (
    <AbsoluteFill
      style={{
        transform: containerTransform,
        clipPath,
      }}
    >
      <BackdropLayer
        theme={scene.theme}
        accentColor={accentColor}
        watermarkText={scene.watermarkText}
        tickerText={tickerText}
        diagonalTickerText={diagonalTickerText}
        width={width}
        height={height}
      />

      {/* Safe-Zone Layout: Top Kinetic Headline + Center Animated Mockup/Graphic */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          paddingTop: isPortrait ? 130 : 65,
          paddingBottom: 150,
          gap: isPortrait ? 44 : 24,
        }}
      >
        <KineticHeadline
          headline={scene.headline}
          highlightWords={scene.highlightWords}
          theme={scene.theme}
          accentColor={accentColor}
          durationInFrames={scene.durationInFrames}
          isPortrait={isPortrait}
        />

        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
          }}
        >
          <MotionStage
            scene={scene}
            accentColor={accentColor}
            isPortrait={isPortrait}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const ExplainerComposition: React.FC<RemotionCompositionProps> = ({
  width,
  height,
  fps,
  accentColor,
  tickerText,
  diagonalTickerText,
  scenes,
  captions,
  showBottomCaptions,
  audioSrc,
}) => {
  const frame = useCurrentFrame();
  const currentSec = frame / Math.max(1, fps);

  const activeCue = captions.find(
    (c) => currentSec >= c.startSec && currentSec <= c.endSec + 0.15
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#111113" }}>
      {scenes.map((scene, idx) => (
        <Sequence
          key={scene.id}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <SceneSlide
            scene={scene}
            accentColor={accentColor}
            tickerText={tickerText}
            diagonalTickerText={diagonalTickerText}
            width={width}
            height={height}
            isFirst={idx === 0}
          />
        </Sequence>
      ))}

      {/* Synchronized Spoken Captions (Hindi / Hinglish / English) */}
      {showBottomCaptions && activeCue && (
        <div
          style={{
            position: "absolute",
            bottom: 62,
            left: 36,
            right: 36,
            display: "flex",
            justifyContent: "center",
            zIndex: 40,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(17,17,19,0.86)",
              color: "#FFFFFF",
              padding: "10px 22px",
              borderRadius: 14,
              fontSize: width >= height ? 26 : 30,
              fontWeight: 700,
              textAlign: "center",
              maxWidth: "90%",
              border: `1.5px solid ${accentColor}`,
              fontFamily:
                '"Noto Sans Devanagari", "Nirmala UI", "Inter", system-ui, sans-serif',
            }}
          >
            {activeCue.text}
          </div>
        </div>
      )}

      {audioSrc ? <Audio src={audioSrc} /> : null}
    </AbsoluteFill>
  );
};
