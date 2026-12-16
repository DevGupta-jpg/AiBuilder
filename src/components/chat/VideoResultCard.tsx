"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  RotateCcw,
  Download,
  RefreshCw,
  Copy,
  Check,
  CheckCircle2,
  Loader2,
  Circle,
  AlertCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Clock,
} from "lucide-react";
import { GENERATION_STEPS, VideoProject } from "@/types/video";

interface VideoResultCardProps {
  video: VideoProject;
  onCancel?: (videoId: string) => void;
  onRetry?: (video: VideoProject) => void;
  onRegenerate?: (video: VideoProject) => void;
}

export function VideoResultCard({
  video,
  onCancel,
  onRetry,
  onRegenerate,
}: VideoResultCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showScenes, setShowScenes] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const currentIdx = GENERATION_STEPS.findIndex((s) => s.key === video.status);
  const isCompleted = video.status === "completed" && Boolean(video.videoUrl);
  const isFailed = video.status === "failed";
  const isCancelled = video.status === "cancelled";
  const isRunning = !isCompleted && !isFailed && !isCancelled;

  useEffect(() => {
    if (!isRunning) return;
    const startMs = new Date(video.startedAt || video.createdAt).getTime();
    const updateElapsed = () => {
      const diff = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setElapsedSec(diff);
    };
    updateElapsed();
    const timer = setInterval(updateElapsed, 1000);
    return () => clearInterval(timer);
  }, [isRunning, video.startedAt, video.createdAt]);

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${String(rem).padStart(2, "0")}`;
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const handleReplay = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play();
    setPlaying(true);
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  };

  const handleFullscreen = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.requestFullscreen) void el.requestFullscreen();
  };

  const handleCopyLink = async () => {
    if (!video.videoUrl) return;
    const fullUrl = video.videoUrl.startsWith("http")
      ? video.videoUrl
      : `${window.location.origin}${video.videoUrl}`;
    await navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mt-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden max-w-xl">
      {/* Progress State */}
      {isRunning && (
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--text-main)]">
                Generating your video...
              </p>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {video.statusMessage}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-[var(--accent)] tabular-nums">
                {Math.round(video.progress)}%
              </span>
              {onCancel && (
                <button
                  type="button"
                  onClick={() => onCancel(video.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-color)] text-xs text-[var(--text-muted)] hover:text-red-500 hover:border-red-400 transition-colors cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3 h-3 text-[var(--accent)]" />
              Elapsed: <strong className="text-[var(--text-main)]">{formatTimer(elapsedSec)}</strong>
            </span>
            <span className="tabular-nums">
              {typeof video.etaSeconds === "number" && video.etaSeconds > 0
                ? `Est. remaining: ~${video.etaSeconds < 60 ? `${video.etaSeconds}s` : `${Math.ceil(video.etaSeconds / 60)}m`}`
                : "Estimating remaining time..."}
            </span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(5, video.progress))}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
            {GENERATION_STEPS.map((step, idx) => {
              const done = currentIdx > idx;
              const active = currentIdx === idx;
              return (
                <div
                  key={step.key}
                  className={`flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg ${
                    done
                      ? "text-[var(--text-main)]"
                      : active
                      ? "bg-[var(--accent-soft)] text-[var(--text-main)] font-medium"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  ) : active ? (
                    <Loader2 className="w-3.5 h-3.5 text-[var(--accent)] animate-spin shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 opacity-40 shrink-0" />
                  )}
                  <span className="truncate">{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Failed / Cancelled State */}
      {(isFailed || isCancelled) && (
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-red-500">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">
                {isCancelled ? "Generation cancelled" : "Video generation failed"}
              </p>
              {video.errorMessage && (
                <p className="text-[var(--text-muted)] mt-0.5">{video.errorMessage}</p>
              )}
            </div>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={() => onRetry(video)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Completed Embedded Player & Direct Controls */}
      {isCompleted && video.videoUrl && (
        <div>
          <div className="bg-black flex items-center justify-center relative">
            <video
              ref={videoRef}
              src={video.videoUrl}
              playsInline
              preload="metadata"
              controls
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              className="w-full max-h-[420px] object-contain"
            />
          </div>

          {/* Direct Action Bar inside the same chat panel */}
          <div className="p-3.5 space-y-3 border-t border-[var(--border-color)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-xs font-medium cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  onClick={handleReplay}
                  className="p-1.5 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  title="Replay"
                  aria-label="Replay video"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="p-1.5 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  title="Toggle mute"
                  aria-label="Toggle mute"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleFullscreen}
                  className="p-1.5 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  title="Fullscreen"
                  aria-label="Fullscreen video"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="text-[11px] text-[var(--text-muted)]">
                {video.actualDurationSec ?? video.settings.durationSec}s •{" "}
                {video.settings.language.toUpperCase()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={
                  video.videoUrl.startsWith("/api/")
                    ? `${video.videoUrl}${video.videoUrl.includes("?") ? "&" : "?"}download=1`
                    : video.videoUrl
                }
                download={`${video.id}.mp4`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download MP4
              </a>

              {onRegenerate && (
                <button
                  type="button"
                  onClick={() => onRegenerate(video)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-xs font-medium cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerate
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-xs font-medium cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent)]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy Link"}
              </button>

              {video.scenes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowScenes((s) => !s)}
                  className="ml-auto inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  {showScenes ? "Hide scenes" : `${video.scenes.length} scenes`}
                  {showScenes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {showScenes && video.scenes.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-color)] space-y-2">
                {video.scenes.map((sc) => (
                  <div
                    key={sc.id}
                    className="text-xs p-2.5 rounded-xl bg-[var(--bg-subtle)] space-y-1"
                  >
                    <div className="flex justify-between font-medium text-[var(--text-main)]">
                      <span>Scene {sc.index}</span>
                      <span className="text-[var(--accent)]">{sc.durationSec}s</span>
                    </div>
                    <p className="text-[var(--text-main)]">{sc.narration}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
