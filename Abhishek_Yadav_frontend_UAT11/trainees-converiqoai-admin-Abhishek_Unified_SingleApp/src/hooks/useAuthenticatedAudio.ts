"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  downloadRecordingAudio,
  fetchAuthenticatedAudioBlob,
  isProtectedVoiceAudioUrl,
  resolveRecordingStreamUrl,
} from "@/utils/audioStream";

export type AudioPlaybackStatus = "unavailable" | "idle" | "loading" | "ready" | "error";

export interface UseAuthenticatedAudioOptions {
  recordingUrl?: string | null;
  fallbackDurationSeconds?: number;
  preloadBlob?: boolean;
  resetKey?: string | number | boolean;
}

export function useAuthenticatedAudio({
  recordingUrl,
  fallbackDurationSeconds = 0,
  preloadBlob = false,
  resetKey,
}: UseAuthenticatedAudioOptions) {
  const resolvedUrl = useMemo(() => resolveRecordingStreamUrl(recordingUrl), [recordingUrl]);
  const isProtected = useMemo(() => isProtectedVoiceAudioUrl(resolvedUrl), [resolvedUrl]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<AudioPlaybackStatus>(
    resolvedUrl ? "idle" : "unavailable"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [detectedDuration, setDetectedDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [isMuted, setIsMuted] = useState(false);

  const revokeBlob = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setBlobUrl(null);
  }, []);

  const stopAndReset = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  // Reset state whenever source URL or modal visibility changes
  useEffect(() => {
    stopAndReset();
    revokeBlob();
    setDetectedDuration(0);
    setErrorMessage(null);
    setStatus(resolvedUrl ? "idle" : "unavailable");

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      revokeBlob();
    };
  }, [resolvedUrl, resetKey, stopAndReset, revokeBlob]);

  const loadPlaybackUrl = useCallback(async (): Promise<string | null> => {
    if (!resolvedUrl) {
      setStatus("unavailable");
      return null;
    }
    if (!isProtected) {
      setStatus("ready");
      return resolvedUrl;
    }
    if (objectUrlRef.current) {
      setStatus("ready");
      return objectUrlRef.current;
    }

    setStatus("loading");
    setErrorMessage(null);
    try {
      const { objectUrl } = await fetchAuthenticatedAudioBlob(resolvedUrl);
      objectUrlRef.current = objectUrl;
      setBlobUrl(objectUrl);
      setStatus("ready");
      return objectUrl;
    } catch (err: any) {
      setStatus("error");
      setIsPlaying(false);
      setErrorMessage(err?.response?.data?.message || err?.message || "Recording unavailable");
      return null;
    }
  }, [resolvedUrl, isProtected]);

  // Eager load for single-session modals/detail views
  useEffect(() => {
    if (!preloadBlob || !resolvedUrl) return;
    let active = true;
    loadPlaybackUrl().then((src) => {
      if (!active || !src) return;
      attachAudioElement(src);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preloadBlob, resolvedUrl]);

  const attachAudioElement = useCallback(
    (src: string): HTMLAudioElement => {
      if (audioRef.current && audioRef.current.src === src) {
        return audioRef.current;
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(src);
      audio.preload = "metadata";
      audio.playbackRate = playbackRate;
      audio.muted = isMuted;
      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDetectedDuration(audio.duration);
        }
      };
      audio.ontimeupdate = () => {
        setCurrentTime(audio.currentTime);
      };
      audio.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
      };
      audio.onerror = () => {
        setStatus("error");
        setIsPlaying(false);
        setErrorMessage("Audio playback failed");
      };
      audioRef.current = audio;
      return audio;
    },
    [playbackRate, isMuted]
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const togglePlay = useCallback(async () => {
    if (!resolvedUrl) {
      setStatus("unavailable");
      return;
    }
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }

    const src = await loadPlaybackUrl();
    if (!src) return;

    const audio = attachAudioElement(src);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch (err: any) {
      setIsPlaying(false);
      setStatus("error");
      setErrorMessage(err?.message || "Browser blocked audio playback");
    }
  }, [resolvedUrl, isPlaying, loadPlaybackUrl, attachAudioElement]);

  const seek = useCallback(
    async (seconds: number) => {
      const clamped = Math.max(0, seconds);
      setCurrentTime(clamped);
      if (audioRef.current) {
        audioRef.current.currentTime = clamped;
        return;
      }
      if (resolvedUrl) {
        const src = await loadPlaybackUrl();
        if (src) {
          const audio = attachAudioElement(src);
          audio.currentTime = clamped;
        }
      }
    },
    [resolvedUrl, loadPlaybackUrl, attachAudioElement]
  );

  const cycleRate = useCallback(() => {
    setPlaybackRate((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const download = useCallback(
    async (filenameBase: string) => {
      if (!recordingUrl) return false;
      try {
        return await downloadRecordingAudio(recordingUrl, filenameBase);
      } catch {
        setStatus("error");
        setErrorMessage("Download failed");
        return false;
      }
    },
    [recordingUrl]
  );

  const duration =
    detectedDuration > 0
      ? detectedDuration
      : fallbackDurationSeconds > 0
      ? fallbackDurationSeconds
      : 0;

  return {
    resolvedUrl,
    playbackSrc: isProtected ? blobUrl : resolvedUrl,
    hasAudio: Boolean(resolvedUrl) && status !== "unavailable" && status !== "error",
    status,
    errorMessage,
    isPlaying,
    currentTime,
    duration,
    playbackRate,
    setPlaybackRate,
    cycleRate,
    isMuted,
    setIsMuted,
    toggleMute,
    togglePlay,
    seek,
    stopAndReset,
    download,
  };
}
