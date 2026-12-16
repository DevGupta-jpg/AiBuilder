import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneTheme } from "../types";

interface KineticHeadlineProps {
  headline: string;
  highlightWords: string[];
  theme: SceneTheme;
  accentColor: string;
  durationInFrames: number;
  isPortrait: boolean;
}

export const KineticHeadline: React.FC<KineticHeadlineProps> = ({
  headline,
  highlightWords,
  theme,
  accentColor,
  durationInFrames,
  isPortrait,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const words = headline.trim().split(/\s+/).filter(Boolean).slice(0, 14);
  const highlightSet = new Set(
    highlightWords.map((w) => w.toLowerCase().replace(/[.,!?।|"]/g, ""))
  );

  // Reveal words smoothly across the first 60% of the scene
  const revealSpan = Math.max(12, Math.floor(durationInFrames * 0.58));
  const framesPerWord = revealSpan / Math.max(1, words.length);

  const textColor = theme === "light" ? "#111111" : "#FFFFFF";
  const pillBg = theme === "accent" ? "#111111" : accentColor;

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: isPortrait ? "10px 14px" : "8px 12px",
        padding: isPortrait ? "0 48px" : "0 80px",
        textAlign: "center",
        zIndex: 20,
      }}
    >
      {words.map((word, idx) => {
        const start = Math.floor(idx * framesPerWord);
        const prog = spring({
          frame: frame - start,
          fps,
          config: { damping: 14, stiffness: 190, mass: 0.7 },
        });

        const opacity = interpolate(prog, [0, 1], [0, 1]);
        const scale = interpolate(prog, [0, 1], [0.82, 1]);
        const y = interpolate(prog, [0, 1], [16, 0]);
        const blur = interpolate(prog, [0, 1], [6, 0]);

        const clean = word.toLowerCase().replace(/[.,!?।|"]/g, "");
        const isHighlighted = highlightSet.has(clean);

        return (
          <span
            key={`${idx}-${word}`}
            style={{
              display: "inline-block",
              fontSize: isPortrait ? 44 : 40,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
              textTransform: "uppercase",
              color: isHighlighted ? "#FFFFFF" : textColor,
              backgroundColor: isHighlighted ? pillBg : "transparent",
              padding: isHighlighted ? "4px 14px" : "2px 2px",
              borderRadius: isHighlighted ? 12 : 0,
              opacity,
              transform: `translateY(${y}px) scale(${scale})`,
              filter: blur > 0.2 ? `blur(${blur}px)` : "none",
              fontFamily:
                '"Noto Sans Devanagari", "Nirmala UI", "Inter", system-ui, sans-serif',
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};
