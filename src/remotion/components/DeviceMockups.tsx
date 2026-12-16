import React from "react";
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { MotionSceneSpec } from "../types";

interface StageProps {
  scene: MotionSceneSpec;
  accentColor: string;
  isPortrait: boolean;
}

const PhoneFrame: React.FC<{
  children: React.ReactNode;
  scale?: number;
  floatY?: number;
}> = ({ children, scale = 1, floatY = 0 }) => (
  <div
    style={{
      width: 410,
      height: 760,
      borderRadius: 52,
      backgroundColor: "#18181B",
      padding: 14,
      boxShadow: "0 28px 70px rgba(0,0,0,0.38)",
      border: "3px solid #3F3F46",
      transform: `translateY(${floatY}px) scale(${scale})`,
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    }}
  >
    {/* Notch */}
    <div
      style={{
        position: "relative",
        flex: 1,
        backgroundColor: "#FFFFFF",
        borderRadius: 40,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          width: 112,
          height: 24,
          backgroundColor: "#18181B",
          borderRadius: 999,
          margin: "12px auto 6px",
          flexShrink: 0,
        }}
      />
      <div style={{ flex: 1, padding: "10px 18px 20px", display: "flex", flexDirection: "column" }}>
        {children}
      </div>
    </div>
  </div>
);

const AnimatedCursor: React.FC<{ x: number; y: number; clicking?: boolean }> = ({
  x,
  y,
  clicking,
}) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: 34,
      height: 34,
      borderRadius: "50%",
      backgroundColor: clicking ? "rgba(249,115,22,0.35)" : "rgba(17,17,17,0.14)",
      border: "2px solid #F97316",
      transform: `translate(-50%, -50%) scale(${clicking ? 0.85 : 1})`,
      pointerEvents: "none",
      zIndex: 40,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <div
      style={{
        width: 10,
        height: 10,
        borderRadius: "50%",
        backgroundColor: "#F97316",
      }}
    />
  </div>
);

