"use client";

import React, { useEffect, useState } from "react";
import { X, Sun, Moon, CheckCircle2 } from "lucide-react";
import { UserPreferences } from "@/types/chat";
import { FORMAT_OPTIONS, STYLE_OPTIONS, VideoFormat, VideoStyle, VoiceGender } from "@/types/video";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => void;
}

export function SettingsModal({
  open,
  onClose,
  preferences,
  onUpdatePreferences,
}: SettingsModalProps) {
  const [health, setHealth] = useState<{
    ffmpeg?: boolean;
    edgeTts?: boolean;
    geminiConfigured?: boolean;
    firebaseClientConfigured?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => setHealth(null));
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-main)] p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
          <h2 className="text-base font-semibold">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Black & White Theme Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[var(--text-muted)]">
            Theme (Black &amp; White)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdatePreferences({ ...preferences, theme: "light" })}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                preferences.theme === "light"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-main)]"
                  : "border-[var(--border-color)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <Sun className="w-4 h-4" />
              White (Light)
            </button>
            <button
              type="button"
              onClick={() => onUpdatePreferences({ ...preferences, theme: "dark" })}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                preferences.theme === "dark"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-main)]"
                  : "border-[var(--border-color)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <Moon className="w-4 h-4" />
              Black (Dark)
            </button>
          </div>
        </div>

        {/* Video Defaults */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Default Video Format
            </label>
            <select
              value={preferences.defaultFormat}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  defaultFormat: e.target.value as VideoFormat,
                })
              }
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-main)]"
            >
              {FORMAT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.ratio})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Voice
              </label>
              <select
                value={preferences.defaultVoiceGender}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    defaultVoiceGender: e.target.value as VoiceGender,
                  })
                }
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-main)]"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Style
              </label>
              <select
                value={preferences.defaultStyle}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    defaultStyle: e.target.value as VideoStyle,
                  })
                }
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-main)]"
              >
                {STYLE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Engine Status */}
        {health && (
          <div className="pt-3 border-t border-[var(--border-color)] space-y-1.5 text-xs">
            <p className="font-medium text-[var(--text-muted)]">System Status</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "FFmpeg", ok: health.ffmpeg },
                { label: "Hindi/EN TTS", ok: health.edgeTts },
                { label: "Gemini AI", ok: health.geminiConfigured },
                { label: "Firebase", ok: health.firebaseClientConfigured },
              ].map((s) => (
                <div
                  key={s.label}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)]"
                >
                  <span>{s.label}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)]">
                    <CheckCircle2 className="w-3 h-3" />
                    {s.ok ? "Ready" : "Fallback"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
