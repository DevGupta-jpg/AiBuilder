import { VideoScene, VideoSettings } from "@/types/video";
import {
  MotionSceneSpec,
  MotionSceneTemplate,
  SceneTheme,
  TransitionKind,
} from "@/remotion/types";

const THEME_CYCLE: SceneTheme[] = ["light", "dark", "accent"];
const TRANSITION_CYCLE: TransitionKind[] = ["slide_left", "wipe", "slide_up"];

function extractHighlightWords(text: string): string[] {
  const words = text
    .replace(/[.,!?।|"]/g, "")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  if (words.length === 0) return [];
  // Pick 1–2 punchy keywords (longest or later emphasis words)
  const sorted = [...words].sort((a, b) => b.length - a.length);
  return sorted.slice(0, 2);
}

function extractWatermark(text: string, fallback: string): string {
  const words = text
    .replace(/[^a-zA-Z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  if (words.length > 0) {
    return words.sort((a, b) => b.length - a.length)[0].toUpperCase().slice(0, 11);
  }
  return fallback.toUpperCase().slice(0, 11);
}

function classifySentenceTemplate(
  narration: string,
  index: number,
  totalScenes: number
): MotionSceneTemplate {
  const low = narration.toLowerCase();

  // Final CTA or Wisdom Quote scene
  if (
    index === totalScenes - 1 &&
    /\b(yaad|remember|seekhna|learning|quote|thought)\b|(याद|सीखना|बढ़ना)/i.test(low)
  ) {
    return "quote_spotlight_card";
  }

  if (
    index === totalScenes - 1 &&
    /\b(start|visit|call|save|join|follow|today|aaj|shuru|banwaiye|contact|now)\b|(शुरू|आज|करें|कॉल)/i.test(
      low
    )
  ) {
    return "cta_endcard";
  }

  // Contrast / comparison sentences
  if (
    /\b(not just|instead|only|kaafi nahi|better|vs|asli|skills|experience)\b|(काफी नहीं|असली|सिर्फ|कौशल|स्किल्स)/i.test(
      low
    )
  ) {
    return "split_comparison_card";
  }

  // Search / discovery / ranking
  if (/\b(search|google|find|top|upar|rank|discover|dikhti)\b|(खोज|सर्च|ऊपर)/i.test(low)) {
    return "phone_search_rank";
  }

  // Website / office / laptop / software / platform / features
  if (
    /\b(website|office|laptop|software|platform|services|pricing|portfolio|system|app|24|digital|workflow)\b|(वेबसाइट|ऑफिस|सिस्टम)/i.test(
      low
    )
  ) {
    return "laptop_showcase";
  }

  // Checklist / steps / habits / reasons
  if (
    /\b(habits|steps|reasons|why|checklist|rules|points|pehli|doosri|teesri|zaroori|three|3)\b|(क्यों|नियम|आदत|कदम)/i.test(
      low
    )
  ) {
    return "checklist_reveal";
  }

  // Growth / reach / momentum / progress / double / compounding
  if (
    /\b(growth|reach|double|momentum|progress|visibility|results|consistency|mehnat|effort|natije|badal)\b|(मेहनत|नतीजे|बदलाव|आगे)/i.test(
      low
    )
  ) {
    return "bar_chart_growth";
  }

  // Trust / rating / discipline / focus / quality
  if (
    /\b(trust|bharosa|rating|quality|discipline|focus|anushasan|safalta|success)\b|(भरोसा|अनुशासन|सफलता)/i.test(
      low
    )
  ) {
    return "stat_rating_card";
  }

  // Notifications / orders / enquiries / leads / customers
  if (
    /\b(order|orders|enquiry|enquiries|leads|notification|customers|missed|kho rahe)\b|(ग्राहक|ऑर्डर)/i.test(
      low
    )
  ) {
    return index === 0 ? "phone_chat_pain" : "notifications_stack";
  }

  // Hook or general storytelling -> mix visual kinetic card and phone hook
  if (index === 0) return "phone_chat_pain";
  return index % 2 === 1 ? "visual_kinetic_card" : "bar_chart_growth";
}

function buildTemplateProps(
  template: MotionSceneTemplate,
  narration: string,
  index: number,
  style: string
): Partial<MotionSceneSpec> {
  const words = narration.split(/\s+/).filter(Boolean);
  const shortLabel = words.slice(0, 4).join(" ");

  switch (template) {
    case "phone_chat_pain":
      return {
        badgeText: "LIVE CHECK",
        uiTitle: shortLabel || "Attention",
        uiSubtitle: narration.slice(0, 64),
        uiItems: [
          "Are you missing key opportunities?",
          "Daily inconsistency slows results",
          "Fix the gap today",
        ],
        statTo: "24",
      };
    case "phone_search_rank":
      return {
        uiTitle: shortLabel || "Top Result",
        uiSubtitle: "Verified Official Result #1",
        uiItems: ["Instant Discovery", "High Trust Score", "Open Now"],
      };
    case "laptop_showcase":
      return {
        badgeText: "24/7 ACTIVE",
        uiTitle: shortLabel || "Smart System",
        uiSubtitle: narration.slice(0, 72),
        uiItems: ["Overview", "Process", "Results", "Action"],
      };
    case "checklist_reveal":
      return {
        uiTitle: "KEY TAKEAWAYS",
        uiItems: [
          words.slice(0, 5).join(" ") || "Clear Focus",
          words.slice(5, 10).join(" ") || "Daily Consistency",
          words.slice(10, 15).join(" ") || "Measurable Progress",
        ],
      };
    case "stat_rating_card":
      return {
        indexLabel: `0${Math.min(9, index + 1)}`,
        uiTitle: style.toUpperCase(),
        uiSubtitle: narration.slice(0, 60),
        statFrom: "1.2",
        statTo: "4.9",
      };
    case "bar_chart_growth":
      return {
        indexLabel: `0${Math.min(9, index + 1)}`,
        uiTitle: "GROWTH & MOMENTUM",
        uiSubtitle: "+320% Consistency Impact",
      };
    case "notifications_stack":
      return {
        indexLabel: `0${Math.min(9, index + 1)}`,
        uiTitle: "LIVE ACTIVITY",
        uiItems: [
          "New Milestone Reached",
          "Momentum Streak Active",
          "Daily Goal Completed",
        ],
      };
    case "quote_spotlight_card":
      return {
        badgeText: "REMEMBER THIS",
        uiTitle: shortLabel || "Key Insight",
        uiSubtitle: narration,
      };
    case "split_comparison_card": {
      const parts = narration.split(/[,،]|लेकिन|नहीं/i).map((p) => p.trim()).filter(Boolean);
      return {
        uiTitle: "WHAT ACTUALLY WORKS",
        uiItems: [
          parts[0]?.slice(0, 55) || "Ordinary Routine",
          parts[1]?.slice(0, 55) || narration.slice(-55),
        ],
      };
    }
    case "cta_endcard":
      return {
        uiTitle: "START TODAY",
        uiSubtitle: narration.slice(0, 75),
        badgeText: "TAKE ACTION NOW",
      };
    default:
      return {
        uiTitle: shortLabel,
        uiSubtitle: narration.slice(0, 75),
      };
  }
}

export async function planMotionScenes(
  scenes: VideoScene[],
  title: string,
  settings: VideoSettings,
  fps = 30
): Promise<{
  motionScenes: MotionSceneSpec[];
  accentColor: string;
  tickerText: string;
  diagonalTickerText: string;
}> {
  const accentColor =
    settings.style === "Educational"
      ? "#F97316"
      : settings.style === "Business"
      ? "#F97316"
      : "#F97316";

  // Try Gemini semantic director first if available, keeping strict template enum
  let aiOverrides: Array<{
    template?: MotionSceneTemplate;
    headline?: string;
    highlightWords?: string[];
    watermarkText?: string;
    uiTitle?: string;
    uiItems?: string[];
  }> = [];

  const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  if (process.env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(
          process.env.GEMINI_API_KEY
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Map each narrated video scene to the best animated motion-graphics template and short on-screen headline (same language as narration, concise 3-6 words).
Allowed templates: phone_chat_pain, phone_search_rank, laptop_showcase, checklist_reveal, stat_rating_card, bar_chart_growth, notifications_stack, quote_spotlight_card, split_comparison_card, visual_kinetic_card, cta_endcard.
Return ONLY JSON array:
[{ "template": "...", "headline": "...", "highlightWords": ["..."], "watermarkText": "ONEWORD", "uiTitle": "...", "uiItems": ["...", "..."] }]

Scenes:
${scenes.map((s, i) => `${i + 1}. "${s.narration}"`).join("\n")}`,
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = JSON.parse(raw || "[]");
        if (Array.isArray(parsed)) aiOverrides = parsed;
      }
    } catch {
      // Use deterministic semantic classifier
    }
  }

  let frameCursor = 0;
  const motionScenes: MotionSceneSpec[] = scenes.map((scene, idx) => {
    const durationInFrames = Math.max(fps, Math.round(scene.durationSec * fps));
    const ai = aiOverrides[idx] || {};
    const template: MotionSceneTemplate =
      ai.template || classifySentenceTemplate(scene.narration, idx, scenes.length);

    const theme: SceneTheme =
      template === "cta_endcard"
        ? "accent"
        : THEME_CYCLE[idx % THEME_CYCLE.length];
    const transition: TransitionKind = TRANSITION_CYCLE[idx % TRANSITION_CYCLE.length];
    const baseProps = buildTemplateProps(template, scene.narration, idx, settings.style);

    // Pop SFX frames inside each scene (e.g., around 0.4s and 1.4s when UI elements animate)
    const sfxFrames = [Math.min(12, Math.floor(durationInFrames * 0.2))];
    if (durationInFrames > 45) {
      sfxFrames.push(Math.floor(durationInFrames * 0.5));
    }

    const spec: MotionSceneSpec = {
      id: scene.id,
      index: scene.index,
      template,
      theme,
      transition,
      durationSec: scene.durationSec,
      durationInFrames,
      startFrame: frameCursor,
      narration: scene.narration,
      headline: (ai.headline || scene.narration).slice(0, 105),
      highlightWords:
        Array.isArray(ai.highlightWords) && ai.highlightWords.length > 0
          ? ai.highlightWords.map(String)
          : extractHighlightWords(scene.narration),
      watermarkText:
        typeof ai.watermarkText === "string" && ai.watermarkText.trim()
          ? ai.watermarkText.trim().toUpperCase().slice(0, 12)
          : extractWatermark(scene.narration, settings.style),
      badgeText: baseProps.badgeText,
      uiTitle: ai.uiTitle || baseProps.uiTitle,
      uiSubtitle: baseProps.uiSubtitle,
      uiItems:
        Array.isArray(ai.uiItems) && ai.uiItems.length > 0
          ? ai.uiItems.map(String).slice(0, 4)
          : baseProps.uiItems,
      statFrom: baseProps.statFrom,
      statTo: baseProps.statTo,
      indexLabel: baseProps.indexLabel,
      sfxFrames,
    };

    frameCursor += durationInFrames;
    return spec;
  });

  const cleanTopic = title.toUpperCase().replace(/[^A-Z0-9\s]/g, "").trim() || "AI VIDEO STUDIO";
  return {
    motionScenes,
    accentColor,
    tickerText: `${cleanTopic} • ${settings.style.toUpperCase()} • AI VIDEO STUDIO • `,
    diagonalTickerText: `${settings.style.toUpperCase()} + CLARITY + CONSISTENCY + RESULTS + `,
  };
}
