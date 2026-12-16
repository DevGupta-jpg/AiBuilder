"use client";

import React from "react";
import {
  DURATION_PRESETS,
  STRICT_MAX_DURATION_SEC,
  STRICT_MIN_DURATION_SEC,
} from "@/types/video";

interface DurationSelectorProps {
  value: number;
  onChange: (sec: number) => void;
}

export function DurationSelector({ value, onChange }: DurationSelectorProps) {
  const clampDuration = (raw: number) => {
    if (Number.isNaN(raw)) return STRICT_MIN_DURATION_SEC;
    return Math.min(STRICT_MAX_DURATION_SEC, Math.max(STRICT_MIN_DURATION_SEC, Math.round(raw)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-[#525252]">
          Duration (1s – 60s max)
        </label>
        <span className="text-xs font-semibold text-[#F97316]">
          {value}s
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {DURATION_PRESETS.map((preset) => {
          const active = value === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(preset)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                active
                  ? "bg-[#F97316] border-[#F97316] text-white"
                  : "bg-[#FFFFFF] border-[#E5E7EB] text-[#171717] hover:bg-[#FAFAF9]"
              }`}
            >
              {preset}s
            </button>
          );
        })}

        <div className="flex items-center gap-1.5 ml-auto">
          <input
            type="number"
            min={STRICT_MIN_DURATION_SEC}
            max={STRICT_MAX_DURATION_SEC}
            value={value}
            onChange={(e) => onChange(clampDuration(Number(e.target.value)))}
            className="w-16 px-2.5 py-1.5 text-xs rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-[#171717] focus:outline-none focus:border-[#F97316]"
            aria-label="Custom duration in seconds (1 to 60)"
          />
          <span className="text-xs text-[#737373]">sec</span>
        </div>
      </div>

      <input
        type="range"
        min={STRICT_MIN_DURATION_SEC}
        max={STRICT_MAX_DURATION_SEC}
        value={value}
        onChange={(e) => onChange(clampDuration(Number(e.target.value)))}
        className="w-full accent-[#F97316] cursor-pointer"
        aria-label="Duration slider from 1 to 60 seconds"
      />
    </div>
  );
}
