import { DetectedLanguage } from "@/types/chat";
import {
  STRICT_MAX_DURATION_SEC,
  STRICT_MIN_DURATION_SEC,
  VideoScene,
  VideoSettings,
} from "@/types/video";
import {
  detectLanguage,
  estimateSpeechDurationSec,
  estimateUncappedSpeechDurationSec,
} from "@/lib/languageDetect";

export interface GeneratedScriptResult {
  title: string;
  hook: string;
  scenes: VideoScene[];
  fullScript: string;
  detectedLanguage: DetectedLanguage;
  estimatedDurationSec: number;
  exceedsLimit: boolean;
  scriptSource: "generated" | "user_provided";
  provider: "gemini" | "fallback";
}

function splitIntoMeaningfulSentences(script: string): string[] {
  const raw = script
    .split(/(?<=[.!?।|\n])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (raw.length === 0) return [script.trim()];

  // Merge tiny fragments so each scene has at least ~5 words, cap at 7 scenes
  const merged: string[] = [];
  for (const part of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.split(/\s+/).length < 5) {
      merged[merged.length - 1] = `${prev} ${part}`;
    } else {
      merged.push(part);
    }
  }

  while (merged.length > 7) {
    // Combine shortest adjacent pair
    let minIdx = 0;
    let minLen = Infinity;
    for (let i = 0; i < merged.length - 1; i++) {
      const len = merged[i].length + merged[i + 1].length;
      if (len < minLen) {
        minLen = len;
        minIdx = i;
      }
    }
    merged.splice(minIdx, 2, `${merged[minIdx]} ${merged[minIdx + 1]}`);
  }

  return merged;
}

function buildVisualPromptFromSentence(
  sentence: string,
  style: string,
  topicHint: string,
  index: number
): string {
  const clean = sentence.replace(/[^\w\s\u0900-\u097F,-]/g, "").trim();
  return `${style} visual storytelling scene ${index} matching "${clean.slice(
    0,
    90
  )}", consistent character and aesthetic for ${topicHint.slice(
    0,
    50
  )}, clean high-contrast lighting, no watermark`;
}

