import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { SceneTheme } from "../types";

interface BackdropLayerProps {
  theme: SceneTheme;
  accentColor: string;
  watermarkText: string;
  tickerText: string;
  diagonalTickerText: string;
  width: number;
  height: number;
}

const SPARKLE_COORDS = [
  { x: 10, y: 14, size: 22, speed: 0.7 },
  { x: 86, y: 18, size: 18, speed: 1.0 },
  { x: 14, y: 74, size: 20, speed: 0.9 },
  { x: 88, y: 78, size: 24, speed: 0.6 },
  { x: 50, y: 30, size: 14, speed: 1.2 },
];

export const BackdropLayer: React.FC<BackdropLayerProps> = ({
  theme,
  accentColor,
  watermarkText,
  tickerText,
  diagonalTickerText,
  width,
  height,
}) => {
  const frame = useCurrentFrame();

  const bg =
    theme === "dark" ? "#111113" : theme === "accent" ? accentColor : "#F5F3EE";
  const watermarkColor =
    theme === "dark"
      ? "rgba(255,255,255,0.05)"
      : theme === "accent"
      ? "rgba(17,17,17,0.09)"
      : "rgba(17,17,17,0.06)";
  const sparkleColor =
    theme === "accent" ? "rgba(255,255,255,0.65)" : accentColor;
  const diagColor =
    theme === "dark"
      ? "rgba(255,255,255,0.08)"
      : theme === "accent"
      ? "rgba(255,255,255,0.22)"
      : "rgba(37,99,235,0.22)";

  const watermarkShift = interpolate(frame, [0, 300], [40, -140]);
  const diagShift = -(frame * 2.2) % 600;
  const bottomShift = -(frame * 2.6) % 700;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: bg,
        overflow: "hidden",
      }}
    >
      {/* Subtle radial depth glow */}
      <div
        style={{
          position: "absolute",
          width: width * 0.9,
          height: width * 0.9,
          left: width * 0.05,
          top: height * 0.25,
          borderRadius: "50%",
          background:
            theme === "dark"
              ? "radial-gradient(circle, rgba(249,115,22,0.12) 0%, transparent 65%)"
              : theme === "accent"
              ? "radial-gradient(circle, rgba(255,255,255,0.14) 0%, transparent 65%)"
              : "radial-gradient(circle, rgba(249,115,22,0.08) 0%, transparent 65%)",
        }}
      />

      {/* Giant Watermark Typography */}
      <div
        style={{
          position: "absolute",
          top: "44%",
          left: -80,
          right: -80,
          textAlign: "center",
          fontSize: width > height ? 210 : 185,
          fontWeight: 900,
          letterSpacing: "0.04em",
          color: watermarkColor,
          transform: `translateY(-50%) translateX(${watermarkShift}px)`,
          whiteSpace: "nowrap",
          userSelect: "none",
        }}
      >
        {`${watermarkText}   •   ${watermarkText}`}
      </div>

      {/* Tilted Diagonal Ticker Strip */}
      <div
        style={{
          position: "absolute",
          top: "27%",
          left: "-20%",
          width: "140%",
          transform: "rotate(-6deg)",
          borderTop: `1px solid ${diagColor}`,
          borderBottom: `1px solid ${diagColor}`,
          padding: "5px 0",
          overflow: "hidden",
          opacity: 0.85,
        }}
      >
        <div
          style={{
            display: "inline-block",
            whiteSpace: "nowrap",
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.14em",
            color: diagColor,
            transform: `translateX(${diagShift}px)`,
          }}
        >
          {diagonalTickerText.repeat(6)}
        </div>
      </div>

      {/* Floating Sparkle & Plus Accents */}
      {SPARKLE_COORDS.map((sp, i) => {
        const bob = Math.sin(frame * 0.06 * sp.speed + i) * 10;
        const rot = frame * 0.8 * sp.speed;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${sp.x}%`,
              top: `${sp.y}%`,
              fontSize: sp.size,
              color: sparkleColor,
              opacity: 0.75,
              transform: `translateY(${bob}px) rotate(${rot}deg)`,
              fontWeight: 700,
            }}
          >
            {i % 2 === 0 ? "✦" : "+"}
          </div>
        );
      })}

      {/* Bottom Continuous Marquee Strip */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 38,
          backgroundColor: theme === "accent" ? "#111113" : accentColor,
          color: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
          zIndex: 30,
        }}
      >
        <div
          style={{
            whiteSpace: "nowrap",
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: "0.12em",
            transform: `translateX(${bottomShift}px)`,
          }}
        >
          {tickerText.repeat(8)}
        </div>
      </div>
    </div>
  );
};