export const MotionStage: React.FC<StageProps> = ({
  scene,
  accentColor,
  isPortrait,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const baseScale = interpolate(enter, [0, 1], [0.84, isPortrait ? 0.95 : 0.72]);
  const floatY = Math.sin(frame * 0.06) * 8;

  // 1. PHONE CHAT PAIN HOOK
  if (scene.template === "phone_chat_pain") {
    const badgePop = spring({ frame: frame - 22, fps, config: { damping: 12 } });
    return (
      <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <PhoneFrame scale={baseScale} floatY={floatY}>
          <div style={{ borderBottom: "1px solid #E5E7EB", paddingBottom: 10, marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 800, fontSize: 18, color: "#111111" }}>Messages</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: accentColor }}>{scene.badgeText || "LIVE"}</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
            {(scene.uiItems || []).map((item, idx) => {
              const msgEnter = spring({ frame: frame - (8 + idx * 10), fps });
              return (
                <div
                  key={idx}
                  style={{
                    backgroundColor: idx % 2 === 0 ? "#F4F4F5" : "#FFF7ED",
                    border: `1px solid ${idx % 2 === 0 ? "#E5E7EB" : "#FED7AA"}`,
                    borderRadius: 16,
                    padding: "12px 14px",
                    fontSize: 15,
                    fontWeight: 600,
                    color: "#111111",
                    opacity: msgEnter,
                    transform: `translateY(${interpolate(msgEnter, [0, 1], [18, 0])}px)`,
                  }}
                >
                  {item}
                </div>
              );
            })}
          </div>

          <div
            style={{
              marginTop: "auto",
              backgroundColor: "#111111",
              color: "#FFFFFF",
              borderRadius: 16,
              padding: "12px 14px",
              fontSize: 14,
              fontWeight: 700,
              textAlign: "center",
              transform: `scale(${interpolate(badgePop, [0, 1], [0.7, 1])})`,
              opacity: badgePop,
            }}
          >
            {scene.uiTitle || "Action Needed"}
          </div>
        </PhoneFrame>

        {/* Floating Stat Badge */}
        <div
          style={{
            position: "absolute",
            right: isPortrait ? -18 : -40,
            top: "24%",
            backgroundColor: "#111111",
            color: "#FFFFFF",
            borderRadius: 20,
            padding: "14px 20px",
            boxShadow: "0 18px 40px rgba(0,0,0,0.3)",
            transform: `scale(${badgePop})`,
            border: `2px solid ${accentColor}`,
          }}
        >
          <div style={{ fontSize: 32, fontWeight: 900, color: accentColor }}>
            {scene.statTo || "24"}
          </div>
          <div style={{ fontSize: 12, fontWeight: 700 }}>MISSED</div>
        </div>
      </div>
    );
  }

  // 2. PHONE SEARCH & CLICK
  if (scene.template === "phone_search_rank") {
    const cursorX = interpolate(frame, [20, 48], [130, 205], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const cursorY = interpolate(frame, [20, 48], [520, 360], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const clicking = frame >= 48 && frame <= 58;
    const cardPop = spring({ frame: frame - 14, fps });

    return (
      <PhoneFrame scale={baseScale} floatY={floatY}>
        <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ backgroundColor: "#F4F4F5", borderRadius: 999, padding: "12px 16px", fontSize: 15, fontWeight: 600, color: "#111111", border: "1px solid #E5E7EB" }}>
            🔍 {scene.uiTitle || "Top Solution"}
          </div>

          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 20,
              padding: 18,
              border: `2px solid ${accentColor}`,
              boxShadow: "0 14px 32px rgba(0,0,0,0.08)",
              transform: `scale(${interpolate(cardPop, [0, 1], [0.85, 1])})`,
              opacity: cardPop,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, color: accentColor, letterSpacing: "0.08em" }}>
              #1 RECOMMENDED RESULT
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#111111", marginTop: 6 }}>
              {scene.uiTitle || "Official Platform"}
            </div>
            <div style={{ fontSize: 13, color: "#525252", marginTop: 6 }}>
              {scene.uiSubtitle || "Trusted, fast, and built for real results."}
            </div>
            <div
              style={{
                marginTop: 14,
                backgroundColor: clicking ? "#111111" : accentColor,
                color: "#FFFFFF",
                borderRadius: 12,
                padding: "10px 14px",
                textAlign: "center",
                fontWeight: 800,
                fontSize: 14,
              }}
            >
              Open Now →
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10, opacity: 0.45 }}>
            <div style={{ height: 48, borderRadius: 14, backgroundColor: "#F4F4F5" }} />
            <div style={{ height: 48, borderRadius: 14, backgroundColor: "#F4F4F5" }} />
          </div>

          <AnimatedCursor x={cursorX} y={cursorY} clicking={clicking} />
        </div>
      </PhoneFrame>
    );
  }

  // 3. 3D LAPTOP SHOWCASE WITH INTERACTIVE TABS
  if (scene.template === "laptop_showcase") {
    const tilt = interpolate(enter, [0, 1], [28, 0]);
    const tabs = (scene.uiItems || ["Overview", "Features", "Process", "Action"]).slice(0, 4);
    const activeTab = Math.floor(frame / Math.max(15, Math.floor(scene.durationInFrames / 4))) % tabs.length;
    const badgePop = spring({ frame: frame - 18, fps });

    return (
      <div
        style={{
          position: "relative",
          transform: `perspective(1200px) rotateX(${tilt}deg) translateY(${floatY}px) scale(${
            isPortrait ? 0.88 : 0.92
          })`,
        }}
      >
        <div
          style={{
            width: 820,
            borderRadius: 26,
            backgroundColor: "#18181B",
            padding: 16,
            boxShadow: "0 30px 75px rgba(0,0,0,0.42)",
            border: "2px solid #3F3F46",
          }}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 14,
              padding: 24,
              minHeight: 420,
              display: "flex",
              flexDirection: "column",
              gap: 18,
              position: "relative",
            }}
          >
            {/* Browser Bar */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #E5E7EB", paddingBottom: 12 }}>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: "#EF4444" }} />
                <div style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: "#F59E0B" }} />
                <div style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: "#10B981" }} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#737373" }}>
                {scene.uiTitle || "Workspace"}
              </div>
            </div>

            {/* Hero Banner Inside Laptop */}
            <div
              style={{
                backgroundColor: "#111111",
                color: "#FFFFFF",
                borderRadius: 16,
                padding: 24,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: accentColor }}>
                {scene.badgeText || "ACTIVE SYSTEM"}
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, marginTop: 6 }}>
                {scene.uiTitle || "Built for Performance"}
              </div>
              <div style={{ fontSize: 14, color: "#D4D4D8", marginTop: 6 }}>
                {scene.uiSubtitle}
              </div>
            </div>

            {/* 4 Interactive Feature Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
              {tabs.map((tab, i) => {
                const isActive = i === activeTab;
                return (
                  <div
                    key={i}
                    style={{
                      borderRadius: 14,
                      padding: "16px 12px",
                      textAlign: "center",
                      fontSize: 15,
                      fontWeight: 800,
                      backgroundColor: isActive ? "#FFF7ED" : "#F4F4F5",
                      border: `2px solid ${isActive ? accentColor : "#E5E7EB"}`,
                      color: "#111111",
                    }}
                  >
                    {tab}
                  </div>
                );
              })}
            </div>

            {/* Floating Live Badge */}
            <div
              style={{
                position: "absolute",
                right: 18,
                top: 52,
                backgroundColor: "#2563EB",
                color: "#FFFFFF",
                fontWeight: 900,
                fontSize: 14,
                padding: "10px 14px",
                borderRadius: 999,
                transform: `scale(${badgePop})`,
              }}
            >
              {scene.badgeText || "24/7"}
            </div>
          </div>
        </div>
        {/* Laptop Base */}
        <div
          style={{
            width: 880,
            height: 18,
            margin: "0 auto",
            backgroundColor: "#D4D4D8",
            borderRadius: "0 0 18px 18px",
          }}
        />
      </div>
    );
  }

  // 4. CHECKLIST REVEAL
  if (scene.template === "checklist_reveal") {
    const items = (scene.uiItems || ["Clear Focus", "Daily Consistency", "Real Results"]).slice(0, 4);
    return (
      <div
        style={{
          width: isPortrait ? 680 : 620,
          backgroundColor: "#FFFFFF",
          borderRadius: 28,
          padding: 34,
          boxShadow: "0 24px 60px rgba(0,0,0,0.18)",
          border: "2px solid #E5E7EB",
          transform: `translateY(${floatY}px) scale(${enter})`,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 800, color: accentColor, letterSpacing: "0.08em", marginBottom: 18 }}>
          {scene.uiTitle || "KEY POINTS"}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {items.map((item, idx) => {
            const checkProg = spring({ frame: frame - (10 + idx * 14), fps, config: { damping: 12 } });
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: "14px 18px",
                  borderRadius: 16,
                  backgroundColor: "#F9FAFB",
                  border: "1px solid #E5E7EB",
                  opacity: checkProg,
                  transform: `translateX(${interpolate(checkProg, [0, 1], [-24, 0])}px)`,
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: accentColor,
                    color: "#FFFFFF",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 900,
                    fontSize: 18,
                    flexShrink: 0,
                  }}
                >
                  ✓
                </div>
                <span style={{ fontSize: 20, fontWeight: 700, color: "#111111" }}>
                  {item}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 5. STAT / RATING JUMP CARD
  if (scene.template === "stat_rating_card") {
    const ratingVal = interpolate(frame, [10, 42], [1.2, 4.9], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }).toFixed(1);

    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 28,
          transform: `translateY(${floatY}px) scale(${enter})`,
        }}
      >
        <div style={{ fontSize: 130, fontWeight: 900, color: accentColor, lineHeight: 1 }}>
          {scene.indexLabel || "01"}
        </div>
        <div
          style={{
            width: 380,
            backgroundColor: "#FFFFFF",
            borderRadius: 28,
            padding: 30,
            boxShadow: "0 24px 60px rgba(0,0,0,0.22)",
            border: `2px solid ${accentColor}`,
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 800, color: "#737373" }}>
            {scene.uiTitle || "PERFORMANCE SCORE"}
          </div>
          <div style={{ fontSize: 58, fontWeight: 900, color: "#111111", marginTop: 8 }}>
            {ratingVal} <span style={{ fontSize: 28, color: accentColor }}>★</span>
          </div>
          <div style={{ fontSize: 16, fontWeight: 600, color: "#525252", marginTop: 10 }}>
            {scene.uiSubtitle}
          </div>
        </div>
      </div>
    );
  }

  // 6. RISING BAR CHART GROWTH
  if (scene.template === "bar_chart_growth") {
    const bars = [22, 34, 46, 62, 78, 96];
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 24,
          transform: `translateY(${floatY}px) scale(${enter})`,
        }}
      >
        <div style={{ fontSize: 120, fontWeight: 900, color: accentColor, lineHeight: 1 }}>
          {scene.indexLabel || "02"}
        </div>
        <div
          style={{
            width: 460,
            backgroundColor: "#FFFFFF",
            borderRadius: 28,
            padding: 28,
            boxShadow: "0 24px 60px rgba(0,0,0,0.2)",
            border: "2px solid #E5E7EB",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <span style={{ fontSize: 16, fontWeight: 800, color: "#111111" }}>
              {scene.uiTitle || "GROWTH"}
            </span>
            <span style={{ fontSize: 13, fontWeight: 800, color: accentColor }}>
              {scene.uiSubtitle || "RISING"}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 220, paddingTop: 16 }}>
            {bars.map((pct, i) => {
              const barSpring = spring({ frame: frame - i * 5, fps, config: { damping: 14 } });
              const h = interpolate(barSpring, [0, 1], [10, pct * 2]);
              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: h,
                    borderRadius: 10,
                    backgroundColor: i >= 4 ? accentColor : "#111111",
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 7. NOTIFICATIONS STACK ON PHONE
  if (scene.template === "notifications_stack") {
    const items = (scene.uiItems || ["Milestone Reached", "New Progress", "Goal Completed"]).slice(0, 3);
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 20, transform: `scale(${baseScale})` }}>
        <div style={{ fontSize: 115, fontWeight: 900, color: "#FFFFFF", lineHeight: 1 }}>
          {scene.indexLabel || "03"}
        </div>
        <PhoneFrame scale={0.95} floatY={floatY}>
          <div style={{ fontSize: 17, fontWeight: 800, color: "#111111", marginBottom: 14 }}>
            {scene.uiTitle || "Notifications"}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {items.map((item, idx) => {
              const pop = spring({ frame: frame - (8 + idx * 10), fps, config: { damping: 13 } });
              return (
                <div
                  key={idx}
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    backgroundColor: idx === 0 ? "#FFF7ED" : "#F4F4F5",
                    border: `1.5px solid ${idx === 0 ? accentColor : "#E5E7EB"}`,
                    transform: `translateY(${interpolate(pop, [0, 1], [24, 0])}px)`,
                    opacity: pop,
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 800, color: accentColor }}>NOW</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "#111111", marginTop: 2 }}>
                    {item}
                  </div>
                </div>
              );
            })}
          </div>
        </PhoneFrame>
      </div>
    );
  }

  // 8. QUOTE SPOTLIGHT CARD
  if (scene.template === "quote_spotlight_card") {
    const pop = spring({ frame: frame - 6, fps, config: { damping: 12 } });
    return (
      <div
        style={{
          width: isPortrait ? 760 : 720,
          backgroundColor: "#111113",
          color: "#FFFFFF",
          borderRadius: 30,
          padding: "42px 38px",
          border: `3px solid ${accentColor}`,
          boxShadow: "0 26px 65px rgba(0,0,0,0.34)",
          transform: `translateY(${floatY}px) scale(${pop})`,
          position: "relative",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 82,
            fontWeight: 900,
            color: accentColor,
            lineHeight: 0.8,
            marginBottom: 14,
          }}
        >
          “
        </div>
        <div
          style={{
            fontSize: isPortrait ? 34 : 30,
            fontWeight: 800,
            lineHeight: 1.35,
            fontFamily:
              '"Noto Sans Devanagari", "Nirmala UI", "Inter", system-ui, sans-serif',
          }}
        >
          {scene.uiSubtitle || scene.narration}
        </div>
        <div
          style={{
            marginTop: 22,
            display: "inline-block",
            backgroundColor: accentColor,
            color: "#FFFFFF",
            padding: "8px 22px",
            borderRadius: 999,
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: "0.06em",
          }}
        >
          {scene.badgeText || "KEY TAKEAWAY"}
        </div>
      </div>
    );
  }

  // 9. SPLIT COMPARISON CARD (Old Way vs Smart Way)
  if (scene.template === "split_comparison_card") {
    const leftPop = spring({ frame: frame - 6, fps, config: { damping: 14 } });
    const rightPop = spring({ frame: frame - 18, fps, config: { damping: 14 } });
    const items = scene.uiItems || ["Common Myth", "Real Breakthrough"];
    return (
      <div
        style={{
          width: isPortrait ? 780 : 780,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 18,
          transform: `translateY(${floatY}px)`,
        }}
      >
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 24,
            padding: 26,
            border: "2px solid #E5E7EB",
            boxShadow: "0 18px 40px rgba(0,0,0,0.16)",
            opacity: leftPop,
            transform: `translateX(${interpolate(leftPop, [0, 1], [-26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 900, color: "#EF4444", marginBottom: 10 }}>
            ✕ BEFORE / MYTH
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#111111", lineHeight: 1.35 }}>
            {items[0] || "Old Approach"}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "#111113",
            color: "#FFFFFF",
            borderRadius: 24,
            padding: 26,
            border: `2.5px solid ${accentColor}`,
            boxShadow: "0 20px 45px rgba(0,0,0,0.28)",
            opacity: rightPop,
            transform: `translateX(${interpolate(rightPop, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 900, color: accentColor, marginBottom: 10 }}>
            ✓ REAL SUCCESS
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.35 }}>
            {items[1] || scene.uiTitle || "Consistent Growth"}
          </div>
        </div>
      </div>
    );
  }

  // 10. CTA ENDCARD
  if (scene.template === "cta_endcard") {
    const pop = spring({ frame: frame - 8, fps, config: { damping: 12 } });
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 20,
          textAlign: "center",
          padding: "0 40px",
          transform: `translateY(${floatY}px) scale(${pop})`,
        }}
      >
        <div
          style={{
            width: 84,
            height: 84,
            borderRadius: 24,
            backgroundColor: "#111111",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 32,
            fontWeight: 900,
            boxShadow: "0 20px 50px rgba(0,0,0,0.28)",
          }}
        >
          AI
        </div>
        <div
          style={{
            backgroundColor: "#111111",
            color: "#FFFFFF",
            borderRadius: 18,
            padding: "16px 34px",
            fontSize: 28,
            fontWeight: 900,
            letterSpacing: "0.02em",
          }}
        >
          {scene.uiTitle || "START TODAY"}
        </div>
        <div
          style={{
            backgroundColor: "#FFFFFF",
            color: "#111111",
            borderRadius: 16,
            padding: "12px 26px",
            fontSize: 18,
            fontWeight: 700,
          }}
        >
          {scene.badgeText || "TAKE ACTION NOW"}
        </div>
      </div>
    );
  }

  // 9. VISUAL KINETIC CARD (uses generated/stock scene image inside animated frame)
  const imgZoom = interpolate(frame, [0, scene.durationInFrames], [1, 1.1]);
  return (
    <div
      style={{
        width: isPortrait ? 760 : 720,
        height: isPortrait ? 660 : 400,
        borderRadius: 30,
        overflow: "hidden",
        border: `3px solid ${accentColor}`,
        boxShadow: "0 26px 65px rgba(0,0,0,0.32)",
        backgroundColor: "#18181B",
        position: "relative",
        transform: `translateY(${floatY}px) scale(${enter})`,
      }}
    >
      {scene.imageSrc ? (
        <Img
          src={scene.imageSrc}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${imgZoom})`,
          }}
        />
      ) : (
        <div
          style={{
            width: "100%",
            height: "100%",
            background: "linear-gradient(135deg, #18181B 0%, #27272A 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#FFFFFF",
            fontSize: 32,
            fontWeight: 800,
            padding: 40,
            textAlign: "center",
          }}
        >
          {scene.uiTitle}
        </div>
      )}
      <div
        style={{
          position: "absolute",
          bottom: 18,
          left: 18,
          right: 18,
          backgroundColor: "rgba(17,17,17,0.82)",
          color: "#FFFFFF",
          borderRadius: 16,
          padding: "12px 18px",
          fontSize: 16,
          fontWeight: 700,
        }}
      >
        {scene.uiTitle || scene.headline}
      </div>
    </div>
  );
};
