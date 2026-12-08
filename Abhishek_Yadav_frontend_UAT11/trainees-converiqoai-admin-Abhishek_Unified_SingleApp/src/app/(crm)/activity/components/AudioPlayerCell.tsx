"use client";

import React, { useState } from "react";
import { Play, Pause, Download, Loader2, VolumeX } from "lucide-react";
import { useAuthenticatedAudio } from "@/hooks/useAuthenticatedAudio";

interface AudioPlayerCellProps {
  recordingUrl?: string | null;
  durationSeconds?: number;
  recordId: string;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export default function AudioPlayerCell({
  recordingUrl,
  durationSeconds = 0,
  recordId,
}: AudioPlayerCellProps) {
  const [hasStarted, setHasStarted] = useState(false);
  const {
    hasAudio,
    status,
    errorMessage,
    isPlaying,
    currentTime,
    duration,
    playbackRate,
    cycleRate,
    togglePlay,
    seek,
    download,
  } = useAuthenticatedAudio({
    recordingUrl,
    fallbackDurationSeconds: durationSeconds,
    preloadBlob: false,
  });

  const totalDuration = duration > 0 ? duration : durationSeconds > 0 ? durationSeconds : 0;
  const isAvailable = hasAudio && status !== "unavailable" && status !== "error";

  const handleTogglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAvailable || status === "loading") return;
    if (!hasStarted) setHasStarted(true);
    await togglePlay();
  };

  const handleSliderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (!isAvailable || totalDuration <= 0) return;
    if (!hasStarted) setHasStarted(true);
    await seek(Number(e.target.value));
  };

  const cyclePlaybackRate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAvailable) return;
    cycleRate();
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAvailable) return;
    await download(`call-recording-${recordId}`);
  };

  if (!recordingUrl || status === "unavailable") {
    return (
      <div
        className="inline-flex items-center gap-1.5 text-[11px] text-gray-400 italic select-none"
        onClick={(e) => e.stopPropagation()}
        title="No audio recording available for this call"
      >
        <VolumeX className="w-3.5 h-3.5" />
        <span>No audio</span>
      </div>
    );
  }

  const progressPercent = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <div
      className="inline-flex items-center gap-2 select-none text-[11px] font-sans"
      onClick={(e) => e.stopPropagation()}
    >
      <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400 min-w-[32px] text-right">
        {hasStarted || currentTime > 0 ? formatClock(currentTime) : "00:00"}
      </span>

      <div className="relative w-20 sm:w-24 flex items-center h-4 cursor-pointer">
        <input
          type="range"
          min="0"
          max={totalDuration > 0 ? totalDuration : 1}
          step="0.1"
          disabled={!isAvailable || totalDuration <= 0}
          value={Math.min(currentTime, totalDuration > 0 ? totalDuration : 1)}
          onChange={handleSliderChange}
          aria-label="Audio progress slider"
          className="w-full h-[3px] bg-[#cbd5e1] dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-[#137BFF] disabled:opacity-40"
          style={{
            background: `linear-gradient(to right, #137BFF ${progressPercent}%, #cbd5e1 ${progressPercent}%)`,
          }}
        />
      </div>

      <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400 min-w-[32px] text-left">
        {totalDuration > 0 ? formatClock(totalDuration) : "--:--"}
      </span>

      <button
        type="button"
        onClick={cyclePlaybackRate}
        disabled={!isAvailable}
        title="Toggle playback speed"
        className="px-0.5 rounded text-[11px] font-medium text-[#137BFF] hover:underline cursor-pointer disabled:opacity-40"
      >
        {playbackRate}x
      </button>

      <button
        type="button"
        onClick={handleDownload}
        disabled={!isAvailable}
        title={errorMessage || "Download recording"}
        aria-label="Download call audio"
        className="p-0.5 rounded text-[#137BFF] hover:opacity-80 transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <Download className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={handleTogglePlay}
        disabled={!isAvailable || status === "loading"}
        title={
          status === "error"
            ? errorMessage || "Recording file not found"
            : isPlaying
            ? "Pause audio"
            : "Play audio"
        }
        aria-label={isPlaying ? "Pause audio" : "Play audio"}
        className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform active:scale-95 shadow-xs ${
          status === "error"
            ? "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400 cursor-not-allowed"
            : "bg-[#137BFF] hover:bg-[#0B5FD3] text-white cursor-pointer disabled:opacity-40"
        }`}
      >
        {status === "loading" ? (
          <Loader2 className="w-2.5 h-2.5 animate-spin" />
        ) : isPlaying ? (
          <Pause className="w-2.5 h-2.5 fill-current" />
        ) : (
          <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
        )}
      </button>
    </div>
  );
}
