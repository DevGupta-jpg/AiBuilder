import { ChatMessage, DetectedLanguage, ScriptPreview } from "@/types/chat";
import {
  DEFAULT_VIDEO_SETTINGS,
  STRICT_MAX_DURATION_SEC,
  VideoFormat,
  VideoProject,
  VideoSettings,
  VideoStyle,
  VoiceGender,
} from "@/types/video";
import {
  countWords,
  detectLanguage,
  estimateUncappedSpeechDurationSec,
} from "@/lib/languageDetect";
import { APP_KNOWLEDGE } from "./appKnowledge";
import { generateScriptWithAI } from "./scriptGenerator";

export interface ChatTurnRequest {
  message: string;
  history: ChatMessage[];
  activeScript?: ScriptPreview;
  activeVideo?: VideoProject | null;
  preferences?: {
    defaultFormat?: VideoFormat;
    defaultVoiceGender?: VoiceGender;
    defaultStyle?: VideoStyle;
  };
  forceGenerateVideo?: boolean;
}

export interface ChatTurnResponse {
  reply: string;
  detectedLanguage: DetectedLanguage;
  action: "chat" | "draft_script" | "generate_video";
  scriptPreview?: ScriptPreview;
  videoRequest?: {
    prompt: string;
    providedScript?: string;
    settings: VideoSettings;
  };
  summary?: string;
}

function replyInLanguage(
  lang: DetectedLanguage,
  variants: {
    en: string;
    hiDev: string;
    hiRoman: string;
    hinglish: string;
  }
): string {
  switch (lang) {
    case "hi-devanagari":
      return variants.hiDev;
    case "hi-roman":
      return variants.hiRoman;
    case "hinglish":
      return variants.hinglish;
    default:
      return variants.en;
  }
}

function inferStyleFromText(text: string, fallback: VideoStyle): VideoStyle {
  const low = text.toLowerCase();
  if (low.includes("motivat") || low.includes("hard work") || low.includes("mehnat") || low.includes("discipline"))
    return "Motivational";
  if (low.includes("cinematic")) return "Cinematic";
  if (low.includes("educat") || low.includes("explain") || low.includes("samjha") || low.includes("sikhao"))
    return "Educational";
  if (low.includes("business") || low.includes("startup") || low.includes("sales") || low.includes("website"))
    return "Business";
  if (low.includes("documentary") || low.includes("history")) return "Documentary";
  if (low.includes("professional")) return "Professional";
  return fallback;
}

function inferFormatFromText(text: string, fallback: VideoFormat): VideoFormat {
  const low = text.toLowerCase();
  if (low.includes("youtube") || low.includes("short")) return "shorts-9-16";
  if (low.includes("landscape") || low.includes("16:9") || low.includes("horizontal"))
    return "landscape-16-9";
  if (low.includes("square") || low.includes("1:1")) return "square-1-1";
  if (low.includes("reel") || low.includes("instagram") || low.includes("9:16"))
    return "reels-9-16";
  return fallback;
}

function inferRequestedSeconds(text: string): number | undefined {
  const m = text.match(/(\d{1,3})\s*(?:sec|second|seconds|s\b|सेकंड)/i);
  if (!m) return undefined;
  const val = Number(m[1]);
  if (!Number.isFinite(val)) return undefined;
  return val;
}

function looksLikePastedScript(text: string): boolean {
  const lines = text.split(/\n+/).filter((l) => l.trim().length > 0);
  const sentenceCount = text.split(/[.!?।]+/).filter((s) => s.trim().length > 0).length;
  const words = countWords(text);
  const hasCommandPrefix =
    /^(create|make|generate|banao|bana do|mujhe|i want|please|can you|video)\b|^(मुझे|एक वीडियो|वीडियो बना)/i.test(
      text.trim()
    );
  return (
    (!hasCommandPrefix && sentenceCount >= 2 && words >= 10) ||
    (!hasCommandPrefix && words >= 18) ||
    (lines.length >= 3 && words >= 15)
  );
}

function isSimpleGreeting(text: string): boolean {
  const clean = text.trim().toLowerCase().replace(/[!?.]/g, "");
  return /^(hi|hello|hey|namaste|helo|hii|hy|kaise ho|how are you|kya haal)/.test(
    clean
  ) && countWords(clean) <= 5;
}

