import { DetectedLanguage } from "@/types/chat";
import { STRICT_MAX_DURATION_SEC, STRICT_MIN_DURATION_SEC, VideoLanguage } from "@/types/video";

const DEVANAGARI_RE = /[\u0900-\u097F]/;

// Common Roman Hindi markers used in casual/conversational Hindi & Hinglish
const ROMAN_HINDI_WORDS = new Set([
  "mujhe", "mujhko", "mera", "meri", "mere", "tum", "tumhara", "aap", "aapka", "aapki", "aapke",
  "kya", "kyun", "kyunki", "kaise", "kaisa", "kaisi", "kab", "kahan", "kaun", "kitna", "kitni",
  "hai", "hain", "ho", "hoon", "tha", "thi", "the", "hoga", "hogi", "honge",
  "kar", "karo", "karna", "karta", "karti", "karte", "kiya", "kiye", "karunga", "karungi", "karenge",
  "bana", "banao", "banana", "banaye", "banaya", "banayein", "banwaiye",
  "chahiye", "chahte", "chahta", "chahti", "sakte", "sakta", "sakti",
  "nahi", "nahin", "mat", "haan", "han", "bilkul", "zaroor", "zaroori",
  "aur", "ya", "lekin", "par", "pe", "mein", "me", "se", "ko", "ka", "ki", "ke", "liye",
  "isme", "isko", "isliye", "usme", "usko", "woh", "wo", "yeh", "ye", "sab", "kuch", "koi",
  "ek", "do", "teen", "roz", "aaj", "kal", "abhi", "jaldi", "thoda", "bahut", "zyada", "kam",
  "batao", "samjha", "samajh", "dikhao", "dikhta", "dikhti", "dekho", "sunno", "bharosa",
  "bhai", "yaar", "dost", "shuru", "khatam", "wala", "wali", "wale", "sirf", "bina", "jhanjhat",
  "seedha", "apna", "apni", "apne", "paas", "upar", "neeche", "pehle", "pehli", "doosri", "teesri",
  "baat", "ghante", "khula", "rehta", "rehti", "kho", "rahe", "raha", "rahi", "milta", "milti",
  "achha", "accha", "badiya", "badhiya", "sahi", "galat", "madad", "waqt", "samay", "mehnat",
  "safalta", "zindagi", "kahani", "soch", "lakshya", "kaam", "paisa", "duniya",
]);

const ENGLISH_COMMON_WORDS = new Set([
  "the", "is", "are", "was", "were", "have", "has", "had", "will", "would", "can", "could",
  "should", "with", "about", "from", "this", "that", "these", "those", "your", "you", "my",
  "create", "make", "generate", "video", "script", "motivational", "educational", "business",
  "explainer", "story", "please", "want", "need", "help", "how", "what", "why", "when",
  "download", "change", "edit", "music", "voice", "captions", "professional", "cinematic",
  "success", "work", "hard", "discipline", "focus", "morning", "habits", "customers", "website",
]);

export function detectLanguage(text: string): DetectedLanguage {
  const trimmed = text.trim();
  if (!trimmed) return "en";

  if (DEVANAGARI_RE.test(trimmed)) {
    return "hi-devanagari";
  }

  const tokens = trimmed
    .toLowerCase()
    .replace(/[^a-z\s']/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return "en";

  let hindiHits = 0;
  let englishHits = 0;

  for (const tok of tokens) {
    if (ROMAN_HINDI_WORDS.has(tok)) hindiHits++;
    else if (ENGLISH_COMMON_WORDS.has(tok)) englishHits++;
  }

  const hindiRatio = hindiHits / tokens.length;

  if (hindiHits >= 2 && englishHits >= 2) {
    return "hinglish";
  }
  if (hindiHits >= 2 || hindiRatio >= 0.25) {
    return englishHits >= 1 && hindiHits <= 3 ? "hinglish" : "hi-roman";
  }
  if (hindiHits === 1 && tokens.length <= 4) {
    return "hi-roman";
  }

  return "en";
}

export function toTtsLanguage(lang: DetectedLanguage): VideoLanguage {
  return lang === "en" ? "en" : "hi";
}

export function getLanguageLabel(lang: DetectedLanguage): string {
  switch (lang) {
    case "hi-devanagari":
      return "Hindi";
    case "hi-roman":
      return "Hindi (Roman)";
    case "hinglish":
      return "Hinglish";
    default:
      return "English";
  }
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Estimates natural spoken duration directly from script word count and speed.
 * Does NOT pad or force 30s/60s.
 */
export function estimateSpeechDurationSec(text: string, voiceSpeed = 1.0): number {
  const words = countWords(text);
  if (words === 0) return 5;
  const wordsPerSecond = 2.35 * Math.max(0.8, Math.min(1.3, voiceSpeed));
  const rawSec = Math.ceil(words / wordsPerSecond) + 1; // +1s natural intro/outro breathing room
  return Math.max(STRICT_MIN_DURATION_SEC, Math.min(STRICT_MAX_DURATION_SEC, rawSec));
}

export function estimateUncappedSpeechDurationSec(text: string, voiceSpeed = 1.0): number {
  const words = countWords(text);
  if (words === 0) return 5;
  const wordsPerSecond = 2.35 * Math.max(0.8, Math.min(1.3, voiceSpeed));
  return Math.ceil(words / wordsPerSecond) + 1;
}