function cleanScriptText(raw: string): string {
  return raw
    .replace(/\*\*|__/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
    .replace(/^(?:शीर्षक|title)\s*:\s*/gim, "")
    .replace(/^["“”']+|["“”']+$/gm, "")
    .trim();
}

export function buildScriptFromUserText(
  userScript: string,
  settings: VideoSettings
): GeneratedScriptResult {
  const cleanedScript = cleanScriptText(userScript) || userScript.trim();
  const detectedLanguage = detectLanguage(cleanedScript);
  const uncapped = estimateUncappedSpeechDurationSec(cleanedScript, settings.voiceSpeed);
  const exceedsLimit = uncapped > STRICT_MAX_DURATION_SEC;

  const sentences = splitIntoMeaningfulSentences(cleanedScript);
  const rawDurations = sentences.map((s) =>
    Math.max(2, estimateSpeechDurationSec(s, settings.voiceSpeed) - 1)
  );
  const totalRaw = rawDurations.reduce((a, b) => a + b, 0);
  const targetTotal = Math.min(
    STRICT_MAX_DURATION_SEC,
    Math.max(STRICT_MIN_DURATION_SEC, totalRaw)
  );

  let allocated = 0;
  const scenes: VideoScene[] = sentences.map((sentence, idx) => {
    const isLast = idx === sentences.length - 1;
    const scaled =
      totalRaw > STRICT_MAX_DURATION_SEC
        ? Math.max(2, Math.round((rawDurations[idx] / totalRaw) * targetTotal))
        : rawDurations[idx];
    const dur = isLast
      ? Math.max(1, Math.min(STRICT_MAX_DURATION_SEC - allocated, scaled))
      : Math.min(STRICT_MAX_DURATION_SEC - allocated, scaled);
    allocated += dur;
    return {
      id: `scene-${idx + 1}`,
      index: idx + 1,
      narration: sentence,
      visualPrompt: buildVisualPromptFromSentence(
        sentence,
        settings.style,
        sentences[0],
        idx + 1
      ),
      durationSec: Math.max(1, dur),
    };
  });

  const finalDur = scenes.reduce((a, s) => a + s.durationSec, 0);

  return {
    title: sentences[0].slice(0, 65),
    hook: scenes[0]?.narration || userScript.slice(0, 80),
    scenes,
    fullScript: scenes.map((s) => s.narration).join(" "),
    detectedLanguage,
    estimatedDurationSec: Math.min(STRICT_MAX_DURATION_SEC, finalDur),
    exceedsLimit,
    scriptSource: "user_provided",
    provider: "fallback",
  };
}

function buildFallbackPromptScript(
  prompt: string,
  settings: VideoSettings,
  requestedMaxSec?: number
): GeneratedScriptResult {
  const detectedLanguage = detectLanguage(prompt);
  const cleanTopic =
    prompt
      .replace(/create a \d+-?second.*?about /i, "")
      .replace(/make a video (about|on) /i, "")
      .replace(/video bana(o|na| do).*?(par|about|on)?/i, "")
      .trim() || prompt;

  let lines: string[];
  if (detectedLanguage === "hi-devanagari") {
    lines = [
      `रुकिए! आज हम बात करेंगे ${cleanTopic} के बारे में जो आपकी सोच बदल सकता है।`,
      `असली बदलाव बड़े वादों से नहीं, बल्कि हर दिन की छोटी मेहनत से आता है।`,
      `जब आप बिना बहाने रोज़ काम करते हैं, तो नतीजे खुद दिखने लगते हैं।`,
      `आज से एक छोटा कदम उठाइए और लगातार आगे बढ़िए।`,
    ];
  } else if (detectedLanguage === "hi-roman" || detectedLanguage === "hinglish") {
    lines = [
      `Aaj baat karte hain ${cleanTopic} ke baare mein jo aapka result badal sakta hai.`,
      `Safalta sirf bade dreams se nahi, daily discipline aur consistent mehnat se milti hai.`,
      `Jab aap bina excuse ke roz kaam karte ho, tab growth automatic dikhne lagti hai.`,
      `Aaj hi apna pehla step lo aur consistency banaye rakho.`,
    ];
  } else {
    lines = [
      `Stop scrolling. Here is what actually matters about ${cleanTopic}.`,
      `Real results never come from waiting for motivation—they come from daily execution.`,
      `When you show up consistently on the hard days, momentum builds automatically.`,
      `Pick one focused step today and stay committed to it.`,
    ];
  }

  const fullText = lines.join(" ");
  const naturalDuration = estimateSpeechDurationSec(fullText, settings.voiceSpeed);
  const cap = requestedMaxSec
    ? Math.min(STRICT_MAX_DURATION_SEC, Math.max(5, requestedMaxSec))
    : naturalDuration;

  const perScene = Math.max(2, Math.floor(cap / lines.length));
  let allocated = 0;

  const scenes: VideoScene[] = lines.map((narration, idx) => {
    const isLast = idx === lines.length - 1;
    const dur = isLast ? Math.max(2, cap - allocated) : perScene;
    allocated += dur;
    return {
      id: `scene-${idx + 1}`,
      index: idx + 1,
      narration,
      visualPrompt: buildVisualPromptFromSentence(
        narration,
        settings.style,
        cleanTopic,
        idx + 1
      ),
      durationSec: dur,
    };
  });

  return {
    title: cleanTopic.slice(0, 65),
    hook: scenes[0].narration,
    scenes,
    fullScript: fullText,
    detectedLanguage,
    estimatedDurationSec: Math.min(
      STRICT_MAX_DURATION_SEC,
      scenes.reduce((a, s) => a + s.durationSec, 0)
    ),
    exceedsLimit: false,
    scriptSource: "generated",
    provider: "fallback",
  };
}

export async function generateScriptWithAI(
  prompt: string,
  settings: VideoSettings,
  options?: {
    providedScript?: string;
    requestedMaxSec?: number;
  }
): Promise<GeneratedScriptResult> {
  // If the user already pasted/provided a script, preserve it faithfully!
  if (options?.providedScript && options.providedScript.trim().length > 10) {
    const apiKey = process.env.GEMINI_API_KEY;
    const base = buildScriptFromUserText(options.providedScript, settings);

    // Optional: enrich visual prompts via Gemini while keeping the user's exact narration lines
    const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    if (apiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(6500),
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: `Create matching English visual prompts for each narration line below. Keep the exact same visual subject/character continuity across all scenes. Return JSON: { "title": "...", "visualPrompts": ["...", ...] }\n\nLines:\n${base.scenes
                        .map((s, i) => `${i + 1}. ${s.narration}`)
                        .join("\n")}`,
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
          const parsed = JSON.parse(
            data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
          );
          if (Array.isArray(parsed.visualPrompts)) {
            base.scenes = base.scenes.map((s, i) => ({
              ...s,
              visualPrompt: String(parsed.visualPrompts[i] || s.visualPrompt),
            }));
            if (typeof parsed.title === "string" && parsed.title.trim()) {
              base.title = parsed.title.trim().slice(0, 70);
            }
            base.provider = "gemini";
          }
        }
      } catch {
        // Keep local scene visual prompts
      }
    }

    return base;
  }

  const detectedLanguage = detectLanguage(prompt);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallbackPromptScript(prompt, settings, options?.requestedMaxSec);
  }

  const langInstruction =
    detectedLanguage === "hi-devanagari"
      ? "Write the narration in natural Hindi (Devanagari script). Do NOT translate to English."
      : detectedLanguage === "hi-roman"
      ? "Write the narration in natural Roman Hindi (Hindi written in Latin letters, e.g., 'Aaj ke time mein...'). Do NOT switch to pure English."
      : detectedLanguage === "hinglish"
      ? "Write the narration in natural Hinglish (conversational Hindi + common English words in Latin script). Match the user's tone."
      : "Write the narration in natural, engaging English.";

  const durationInstruction = options?.requestedMaxSec
    ? `Target total duration around ${Math.min(
        STRICT_MAX_DURATION_SEC,
        options.requestedMaxSec
      )} seconds.`
    : `Let the script's natural length determine the duration (typically 15–45 seconds, strictly NEVER more than 60 seconds). Do not pad short scripts.`;

  const systemPrompt = `You are an expert short-form video scriptwriter.
${langInstruction}
${durationInstruction}
Style: ${settings.style}.
RULES:
- Break into 3 to 6 short scenes.
- Scene 1 must be an engaging hook.
- Every scene's "visualPrompt" must be written in English and directly illustrate that exact sentence with consistent characters/style.
- Estimate each scene's durationSec naturally based on spoken word count (~2.3 words/sec). Total duration MUST be <= 60 seconds.
Return ONLY valid JSON:
{
  "title": "Short title",
  "hook": "Opening hook",
  "scenes": [
    { "narration": "...", "visualPrompt": "...", "durationSec": 5 }
  ]
}`;

  const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(6500),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\nUser Prompt: ${prompt}` }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        }),
      }
    );

    if (!res.ok) {
      return buildFallbackPromptScript(prompt, settings, options?.requestedMaxSec);
    }

    const data = await res.json();
    const rawText: string | undefined =
      data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return buildFallbackPromptScript(prompt, settings, options?.requestedMaxSec);
    }

    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed?.scenes) || parsed.scenes.length === 0) {
      return buildFallbackPromptScript(prompt, settings, options?.requestedMaxSec);
    }

    const rawScenes = parsed.scenes.slice(0, 6);
    const scenes: VideoScene[] = rawScenes.map(
      (
        s: { narration?: string; visualPrompt?: string; durationSec?: number },
        idx: number
      ) => {
        const narration = String(s.narration || "").trim();
        const naturalDur = estimateSpeechDurationSec(narration, settings.voiceSpeed);
        return {
          id: `scene-${idx + 1}`,
          index: idx + 1,
          narration: narration || "Stay focused and keep going.",
          visualPrompt: String(s.visualPrompt || prompt).trim(),
          durationSec: Math.max(2, Math.min(18, Number(s.durationSec) || naturalDur)),
        };
      }
    );

    // Ensure total never exceeds 60s
    let total = scenes.reduce((a, s) => a + s.durationSec, 0);
    if (total > STRICT_MAX_DURATION_SEC) {
      const scale = STRICT_MAX_DURATION_SEC / total;
      let acc = 0;
      for (let i = 0; i < scenes.length; i++) {
        const isLast = i === scenes.length - 1;
        scenes[i].durationSec = isLast
          ? Math.max(1, STRICT_MAX_DURATION_SEC - acc)
          : Math.max(1, Math.round(scenes[i].durationSec * scale));
        acc += scenes[i].durationSec;
      }
      total = scenes.reduce((a, s) => a + s.durationSec, 0);
    }

    return {
      title: String(parsed.title || prompt).slice(0, 70),
      hook: String(parsed.hook || scenes[0].narration),
      scenes,
      fullScript: scenes.map((s) => s.narration).join(" "),
      detectedLanguage,
      estimatedDurationSec: Math.min(STRICT_MAX_DURATION_SEC, total),
      exceedsLimit: false,
      scriptSource: "generated",
      provider: "gemini",
    };
  } catch {
    return buildFallbackPromptScript(prompt, settings, options?.requestedMaxSec);
  }
}