function wantsVideoGenerationNow(
  text: string,
  hasActiveScript: boolean,
  forceFlag?: boolean
): boolean {
  if (forceFlag) return true;
  const low = text.toLowerCase();

  // Direct creation commands with topic or script
  const directPatterns = [
    /\b(create|make|generate|render|build)\b.*\b(video|reel|short|shorts|clip)\b/i,
    /\b(video|reel|short)\b.*\b(bana|banao|bana do|bna do|banaye|create|generate)\b/i,
    /(वीडियो|रील).*(बना|बनाओ|बनाएं|तैयार)/,
    /\b(generate it|make it|go ahead|render it|start generating|haan bana do|banado)\b/i,
  ];
  if (directPatterns.some((re) => re.test(low))) return true;

  // Follow-up modification on an existing video/script like "isme music add kar do" or "thoda professional bana do"
  if (
    hasActiveScript &&
    /\b(isme|isko|regenerate|music|volume|hindi mein|english mein|professional|emotional)\b/i.test(
      low
    )
  ) {
    return false; // Handle as refinement/update first or check below
  }

  return false;
}

function summarizeOldHistory(history: ChatMessage[]): string {
  if (history.length <= 6) return "";
  const older = history.slice(0, history.length - 6);
  const topics = older
    .filter((m) => m.role === "user")
    .map((m) => m.content.slice(0, 70))
    .join(" | ");
  return `Earlier in this conversation, the user discussed: ${topics}`;
}

