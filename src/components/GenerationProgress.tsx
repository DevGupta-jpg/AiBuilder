"use client";

import React from "react";
import { CheckCircle2, Circle, Loader2, AlertCircle, RotateCcw } from "lucide-react";
import { GENERATION_STEPS, GenerationStepKey } from "@/types/video";

interface GenerationProgressProps {
  status: GenerationStepKey;
  progress: number;
  statusMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
}

export function GenerationProgress({
  status,
  progress,
  statusMessage,
  errorMessage,
  onRetry,
}: GenerationProgressProps) {
  const currentIndex = GENERATION_STEPS.findIndex((s) => s.key === status);
  const isFailed = status === "failed";

  return (
    <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-semibold text-[#171717]">
            {isFailed
              ? "Generation Failed"
              : status === "completed"
              ? "Video Ready"
              : "Creating Your Video"}
          </h3>
          <p className="text-sm text-[#737373] mt-0.5">
            {statusMessage || "Processing in the background..."}
          </p>
        </div>
        <span className="text-sm font-semibold text-[#F97316] tabular-nums">
          {Math.min(100, Math.max(0, Math.round(progress)))}%
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-[#FAFAF9] border border-[#E5E7EB] rounded-full overflow-hidden mb-5">
        <div
          className={`h-full transition-all duration-300 ${
            isFailed ? "bg-red-500" : "bg-[#F97316]"
          }`}
          style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
        />
      </div>

      {/* 7-Step Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {GENERATION_STEPS.map((step, idx) => {
          const isDone =
            status === "completed" || (!isFailed && currentIndex > idx);
          const isCurrent = !isFailed && status !== "completed" && currentIndex === idx;

          return (
            <div
              key={step.key}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-sm ${
                isDone
                  ? "bg-[#FFF7ED] border-[#FED7AA] text-[#171717]"
                  : isCurrent
                  ? "bg-[#FFFFFF] border-[#F97316] text-[#171717] font-medium"
                  : "bg-[#FAFAF9] border-[#E5E7EB] text-[#737373]"
              }`}
            >
              {isDone ? (
                <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0" />
              ) : isCurrent ? (
                <Loader2 className="w-4 h-4 text-[#F97316] animate-spin shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-[#D4D4D8] shrink-0" />
              )}
              <span>
                {idx + 1}. {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {isFailed && (
        <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMessage || "An unexpected error occurred while rendering."}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-medium transition-colors shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
