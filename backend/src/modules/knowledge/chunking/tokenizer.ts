import { getEncoding, Tiktoken } from 'js-tiktoken';

let cachedEncoder: Tiktoken | null = null;

function getEncoder(): Tiktoken | null {
  if (cachedEncoder) return cachedEncoder;
  try {
    cachedEncoder = getEncoding('cl100k_base');
    return cachedEncoder;
  } catch {
    return null;
  }
}

/**
 * Counts BPE tokens using js-tiktoken (cl100k_base) with a safe heuristic fallback.
 */
export function countTokens(text: string): number {
  if (!text) return 0;
  // Guard against multi-megabyte inputs causing synchronous CPU stalls
  if (text.length > 200_000) {
    return Math.ceil(text.length / 4);
  }
  const encoder = getEncoder();
  if (!encoder) {
    return Math.ceil(text.length / 4);
  }
  try {
    return encoder.encode(text).length;
  } catch {
    return Math.ceil(text.length / 4);
  }
}