export async function runConversationalTurn(
  req: ChatTurnRequest
): Promise<ChatTurnResponse> {
  const text = req.message.trim();
  const lang = detectLanguage(text);
  const prefFormat = req.preferences?.defaultFormat ?? "reels-9-16";
  const prefGender = req.preferences?.defaultVoiceGender ?? "female";
  const prefStyle = req.preferences?.defaultStyle ?? "Motivational";

  const baseSettings: VideoSettings = {
    ...DEFAULT_VIDEO_SETTINGS,
    format: inferFormatFromText(text, prefFormat),
    language: lang === "en" ? "en" : "hi",
    style: inferStyleFromText(text, prefStyle),
    voiceGender: prefGender,
    autoDuration: true,
  };

  // Check if user requested > 60 seconds explicitly
  const reqSec = inferRequestedSeconds(text);
  if (reqSec && reqSec > STRICT_MAX_DURATION_SEC) {
    return {
      detectedLanguage: lang,
      action: "chat",
      reply: replyInLanguage(lang, {
        en: `I can generate videos up to **60 seconds maximum** (not ${reqSec}s). Want me to create a crisp 60-second version covering the key points?`,
        hiDev: `मैं अधिकतम **60 सेकंड** तक का ही वीडियो बना सकता हूँ (${reqSec} सेकंड का नहीं)। क्या मैं मुख्य बातों के साथ एक 60-सेकंड का शानदार वीडियो बना दूँ?`,
        hiRoman: `Main maximum **60 seconds** tak ka hi video bana sakta hoon (${reqSec}s ka nahi). Kya main main points ke saath ek crisp 60-second version bana doon?`,
        hinglish: `Maximum video limit **60 seconds** hai (${reqSec}s allowed nahi hai). Kya main key points ke saath ek crisp 60-second version create kar doon?`,
      }),
    };
  }

  // Live progress / ETA questions while a video is rendering
  const low = text.toLowerCase();
  if (
    req.activeVideo &&
    req.activeVideo.status !== "completed" &&
    req.activeVideo.status !== "failed" &&
    req.activeVideo.status !== "cancelled" &&
    /\b(time|kitna|ktna|der|wait|stuck|progress|eta|remaining|kab|long)\b|(कितना|समय|देर|कब)/i.test(
      low
    )
  ) {
    const pct = Math.round(req.activeVideo.progress || 0);
    const eta = req.activeVideo.etaSeconds;
    const etaText =
      typeof eta === "number" && eta > 0
        ? eta < 60
          ? `~${eta} seconds`
          : `~${Math.ceil(eta / 60)} minute(s)`
        : "a short moment";
    return {
      detectedLanguage: lang,
      action: "chat",
      reply: replyInLanguage(lang, {
        en: `Your video is currently at **${pct}%** (${req.activeVideo.statusMessage}). Estimated time remaining: **${etaText}**.`,
        hiDev: `आपका वीडियो अभी **${pct}%** पर है (${req.activeVideo.statusMessage})। अनुमानित समय: **${etaText}**।`,
        hiRoman: `Aapka video abhi **${pct}%** par hai (${req.activeVideo.statusMessage}). Lagbhag **${etaText}** aur lagenge.`,
        hinglish: `Aapka video abhi **${pct}%** complete hua hai (${req.activeVideo.statusMessage}). Est. remaining time: **${etaText}**.`,
      }),
    };
  }

  // Handle download / help questions naturally using active video context
  if (/\b(download|save)\b/i.test(low) && countWords(text) <= 10) {
    const hasVideo = Boolean(req.activeVideo?.videoUrl);
    return {
      detectedLanguage: lang,
      action: "chat",
      reply: hasVideo
        ? replyInLanguage(lang, {
            en: "Your video is right here in the chat—just click the **Download MP4** button directly below the video player.",
            hiDev: "आपका वीडियो यहीं चैट में है—वीडियो प्लेयर के ठीक नीचे **Download MP4** बटन पर क्लिक करें।",
            hiRoman: "Aapka video yahin chat mein hai—video player ke bilkul neeche **Download MP4** button par click kar do.",
            hinglish: "Aapka video yahin chat mein ready hai—player ke neeche **Download MP4** button par click karke seedha save kar sakte ho.",
          })
        : replyInLanguage(lang, {
            en: "Once your video finishes rendering, a **Download MP4** button appears right below the player inside this chat. Share a topic or script whenever you're ready!",
            hiDev: "जैसे ही वीडियो रेंडर होगा, यहीं चैट में प्लेयर के नीचे **Download MP4** बटन आ जाएगा। आप किस विषय पर वीडियो बनाना चाहते हैं?",
            hiRoman: "Jaise hi video render hoga, yahin player ke neeche **Download MP4** button aa jayega. Batao kis topic par video banana hai?",
            hinglish: "Video render hote hi player ke neeche **Download MP4** button show hoga. Batao kis topic ya script par video banana hai?",
          }),
    };
  }

  // If user pasted a complete script -> preserve it & check 60s length
  if (looksLikePastedScript(text)) {
    const uncapped = estimateUncappedSpeechDurationSec(text, baseSettings.voiceSpeed);
    const scriptResult = await generateScriptWithAI(text, baseSettings, {
      providedScript: text,
    });

    const scriptPreview: ScriptPreview = {
      title: scriptResult.title,
      hook: scriptResult.hook,
      fullScript: scriptResult.fullScript,
      language: scriptResult.detectedLanguage,
      estimatedDurationSec: scriptResult.estimatedDurationSec,
      scenes: scriptResult.scenes.map((s) => ({
        index: s.index,
        narration: s.narration,
        visualPrompt: s.visualPrompt,
        durationSec: s.durationSec,
      })),
      exceedsLimit: uncapped > STRICT_MAX_DURATION_SEC,
    };

    if (uncapped > STRICT_MAX_DURATION_SEC) {
      return {
        detectedLanguage: lang,
        action: "draft_script",
        scriptPreview,
        reply: replyInLanguage(lang, {
          en: `I analyzed your script—at normal speaking speed it is about **${uncapped} seconds**, which is over our **60-second** maximum limit. Would you like me to tighten it to fit within 60 seconds, or click **Generate Video** to render the 60-second trimmed version?`,
          hiDev: `मैंने आपकी स्क्रिप्ट देख ली—यह सामान्य गति से लगभग **${uncapped} सेकंड** की है, जो **60 सेकंड** की अधिकतम सीमा से ज़्यादा है। क्या मैं इसे छोटा करके 60 सेकंड में फिट कर दूँ, या आप इसे सीधे जनरेट करना चाहेंगे?`,
          hiRoman: `Maine aapki script check ki—normal speed par yeh lagbhag **${uncapped} seconds** ki hai, jo **60 seconds** ki limit se zyada hai. Kya main isko tighten karke 60 seconds mein fit kar doon?`,
          hinglish: `Maine aapki script analyze ki—normal speed par yeh ~**${uncapped} seconds** ki hai, jo **60-second** limit se zyada hai. Kya main main points rakhte hue isko 60 seconds mein fit kar doon?`,
        }),
      };
    }

    if (req.forceGenerateVideo) {
      return {
        detectedLanguage: lang,
        action: "generate_video",
        scriptPreview,
        videoRequest: {
          prompt: scriptResult.title,
          providedScript: scriptResult.fullScript,
          settings: {
            ...baseSettings,
            durationSec: scriptResult.estimatedDurationSec,
          },
        },
        reply: replyInLanguage(lang, {
          en: `Got it! I kept your exact script (~${scriptResult.estimatedDurationSec}s) and started generating your video with matching visuals, voiceover, and captions.`,
          hiDev: `बिल्कुल! मैंने आपकी मूल स्क्रिप्ट (~${scriptResult.estimatedDurationSec} सेकंड) को सुरक्षित रखते हुए वीडियो बनाना शुरू कर दिया है।`,
          hiRoman: `Samajh gaya! Maine aapki exact script (~${scriptResult.estimatedDurationSec}s) ke hisaab se video banana shuru kar diya hai.`,
          hinglish: `Done! Maine aapki exact script (~${scriptResult.estimatedDurationSec}s) ke according matching visuals, voiceover aur captions ke saath video generation start kar diya hai.`,
        }),
      };
    }

    return {
      detectedLanguage: lang,
      action: "draft_script",
      scriptPreview,
      reply: replyInLanguage(lang, {
        en: `Nice script! I divided it into ${scriptPreview.scenes.length} matching scenes (~${scriptPreview.estimatedDurationSec}s total). Click **Generate Video** below whenever you're ready, or tell me what to tweak.`,
        hiDev: `बढ़िया स्क्रिप्ट है! मैंने इसे ${scriptPreview.scenes.length} दृश्यों में बाँट दिया है (~${scriptPreview.estimatedDurationSec} सेकंड)। तैयार हों तो **Generate Video** दबाएं या बदलाव बताएं।`,
        hiRoman: `Badhiya script hai! Maine isko ${scriptPreview.scenes.length} scenes mein divide kar diya hai (~${scriptPreview.estimatedDurationSec}s). Ready ho toh **Generate Video** click karo ya batao kya change karna hai.`,
        hinglish: `Great script! Maine isko ${scriptPreview.scenes.length} matching scenes (~${scriptPreview.estimatedDurationSec}s) mein plan kar diya hai. Ready ho toh **Generate Video** par click karo ya koi edit batao.`,
      }),
    };
  }

  // Use Gemini for rich conversational intelligence when GEMINI_API_KEY is available
  const apiKey = process.env.GEMINI_API_KEY;
  const hasActiveScript = Boolean(req.activeScript);
  const explicitGenerate = wantsVideoGenerationNow(
    text,
    hasActiveScript,
    req.forceGenerateVideo
  );

  if (apiKey && !isSimpleGreeting(text)) {
    try {
      const historySummary = summarizeOldHistory(req.history);
      const recentTurns = req.history
        .slice(-6)
        .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
        .join("\n");

      const activeContext = req.activeScript
        ? `Current Active Script (${req.activeScript.language}, ~${req.activeScript.estimatedDurationSec}s): "${req.activeScript.fullScript}"`
        : "No active script yet.";

      const systemInstruction = `You are AI Video Studio's intelligent, warm, human-like conversational assistant.
${APP_KNOWLEDGE}

STRICT LANGUAGE MATCHING RULE:
- Detected language of user's latest message: ${lang}.
- If "hi-devanagari", reply in natural Devanagari Hindi.
- If "hi-roman", reply in natural Roman Hindi (e.g., "Bilkul! Kis topic par video banana chahte ho?").
- If "hinglish", reply in natural Hinglish.
- If "en", reply in natural English.
- NEVER sound robotic or start with "Certainly! I would be happy to help you." Keep replies concise, helpful, and friendly.

CONVERSATION CONTEXT:
${historySummary}
${recentTurns}
${activeContext}
Active Video Status: ${req.activeVideo?.status || "none"}

TASK:
Decide the right action:
- "chat": if the user is greeting, asking a question, chatting, or gave a vague request like "mujhe video banana hai" without a topic (ask ONLY 1 short, clear follow-up question).
- "draft_script": if the user wants a script drafted or refined first without rendering yet.
- "generate_video": if the user asked to create/make/generate a video on a clear topic OR confirmed generating the active script (or set forceGenerateVideo=${Boolean(
        req.forceGenerateVideo
      )}).

Return ONLY valid JSON:
{
  "reply": "Your natural conversational reply in the user's exact language/script",
  "action": "chat" | "draft_script" | "generate_video",
  "videoTopicOrPrompt": "Resolved topic/prompt combining conversation context (e.g. if user just said 'Hindi mein', combine with previous topic)",
  "useActiveScript": boolean,
  "requestedSeconds": number | null
}`;

      const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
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
                parts: [{ text: `${systemInstruction}\n\nLatest user message: ${text}` }],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.65,
            },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw);
          const chosenAction = req.forceGenerateVideo
            ? "generate_video"
            : parsed.action || "chat";
          const resolvedPrompt = String(parsed.videoTopicOrPrompt || text).trim();
          const maxSec = parsed.requestedSeconds
            ? Math.min(STRICT_MAX_DURATION_SEC, Math.max(5, Number(parsed.requestedSeconds)))
            : reqSec;

          if (chosenAction === "generate_video" || chosenAction === "draft_script") {
            const useActive = Boolean(parsed.useActiveScript && req.activeScript);
            const scriptRes = await generateScriptWithAI(resolvedPrompt, baseSettings, {
              providedScript: useActive ? req.activeScript?.fullScript : undefined,
              requestedMaxSec: maxSec,
            });
            const preview: ScriptPreview = {
              title: scriptRes.title,
              hook: scriptRes.hook,
              fullScript: scriptRes.fullScript,
              language: scriptRes.detectedLanguage,
              estimatedDurationSec: scriptRes.estimatedDurationSec,
              scenes: scriptRes.scenes.map((s) => ({
                index: s.index,
                narration: s.narration,
                visualPrompt: s.visualPrompt,
                durationSec: s.durationSec,
              })),
            };

            return {
              detectedLanguage: lang,
              action: chosenAction,
              reply: String(parsed.reply || "Got it, working on that now!"),
              scriptPreview: preview,
              ...(chosenAction === "generate_video"
                ? {
                    videoRequest: {
                      prompt: resolvedPrompt,
                      providedScript: preview.fullScript,
                      settings: {
                        ...baseSettings,
                        language: preview.language === "en" ? "en" : "hi",
                        durationSec: preview.estimatedDurationSec,
                      },
                    },
                  }
                : {}),
            };
          }

          return {
            detectedLanguage: lang,
            action: "chat",
            reply: String(parsed.reply || "Tell me what you'd like to create!"),
          };
        }
      }
    } catch {
      // Fall through cleanly to local intelligent assistant
    }
  }

  // Local intelligent fallback (handles greetings, vague intent, context memory, and generation)
  if (isSimpleGreeting(text)) {
    return {
      detectedLanguage: lang,
      action: "chat",
      reply: replyInLanguage(lang, {
        en: "Hey! What kind of short video are we creating today? You can share an idea or paste a script.",
        hiDev: "नमस्ते! आज किस विषय पर वीडियो बनाना है? आप कोई आइडिया बता सकते हैं या अपनी स्क्रिप्ट पेस्ट कर सकते हैं।",
        hiRoman: "Hey! Kaise ho? Aaj kis topic par video banana hai? Idea batao ya seedha script paste kar do.",
        hinglish: "Hey! Aaj kya create karna hai? Topic batao ya apni script paste kar do, main video ready kar dunga.",
      }),
    };
  }

  // Check if vague intent without topic (e.g., "mujhe ek video banana hai", "मुझे एक वीडियो बनाना है।")
  const hasVideoWord = /\b(video|reel|short)\b|(वीडियो|रील)/i.test(text);
  const hasTopicKeyword =
    /\b(about|on|par|ke baare|discipline|hard work|habit|business|website|money|fitness|study|success|morning|motivation)\b|(विषय|मेहनत|अनुशासन|बिजनेस|वेबसाइट|सफलता|मोटिवेशन)/i.test(
      text
    );
  const vagueNoTopic =
    countWords(text) <= 9 && hasVideoWord && !hasTopicKeyword && !req.activeScript;

  if (vagueNoTopic && !req.forceGenerateVideo) {
    return {
      detectedLanguage: lang,
      action: "chat",
      reply: replyInLanguage(lang, {
        en: "Sure! What topic or message would you like the video to be about?",
        hiDev: "बिल्कुल! आप किस विषय पर वीडियो बनाना चाहते हैं?",
        hiRoman: "Bilkul! Kis topic par video banana chahte ho?",
        hinglish: "Bilkul! Kis topic par aur kis style (motivational, educational, ya business) mein video banana hai?",
      }),
    };
  }

  // Context carry-over: if user gives a short refinement like "Hindi mein", "thoda emotional", "isme music add kar do"
  const lastUserTopic = [...req.history]
    .reverse()
    .find((m) => m.role === "user" && countWords(m.content) >= 4)?.content;

  const isRefinement =
    (req.activeScript || lastUserTopic) &&
    countWords(text) <= 7 &&
    /\b(hindi|english|hinglish|emotional|professional|cinematic|music|fast|slow|shorter)\b/i.test(
      text
    );

  const combinedPrompt = isRefinement
    ? `${req.activeScript?.title || lastUserTopic || ""} (${text})`.trim()
    : text;

  const shouldGenerate = explicitGenerate || countWords(text) >= 5;

  if (shouldGenerate) {
    const scriptRes = await generateScriptWithAI(combinedPrompt, baseSettings, {
      requestedMaxSec: reqSec,
    });
    const preview: ScriptPreview = {
      title: scriptRes.title,
      hook: scriptRes.hook,
      fullScript: scriptRes.fullScript,
      language: scriptRes.detectedLanguage,
      estimatedDurationSec: scriptRes.estimatedDurationSec,
      scenes: scriptRes.scenes.map((s) => ({
        index: s.index,
        narration: s.narration,
        visualPrompt: s.visualPrompt,
        durationSec: s.durationSec,
      })),
    };

    const triggerNow = explicitGenerate || Boolean(req.forceGenerateVideo);
    return {
      detectedLanguage: lang,
      action: triggerNow ? "generate_video" : "draft_script",
      scriptPreview: preview,
      reply: triggerNow
        ? replyInLanguage(lang, {
            en: `On it! I wrote a ${preview.estimatedDurationSec}-second script (${preview.scenes.length} scenes) and started generating your video right here.`,
            hiDev: `बिल्कुल! मैंने ${preview.estimatedDurationSec} सेकंड की स्क्रिप्ट (${preview.scenes.length} दृश्य) तैयार करके वीडियो बनाना शुरू कर दिया है।`,
            hiRoman: `Bilkul! Maine ${preview.estimatedDurationSec} second ki script (${preview.scenes.length} scenes) likh kar video banana shuru kar diya hai.`,
            hinglish: `Done! Maine ${preview.estimatedDurationSec}-second ki script (${preview.scenes.length} scenes) ready karke yahin video generation start kar diya hai.`,
          })
        : replyInLanguage(lang, {
            en: `Here's a ${preview.estimatedDurationSec}-second script idea (${preview.scenes.length} scenes). Hit **Generate Video** to render it, or tell me what to adjust!`,
            hiDev: `यहाँ ${preview.estimatedDurationSec} सेकंड की स्क्रिप्ट (${preview.scenes.length} दृश्य) तैयार है। वीडियो बनाने के लिए **Generate Video** पर क्लिक करें या बदलाव बताएं।`,
            hiRoman: `Yeh rahi ${preview.estimatedDurationSec} second ki script (${preview.scenes.length} scenes). Video banane ke liye **Generate Video** dabao ya koi change batao!`,
            hinglish: `Yeh ${preview.estimatedDurationSec}-second ki script (${preview.scenes.length} scenes) ready hai. Render karne ke liye **Generate Video** par click karo ya koi edit batao!`,
          }),
      ...(triggerNow
        ? {
            videoRequest: {
              prompt: combinedPrompt,
              providedScript: preview.fullScript,
              settings: {
                ...baseSettings,
                language: preview.language === "en" ? "en" : "hi",
                durationSec: preview.estimatedDurationSec,
              },
            },
          }
        : {}),
    };
  }

  return {
    detectedLanguage: lang,
    action: "chat",
    reply: replyInLanguage(lang, {
      en: "Got it—share a bit more detail on the topic or paste your script, and I'll turn it into a video.",
      hiDev: "समझ गया—थोड़ा और बताइए कि वीडियो किस विषय पर हो, या अपनी स्क्रिप्ट पेस्ट कर दीजिए।",
      hiRoman: "Samajh gaya—thoda aur detail mein topic batao ya apni script paste kar do, main video bana dunga.",
      hinglish: "Samajh gaya—topic ke baare mein thoda aur detail do ya script paste kar do, main video create kar dunga.",
    }),
  };
}
