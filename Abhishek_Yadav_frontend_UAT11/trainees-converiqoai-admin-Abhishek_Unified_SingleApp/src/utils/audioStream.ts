import apiClient, { resolveApiBaseUrl } from "@/services/api/api-client";

const MOCK_RECORDING_PREFIXES = ["/mock-audio/"];

/**
 * Normalizes a recording URL to the active backend origin and filters out invalid/mock paths.
 */
export function resolveRecordingStreamUrl(
  rawUrl?: string | null,
  explicitBaseUrl?: string
): string | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  if (MOCK_RECORDING_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) {
    return null;
  }

  const base = (explicitBaseUrl || resolveApiBaseUrl() || "http://localhost:8000").replace(/\/+$/, "");

  if (trimmed.startsWith("/api/")) {
    return `${base}${trimmed}`;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      // Rewrite hardcoded backend stream URLs so localhost UI streams from localhost backend
      if (parsed.pathname.startsWith("/api/v1/voice/recordings/stream")) {
        return `${base}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      return null;
    }
    return trimmed;
  }

  if (trimmed.startsWith("/")) {
    return `${base}${trimmed}`;
  }

  return trimmed;
}

export function isProtectedVoiceAudioUrl(url?: string | null): boolean {
  return Boolean(url && url.includes("/api/v1/voice/"));
}

/**
 * Infers a clean audio filename extension from MIME type or query key.
 */
export function inferRecordingExtension(
  resolvedUrl: string,
  mimeType?: string
): "wav" | "mp3" | "mp4" | "ogg" | "webm" {
  const mime = String(mimeType || "").toLowerCase();
  if (mime.includes("wav")) return "wav";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("mp4") || mime.includes("m4a")) return "mp4";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("webm")) return "webm";

  const lowerUrl = resolvedUrl.toLowerCase();
  if (lowerUrl.includes(".wav")) return "wav";
  if (lowerUrl.includes(".mp3")) return "mp3";
  if (lowerUrl.includes(".m4a") || lowerUrl.includes(".mp4")) return "mp4";
  if (lowerUrl.includes(".ogg")) return "ogg";
  return "webm";
}

export async function fetchAuthenticatedAudioBlob(resolvedUrl: string): Promise<{
  objectUrl: string;
  contentType: string;
}> {
  const res = await apiClient.get(resolvedUrl, { responseType: "blob" });
  const blob: Blob = res.data;
  if (!blob || blob.size === 0) {
    throw new Error("Empty recording audio response");
  }
  const objectUrl = URL.createObjectURL(blob);
  const contentType = String(blob.type || res.headers?.["content-type"] || "");
  return { objectUrl, contentType };
}

export async function downloadRecordingAudio(
  rawUrl: string,
  filenameBase: string
): Promise<boolean> {
  const resolvedUrl = resolveRecordingStreamUrl(rawUrl);
  if (!resolvedUrl) return false;

  const dlUrl = `${resolvedUrl}${resolvedUrl.includes("?") ? "&" : "?"}download=1`;
  if (isProtectedVoiceAudioUrl(resolvedUrl)) {
    const res = await apiClient.get(dlUrl, { responseType: "blob" });
    const blob: Blob = res.data;
    if (!blob || blob.size === 0) return false;
    const ext = inferRecordingExtension(resolvedUrl, blob.type);
    const objectUrl = URL.createObjectURL(blob);
    try {
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${filenameBase}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
    return true;
  }

  const ext = inferRecordingExtension(resolvedUrl);
  const link = document.createElement("a");
  link.href = dlUrl;
  link.download = `${filenameBase}.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
