/**
 * Shared handoff alert sound: loops while any unmuted pending session exists.
 * Used by header bell + Live Chat Handoff inbox so both stay in sync.
 */

const HANDOFF_SOUND_URL = "/images/aurora%20(1).mp3";

const mutedSessionIds = new Set<string>();
const mutedListeners = new Set<() => void>();

let audioEl: HTMLAudioElement | null = null;
let playSoundPref = true;
let lastPendingIds: string[] = [];
let isPlaying = false;
let mutedVersion = 0;

function emitMuted() {
  mutedVersion += 1;
  mutedListeners.forEach((l) => l());
}

function getAudio(): HTMLAudioElement {
  if (!audioEl) {
    audioEl = new Audio(HANDOFF_SOUND_URL);
    audioEl.loop = true;
    audioEl.preload = "auto";
  }
  return audioEl;
}

function sessionsThatShouldSound(pendingIds: string[]): string[] {
  if (!playSoundPref) return [];
  return pendingIds.filter((id) => id && !mutedSessionIds.has(id));
}

function updatePlayback() {
  const shouldSound = sessionsThatShouldSound(lastPendingIds).length > 0;
  try {
    const audio = getAudio();
    if (shouldSound) {
      if (!isPlaying) {
        audio.currentTime = 0;
      }
      void audio
        .play()
        .then(() => {
          isPlaying = true;
        })
        .catch(() => {
          isPlaying = false;
          /* Autoplay may be blocked until a user gesture */
        });
    } else if (isPlaying || !audio.paused) {
      audio.pause();
      audio.currentTime = 0;
      isPlaying = false;
    }
  } catch {
    isPlaying = false;
  }
}

/** Keep local mute set tidy when sessions leave the waiting queue. */
function pruneMuted(pendingIds: string[]) {
  const pending = new Set(pendingIds);
  let changed = false;
  mutedSessionIds.forEach((id) => {
    if (!pending.has(id)) {
      mutedSessionIds.delete(id);
      changed = true;
    }
  });
  if (changed) emitMuted();
}

/** Call after every pending-queue poll with current waiting session ids. */
export function syncHandoffPendingForSound(pendingIds: string[]) {
  lastPendingIds = pendingIds.filter(Boolean);
  pruneMuted(lastPendingIds);
  updatePlayback();
}

export function setHandoffPlaySoundPref(enabled: boolean) {
  playSoundPref = enabled;
  updatePlayback();
}

/** Silence alert for one waiting thread (sound continues if others are unmuted). */
export function muteHandoffSound(sessionId: string) {
  if (!sessionId || mutedSessionIds.has(sessionId)) return;
  mutedSessionIds.add(sessionId);
  emitMuted();
  updatePlayback();
}

export function isHandoffSoundMuted(sessionId: string): boolean {
  return mutedSessionIds.has(sessionId);
}

export function subscribeHandoffSoundMuted(listener: () => void) {
  mutedListeners.add(listener);
  return () => {
    mutedListeners.delete(listener);
  };
}

/** Version bump for useSyncExternalStore consumers that need re-render on mute. */
export function getHandoffMutedVersion(): number {
  return mutedVersion;
}

export function getHandoffMutedVersionServer(): number {
  return 0;
}
