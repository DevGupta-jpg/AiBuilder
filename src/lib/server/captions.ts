import fs from "fs/promises";
import path from "path";
import { CaptionCue, VideoScene, VideoSettings } from "@/types/video";

function toAssTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(
    2,
    "0"
  )}.${String(cs).padStart(2, "0")}`;
}

function parseVttTimestamp(ts: string): number {
  const clean = ts.trim().replace(",", ".");
  const parts = clean.split(":");
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
  }
  if (parts.length === 2) {
    return Number(parts[0]) * 60 + Number(parts[1]);
  }
  return 0;
}

export async function buildCaptionCues(
  vttPath: string | null,
  scenes: VideoScene[],
  maxDurationSec: number
): Promise<CaptionCue[]> {
  if (vttPath) {
    try {
      const content = await fs.readFile(vttPath, "utf8");
      const blocks = content.split(/\r?\n\r?\n/);
      const cues: CaptionCue[] = [];

      for (const block of blocks) {
        const lines = block
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
        if (timeLineIdx === -1) continue;

        const [startStr, endStr] = lines[timeLineIdx].split("-->");
        const startSec = Math.min(maxDurationSec, parseVttTimestamp(startStr));
        const endSec = Math.min(maxDurationSec, parseVttTimestamp(endStr));
        const text = lines.slice(timeLineIdx + 1).join(" ").trim();
        if (!text || endSec <= startSec) continue;

        const words = text.split(/\s+/);
        const highlightWord = words.find((w) => w.length >= 5) || words[0];
        cues.push({
          id: `cue-${cues.length + 1}`,
          startSec,
          endSec,
          text,
          highlightWord,
        });
      }

      if (cues.length > 0) return cues;
    } catch {
      // Fallback to scene-based cues
    }
  }

  let cursor = 0;
  return scenes.map((scene, idx) => {
    const startSec = cursor;
    const endSec = Math.min(maxDurationSec, cursor + scene.durationSec);
    cursor = endSec;
    const words = scene.narration.split(/\s+/);
    return {
      id: `cue-${idx + 1}`,
      startSec,
      endSec,
      text: scene.narration,
      highlightWord: words.find((w) => w.length >= 5) || words[0],
    };
  });
}

function escapeAssText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\{/g, "\\{").replace(/\}/g, "\\}");
}

function formatCueLine(cue: CaptionCue, style: VideoSettings["captionStyle"]): string {
  const safe = escapeAssText(cue.text);
  if (style === "clean") return safe;

  // Highlight a key word in Orange (#F97316 -> ASS BGR &H001673F9&)
  if (cue.highlightWord) {
    const target = escapeAssText(cue.highlightWord);
    const replaced = safe.replace(
      target,
      `{\\c&H001673F9&\\b1}${target}{\\c&H00FFFFFF&\\b0}`
    );
    return style === "reels" ? `{\\b1}${replaced}{\\b0}` : replaced;
  }
  return safe;
}

export async function writeAssSubtitles(
  cues: CaptionCue[],
  settings: VideoSettings,
  width: number,
  height: number,
  workDir: string
): Promise<string> {
  const assPath = path.join(workDir, "captions.ass");
  const alignment =
    settings.captionPosition === "top"
      ? 8
      : settings.captionPosition === "center"
      ? 5
      : 2;
  const marginV =
    settings.captionPosition === "center" ? 20 : Math.round(height * 0.12);

  // Scale font size relative to 1080p canvas
  const fontSize = Math.round(settings.captionFontSize * (width / 720));

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${width}
PlayResY: ${height}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,${fontSize},&H00FFFFFF,&H001673F9,&H00171717,&H80000000,${
    settings.captionStyle === "reels" ? -1 : 0
  },0,0,0,100,100,0,0,1,3,1,${alignment},48,48,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const events = cues
    .map(
      (cue) =>
        `Dialogue: 0,${toAssTime(cue.startSec)},${toAssTime(
          cue.endSec
        )},Default,,0,0,0,,${formatCueLine(cue, settings.captionStyle)}`
    )
    .join("\n");

  await fs.writeFile(assPath, header + events + "\n", "utf8");
  return assPath;
}
