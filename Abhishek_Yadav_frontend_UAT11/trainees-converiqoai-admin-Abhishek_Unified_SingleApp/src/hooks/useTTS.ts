'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

interface UseTTSReturn {
  speak: (text: string) => void;
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  isSpeaking: boolean;
  stop: () => void;
}

export const useTTS = (): UseTTSReturn => {
  const [enabled, setEnabled] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Initialize speech synthesis
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis;
    }
  }, []);

  // Stop speaking function
  const stop = useCallback(() => {
    if (synthRef.current && synthRef.current.speaking) {
      synthRef.current.cancel();
      setIsSpeaking(false);
    }
  }, []);

  // Speak function
  const speak = useCallback(
    (text: string) => {
      if (!enabled || !text || !synthRef.current) {
        return;
      }

      // Stop any ongoing speech
      stop();

      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utteranceRef.current = utterance;

        // Configure utterance
        utterance.rate = 1.0; // Normal speed
        utterance.pitch = 1.0; // Normal pitch
        utterance.volume = 1.0; // Full volume

        // Event handlers
        utterance.onstart = () => {
          setIsSpeaking(true);
        };

        utterance.onend = () => {
          setIsSpeaking(false);
          utteranceRef.current = null;
        };

        utterance.onerror = (error) => {
          console.error('TTS Error:', error);
          setIsSpeaking(false);
          utteranceRef.current = null;
        };

        // Speak
        synthRef.current.speak(utterance);
      } catch (error) {
        console.error('Failed to speak text:', error);
        setIsSpeaking(false);
      }
    },
    [enabled, stop]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    speak,
    enabled,
    setEnabled,
    isSpeaking,
    stop,
  };
};

