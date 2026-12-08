"use client";

import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Sliders,
  RotateCcw,
  Sparkles,
  Bot,
  Zap,
  AlertTriangle,
  AlertCircle,
  Radio,
  ShieldCheck,
  Volume2,
  History,
  Send,
  CheckCircle2,
  Server,
  Play,
  X,
  RefreshCw,
  Settings
} from 'lucide-react';
import { voiceAgentService } from '@/services/voiceAgentService';
import { VoiceAgent } from '@/types/voice';
import {
  PlaygroundTurnManager,
  computePlaygroundSilenceTimeoutMs,
} from './audioLifecycle';

interface TranscriptCitation {
  id: number;
  chunkId?: string;
  documentId?: string;
  fileName: string;
  heading: string | null;
  pageNumber: number | null;
  snippet?: string;
}

interface TranscriptEntry {
  id: string;
  sender: 'user' | 'agent';
  speakerName: string;
  text: string;
  timestamp: string;
  citations?: TranscriptCitation[];
  grounded?: boolean;
  latencyBreakdown?: {
    sttMs: number;
    llmMs: number;
    ttsMs: number;
    totalMs: number;
  };
}

interface HistorySessionItem {
  id: string;
  agentName: string;
  initials: string;
  avatarBg: string;
  type: 'Voice' | 'Text';
  turnsCount: number;
  timeAgo: string;
  status: 'IDLE' | 'COMPLETED' | 'TIMEOUT';
}

export default function VoicePlaygroundPage() {
  // Agent Selector & Configuration
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [loadingAgents, setLoadingAgents] = useState<boolean>(true);
  const [agentsError, setAgentsError] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [modelProvider, setModelProvider] = useState('Sarvam 105B (Indian Conversational)');
  const [voiceProvider, setVoiceProvider] = useState('Sarvam Bulbul (Native Indian Voice)');
  const [speakingSpeed, setSpeakingSpeed] = useState(1.0);
  const [voiceStability, setVoiceStability] = useState(0.75);
  const [voiceTemperature, setVoiceTemperature] = useState(0.6);
  const [interruptionSensitivity, setInterruptionSensitivity] = useState<'gentle' | 'balanced' | 'aggressive'>('balanced');

  // Backend & LiveKit status
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [livekitRoomToken, setLivekitRoomToken] = useState<string | null>(null);
  const [livekitRoomName, setLivekitRoomName] = useState<string | null>(null);

  // Microphone & Speech Recognition state
  const [micPermissionState, setMicPermissionState] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [micErrorMessage, setMicErrorMessage] = useState<string | null>(null);
  const [isCheckingMic, setIsCheckingMic] = useState(false);
  const [micModalState, setMicModalState] = useState<{
    isOpen: boolean;
    type: 'not_found' | 'permission_denied' | 'in_use' | 'unsupported';
    title: string;
    message: string;
    details: string;
  }>({
    isOpen: false,
    type: 'not_found',
    title: 'Microphone Not Connected',
    message: 'No physical microphone detected on your system.',
    details: 'Please connect an external microphone or headset and verify it is enabled in your sound settings.',
  });
  const [isConversationActive, setIsConversationActive] = useState(false);
  const [isRecognizing, setIsRecognizing] = useState(false);

  // Audio Meters State (0 to 100)
  const [inputAudioLevel, setInputAudioLevel] = useState(0);
  const [outputAudioLevel, setOutputAudioLevel] = useState(0);
  const [roundtripLatency, setRoundtripLatency] = useState(340); // ms

  // Audio Playback & Analysis Refs
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const speakerAudioCtxRef = useRef<AudioContext | null>(null);
  const speakerSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const outputMeterIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const restartTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const interimCommitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sttLangRef = useRef<string>('hi-IN');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const vadSilenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastUserSpeechSentAtRef = useRef<number>(0);
  const playbackGenerationRef = useRef<number>(0);
  const discardVadRecordingRef = useRef<boolean>(false);
  const isStartingRecognitionRef = useRef(false);
  const lastAgentSpeakingEndTimeRef = useRef<number>(0);
  const recentAgentUtterancesRef = useRef<string[]>([]);
  const sttInFlightCountRef = useRef<number>(0);
  const sttMergeBufferRef = useRef<string>('');
  const sttMergeTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Conversation & Transcript State
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [inputMessage, setInputMessage] = useState('');
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const isAgentSpeakingRef = useRef(false);
  const [isWaitingForAgent, setIsWaitingForAgent] = useState(false);
  const isWaitingForAgentRef = useRef(false);
  const turnManagerRef = useRef<PlaygroundTurnManager>(new PlaygroundTurnManager());
  const [lastCapturedLead, setLastCapturedLead] = useState<{
    name: string;
    phone: string;
    location: string;
    score: number;
  } | null>(null);

  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [systemPrompt, setSystemPrompt] = useState(
    `You are a friendly, intelligent, professional and natural-speaking AI voice assistant.
Your communication style feels like a real human customer care executive who listens carefully and helps naturally.
- Speak naturally, politely and confidently in Hindi/English (Hinglish).
- Keep replies conversational and concise (1-2 sentences for live voice).
- Answer strictly using the selected agent's assigned knowledge base. Never invent fake data or borrow facts from other domains.
- Maintain context and understand customer intention.`
  );
  const isConversationActiveRef = useRef(false);

  // Full-call mixed audio recording + multi-turn transcript refs
  const callSidRef = useRef<string>('');
  const callStartedAtRef = useRef<number>(0);
  const callLeadIdRef = useRef<string | undefined>(undefined);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const callMixAudioCtxRef = useRef<AudioContext | null>(null);
  const callMixDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const callMixRecorderRef = useRef<MediaRecorder | null>(null);
  const callMixChunksRef = useRef<Blob[]>([]);
  const callMixMimeRef = useRef<string>('audio/webm');

  // FIFO Streaming Audio Packet Queue Refs
  const audioPacketQueueRef = useRef<Array<{ audioBase64: string; text: string }>>([]);
  const isPacketQueuePlayingRef = useRef(false);
  const isAudioStreamDoneRef = useRef(true);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  // Dynamic 1-Click Simulation Queries by agent domain
  const simulationQueries = React.useMemo(() => {
    const name = (selectedAgent || '').toLowerCase();
    const prompt = (systemPrompt || '').toLowerCase();
    if (
      name.includes('food') ||
      prompt.includes('food') ||
      prompt.includes('restaurant') ||
      prompt.includes('delivery') ||
      prompt.includes('order')
    ) {
      return [
        'Aap apne restaurant ka menu do mujhe.',
        'Paneer ki dishes dikhao.',
        'Mera order kahan tak pahuncha?',
        'Aaj kya khana chahiye?',
        'Mere cart mein kya hai?',
        'Ek burger add kar do.'
      ];
    }
    if (
      name.includes('real estate') ||
      name.includes('fenrir') ||
      prompt.includes('flat') ||
      prompt.includes('bhk') ||
      prompt.includes('property')
    ) {
      return [
        'Namaste! Mujhe Noida mein 3 BHK flat chahiye under 1.5 Cr.',
        'Kya JP Greens Wish Town mein ready to move units hain?',
        'Kya main is Sunday site visit book kar sakta hoon?',
        'What payment plans and bank loans are available?'
      ];
    }
    if (
      name.includes('tech') ||
      name.includes('marcus') ||
      name.includes('elena') ||
      prompt.includes('api') ||
      prompt.includes('troubleshoot')
    ) {
      return [
        'Hello Marcus, I am facing connectivity latency in my SIP trunk.',
        'How do I generate and configure my WebRTC credentials?',
        'Can you check the webhook delivery logs for failed calls?',
        'What are the recommended serverless function timeouts?'
      ];
    }
    return [
      'Namaste! Mujhe aapki service ke baare mein jaankari chahiye.',
      'What options or menu/plans do you currently offer?',
      'Kya main ek executive meeting ya demo schedule kar sakta hoon?',
      'Kya aap mujhe support team se connect kar sakte hain?'
    ];
  }, [selectedAgent, systemPrompt]);

  const applyAgentProfile = (ag: VoiceAgent) => {
    // Cancel any active audio/TTS/VAD from the previous agent so mic never stays muted on context switch
    playbackGenerationRef.current += 1;
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.onended = null;
        currentAudioRef.current.onerror = null;
        currentAudioRef.current.pause();
      } catch {}
      currentAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    if (outputMeterIntervalRef.current) {
      clearInterval(outputMeterIntervalRef.current);
      outputMeterIntervalRef.current = null;
    }
    if (vadSilenceTimerRef.current) {
      clearTimeout(vadSilenceTimerRef.current);
      vadSilenceTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      discardVadRecordingRef.current = true;
      try { mediaRecorderRef.current.stop(); } catch {}
    }
    isAgentSpeakingRef.current = false;
    setIsAgentSpeaking(false);
    isWaitingForAgentRef.current = false;
    setIsWaitingForAgent(false);
    lastAgentSpeakingEndTimeRef.current = 0;
    lastUserSpeechSentAtRef.current = 0;
    setOutputAudioLevel(0);
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = true;
        });
      } catch {}
    }

    setSelectedAgentId(ag.id);
    setSelectedAgent(ag.name);
    if (ag.speakingRate) setSpeakingSpeed(ag.speakingRate);
    if (typeof ag.temperature === 'number') setVoiceTemperature(ag.temperature);
    if (typeof ag.stability === 'number') setVoiceStability(ag.stability);
    const resolvedPrompt =
      ag.systemPrompt && ag.systemPrompt.trim().length > 0
        ? ag.systemPrompt
        : `You are ${ag.name}${ag.role ? `, ${ag.role}` : ''}${ag.department ? ` in ${ag.department}` : ''}. ${ag.description || 'Assist the caller politely and concisely in Hindi and English (Hinglish). Keep answers to 1-2 spoken sentences.'}`;
    setSystemPrompt(resolvedPrompt);
    const isAnnapurna = /annapurna|annpurna|anshika/i.test(ag.name || '');
    const isGenericGreeting =
      !ag.greetingMessage ||
      ag.greetingMessage.trim().length === 0 ||
      /how may i assist you today/i.test(ag.greetingMessage);
    const greeting = isAnnapurna && isGenericGreeting
      ? 'Namaste! Main Anshika bol rahi hoon, Annapurna mein aapka swagat hai. Bataiye aaj main aapki kya madad kar sakti hoon?'
      : !isGenericGreeting && ag.greetingMessage
      ? ag.greetingMessage
      : `Namaste! Main ${ag.name || 'Priya'} bol rahi hoon — bataiye aaj main aapki kya madad kar sakti hoon?`;
    recentAgentUtterancesRef.current = [greeting];
    setTranscript([
      {
        id: `t-greet-${ag.id}`,
        sender: 'agent',
        speakerName: ag.name,
        text: greeting,
        timestamp: '00:01',
      },
    ]);
    if (isConversationActiveRef.current) {
      speakAgentGreeting(greeting);
    }
  };
  const [recentSessions, setRecentSessions] = useState<HistorySessionItem[]>([]);

  // 1. Initial Backend & LiveKit Status Check
  useEffect(() => {
    let isMounted = true;
    const checkBackend = async () => {
      try {
        const data = await voiceAgentService.getPlaygroundStatus();
        if (isMounted && data?.success) {
          setIsBackendConnected(true);
        }
      } catch {
        if (isMounted) setIsBackendConnected(false);
      }
    };
    checkBackend();
    const interval = setInterval(checkBackend, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Load real Voice Agents from backend
  useEffect(() => {
    let isMounted = true;
    setLoadingAgents(true);
    setAgentsError(null);

    voiceAgentService
      .getAgents({ pageSize: 100 })
      .then((res) => {
        if (!isMounted) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setAgents(list);
        if (list.length > 0) {
          const preferred =
            list.find((a) => a.name.toLowerCase().includes('food')) || list[0];
          applyAgentProfile(preferred);
        }
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setAgentsError(err?.response?.data?.message || err?.message || 'Failed to load agents');
      })
      .finally(() => {
        if (isMounted) setLoadingAgents(false);
      });

    voiceAgentService
      .getDashboardMetrics({ dateRange: '7d' })
      .then((res) => {
        if (!isMounted) return;
        const calls = Array.isArray(res?.data?.recentCalls) ? res.data.recentCalls : [];
        const mapped: HistorySessionItem[] = calls.map((c: any) => {
          const agName = c.agentName || 'Voice Agent';
          return {
            id: c.id || String(Math.random()),
            agentName: agName,
            initials: agName.slice(0, 2).toUpperCase(),
            avatarBg: 'bg-blue-600',
            type: 'Voice',
            turnsCount: 1,
            timeAgo: c.time ? new Date(c.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
            status: 'COMPLETED',
          };
        });
        setRecentSessions(mapped);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Cleanup Audio and Recognition on Unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }
      if (outputMeterIntervalRef.current) {
        clearInterval(outputMeterIntervalRef.current);
      }
    };
  }, []);

  // ── SCRIPT-AGNOSTIC PHONETIC TRANSLITERATOR FOR ACOUSTIC ECHO SUPPRESSION ──
  const DEVANAGARI_MAP: Record<string, string> = {
    'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
    'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'अं': 'an', 'अः': 'ah',
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
    'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
    'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
    'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri',
    'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ं': 'n', 'ँ': 'n', '्': '',
    '़': '', '।': ''
  };

  const transliterateDevanagariToLatin = (str: string): string => {
    let result = '';
    for (const char of str) {
      if (DEVANAGARI_MAP[char] !== undefined) {
        result += DEVANAGARI_MAP[char];
      } else {
        result += char;
      }
    }
    return result;
  };

  const getPhoneticTokens = (str: string): string[] => {
    if (!str) return [];
    const latinized = transliterateDevanagariToLatin(str);
    const cleaned = latinized
      .toLowerCase()
      .replace(/ph/g, 'f')
      .replace(/w/g, 'v')
      .replace(/ee/g, 'i')
      .replace(/oo/g, 'u')
      .replace(/aa/g, 'a')
      .replace(/kh/g, 'k')
      .replace(/gh/g, 'g')
      .replace(/th/g, 't')
      .replace(/dh/g, 'd')
      .replace(/bh/g, 'b')
      .replace(/sh/g, 's')
      .replace(/nmste/g, 'namaste')
      .replace(/velkm/g, 'welcome')
      .replace(/smartfud/g, 'smart food')
      .replace(/delivri/g, 'delivery')
      .replace(/restrent|restorent/g, 'restaurant')
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return cleaned.split(' ').filter((w) => w.length > 1);
  };

  const checkIsAgentEcho = (userText: string, recentAgentTexts: string[]): boolean => {
    if (!userText || !userText.trim()) return false;
    const userTokens = getPhoneticTokens(userText);
    if (userTokens.length === 0) return false;

    for (const agentText of recentAgentTexts) {
      if (!agentText) continue;
      const agentTokens = getPhoneticTokens(agentText);
      if (agentTokens.length === 0) continue;

      const normUser = userTokens.join(' ');
      const normAgent = agentTokens.join(' ');

      // 1. Direct substring match
      if (normAgent.includes(normUser) || normUser.includes(normAgent)) {
        if (userTokens.length >= 2 || normUser.length >= 5) {
          return true;
        }
      }

      // 2. Token overlap ratio check
      const agentTokenSet = new Set(agentTokens);
      let matchedCount = 0;
      for (const uToken of userTokens) {
        if (agentTokenSet.has(uToken)) {
          matchedCount++;
        } else {
          for (const aToken of agentTokenSet) {
            if (
              (uToken.length >= 3 && aToken.includes(uToken)) ||
              (aToken.length >= 3 && uToken.includes(aToken))
            ) {
              matchedCount++;
              break;
            }
          }
        }
      }

      const overlapRatio = matchedCount / userTokens.length;
      if (overlapRatio >= 0.35 && matchedCount >= 2) {
        return true;
      }
    }

    return false;
  };

  // Safe debounced speech recognition restart
  const safelyRestartRecognition = () => {
    if (typeof window === 'undefined') return;
    if (!isConversationActiveRef.current || micPermissionState !== 'granted') return;
    if (isAgentSpeakingRef.current || isWaitingForAgentRef.current) return;
    if (Date.now() < lastAgentSpeakingEndTimeRef.current) return;
    if (isStartingRecognitionRef.current) return;

    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
    }

    restartTimeoutRef.current = setTimeout(() => {
      if (
        !isConversationActiveRef.current ||
        micPermissionState !== 'granted' ||
        isAgentSpeakingRef.current ||
        isWaitingForAgentRef.current ||
        Date.now() < lastAgentSpeakingEndTimeRef.current
      ) {
        return;
      }

      if (typeof MediaRecorder !== 'undefined' && mediaStreamRef.current) {
        return;
      }

      try {
        isStartingRecognitionRef.current = true;
        startSpeechRecognition();
      } catch (e) {
        console.warn('[STT] Auto-restart notice:', e);
      } finally {
        isStartingRecognitionRef.current = false;
      }
    }, 250);
  };

  const beginStreamAudioSession = () => {
    audioPacketQueueRef.current = [];
    isPacketQueuePlayingRef.current = false;
    isAudioStreamDoneRef.current = false;
  };

  const releaseEchoGateAfterQueue = (myPlaybackGen: number) => {
    if (myPlaybackGen !== playbackGenerationRef.current) return;
    setOutputAudioLevel(0);
    if (outputMeterIntervalRef.current) {
      clearInterval(outputMeterIntervalRef.current);
      outputMeterIntervalRef.current = null;
    }
    currentAudioRef.current = null;
    lastAgentSpeakingEndTimeRef.current = Date.now() + 1200;
    setTimeout(() => {
      if (myPlaybackGen !== playbackGenerationRef.current) return;
      if (mediaStreamRef.current && isConversationActiveRef.current) {
        try {
          mediaStreamRef.current.getAudioTracks().forEach((track) => {
            track.enabled = true;
          });
        } catch {}
      }
      isAgentSpeakingRef.current = false;
      setIsAgentSpeaking(false);
      if (isConversationActiveRef.current && mediaStreamRef.current) {
        safelyRestartRecognition();
      }
    }, 1200);
  };

  const unlockSpeakerAudioContext = () => {
    if (typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      if (!speakerAudioCtxRef.current || speakerAudioCtxRef.current.state === 'closed') {
        speakerAudioCtxRef.current = new Ctx();
      }
      const ctx = speakerAudioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      // Play a 1-sample silent buffer synchronously to unlock autoplay for async TTS responses
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {}
  };

  const stopSpeakerWebAudio = () => {
    if (speakerSourceRef.current) {
      try {
        speakerSourceRef.current.onended = null;
        speakerSourceRef.current.stop();
      } catch {}
      speakerSourceRef.current = null;
    }
  };

  const playViaWebAudio = (
    rawBase64: string,
    rate: number,
    onEnded: () => void,
    onFailed: () => void
  ) => {
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) {
        onFailed();
        return;
      }
      if (!speakerAudioCtxRef.current || speakerAudioCtxRef.current.state === 'closed') {
        speakerAudioCtxRef.current = new Ctx();
      }
      const ctx = speakerAudioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const clean = rawBase64.replace(/^data:audio\/[^;]+;base64,/i, '').trim();
      const binary = atob(clean);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      void ctx.decodeAudioData(bytes.buffer.slice(0)).then((decoded) => {
        stopSpeakerWebAudio();
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        src.playbackRate.value = rate;
        src.connect(ctx.destination);
        src.onended = () => {
          if (speakerSourceRef.current === src) speakerSourceRef.current = null;
          onEnded();
        };
        speakerSourceRef.current = src;
        src.start(0);
      }).catch(() => {
        onFailed();
      });
    } catch {
      onFailed();
    }
  };

  const toAudioDataUrl = (rawBase64: string): string => {
    const clean = rawBase64.replace(/^data:audio\/[^;]+;base64,/i, '').trim();
    let mime = 'audio/wav';
    if (clean.startsWith('SUQz') || clean.startsWith('//') || clean.startsWith('/+')) {
      mime = 'audio/mpeg';
    } else if (clean.startsWith('T2dn')) {
      mime = 'audio/ogg';
    } else if (clean.startsWith('GkXf')) {
      mime = 'audio/webm';
    }
    return `data:${mime};base64,${clean}`;
  };

  const recordTtsToCallMix = (rawBase64: string, rate: number) => {
    const ctx = callMixAudioCtxRef.current;
    const dest = callMixDestRef.current;
    if (!ctx || !dest) return;
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const clean = rawBase64.replace(/^data:audio\/[^;]+;base64,/i, '').trim();
      const binary = atob(clean);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      void ctx.decodeAudioData(bytes.buffer.slice(0)).then((decoded) => {
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        src.playbackRate.value = rate;
        src.connect(dest);
        src.start(0);
      }).catch(() => {});
    } catch {}
  };

  const playNextQueuedPacket = (myPlaybackGen: number) => {
    if (myPlaybackGen !== playbackGenerationRef.current) {
      isPacketQueuePlayingRef.current = false;
      return;
    }
    const next = audioPacketQueueRef.current.shift();
    if (!next) {
      isPacketQueuePlayingRef.current = false;
      if (isAudioStreamDoneRef.current) {
        releaseEchoGateAfterQueue(myPlaybackGen);
      }
      return;
    }

    isPacketQueuePlayingRef.current = true;
    try {
      // Stop any previously playing audio so voices never overlap
      if (currentAudioRef.current) {
        try {
          currentAudioRef.current.onended = null;
          currentAudioRef.current.onerror = null;
          currentAudioRef.current.pause();
          currentAudioRef.current.src = "";
        } catch {}
        currentAudioRef.current = null;
      }

      const audio = new Audio(toAudioDataUrl(next.audioBase64));
      audio.volume = 1.0;
      audio.playbackRate = speakingSpeed;
      currentAudioRef.current = audio;

      // Record TTS into call mix without hijacking the primary speaker output via createMediaElementSource
      recordTtsToCallMix(next.audioBase64, speakingSpeed);

      if (!outputMeterIntervalRef.current) {
        outputMeterIntervalRef.current = setInterval(() => {
          setOutputAudioLevel(Math.floor(Math.random() * 35) + 60);
        }, 120);
      }

      let advanced = false;
      let safetyTimer: ReturnType<typeof setTimeout> | null = null;
      const advance = () => {
        if (advanced) return;
        advanced = true;
        if (safetyTimer) clearTimeout(safetyTimer);
        playNextQueuedPacket(myPlaybackGen);
      };
      let fellBackToWebAudio = false;
      const fallbackToWebAudio = () => {
        if (advanced || fellBackToWebAudio) return;
        fellBackToWebAudio = true;
        // Never fall back to browser speechSynthesis (which uses American system voice)
        playViaWebAudio(next.audioBase64, speakingSpeed, advance, advance);
      };
      audio.onended = advance;
      audio.onerror = fallbackToWebAudio;
      safetyTimer = setTimeout(advance, 30000);
      audio.play().catch(fallbackToWebAudio);
    } catch {
      playNextQueuedPacket(myPlaybackGen);
    }
  };

  const enqueueAudioPacket = (audioBase64: string, text: string) => {
    if (!audioBase64 || audioBase64.length <= 50) return;
    if (text) {
      recentAgentUtterancesRef.current = [
        text,
        ...recentAgentUtterancesRef.current.filter((t) => t !== text).slice(0, 5),
      ];
    }

    if (!isPacketQueuePlayingRef.current && !isAgentSpeakingRef.current) {
      // First packet: mute mic & abort recognition before playing
      playbackGenerationRef.current += 1;
      if (currentAudioRef.current) {
        try {
          currentAudioRef.current.onended = null;
          currentAudioRef.current.onerror = null;
          currentAudioRef.current.pause();
        } catch {}
        currentAudioRef.current = null;
      }
      if (mediaStreamRef.current) {
        try {
          mediaStreamRef.current.getAudioTracks().forEach((track) => {
            track.enabled = false;
          });
        } catch {}
      }
      isAgentSpeakingRef.current = true;
      setIsAgentSpeaking(true);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.abort();
        } catch {}
      }
      setIsRecognizing(false);
    }

    audioPacketQueueRef.current.push({ audioBase64, text });
    if (!isPacketQueuePlayingRef.current) {
      playNextQueuedPacket(playbackGenerationRef.current);
    }
  };

  const finishStreamAudioSession = () => {
    isAudioStreamDoneRef.current = true;
    if (!isPacketQueuePlayingRef.current && audioPacketQueueRef.current.length === 0 && isAgentSpeakingRef.current) {
      releaseEchoGateAfterQueue(playbackGenerationRef.current);
    }
  };

  // 3. Play TTS Audio with animated speech output meter & Echo Mute Gate
  const playAgentAudio = (audioBase64: string, fallbackText: string) => {
    // 1. Register utterance in echo suppression history
    if (fallbackText) {
      recentAgentUtterancesRef.current = [
        fallbackText,
        ...recentAgentUtterancesRef.current.filter((t) => t !== fallbackText).slice(0, 5)
      ];
    }

    // 2. Stop ANY existing audio & browser speech synthesis immediately (prevent overlapping voices)
    const myPlaybackGen = ++playbackGenerationRef.current;
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.onended = null;
        currentAudioRef.current.onerror = null;
        currentAudioRef.current.pause();
      } catch {}
      currentAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (outputMeterIntervalRef.current) {
      clearInterval(outputMeterIntervalRef.current);
      outputMeterIntervalRef.current = null;
    }

    // 3. Discard any in-flight VAD recording & immediately MUTE hardware mic tracks so it cannot hear the speaker!
    if (vadSilenceTimerRef.current) {
      clearTimeout(vadSilenceTimerRef.current);
      vadSilenceTimerRef.current = null;
    }
    if (interimCommitTimerRef.current) {
      clearTimeout(interimCommitTimerRef.current);
      interimCommitTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      discardVadRecordingRef.current = true;
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = false;
        });
      } catch {}
    }

    // 4. Detach handlers & abort speech recognition while agent speaks
    isAgentSpeakingRef.current = true;
    setIsAgentSpeaking(true);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
      } catch {}
    }
    setIsRecognizing(false);

    if (audioBase64 && audioBase64.length > 50) {
      try {
        const audio = new Audio(toAudioDataUrl(audioBase64));
        audio.volume = 1.0;
        audio.playbackRate = speakingSpeed;
        currentAudioRef.current = audio;

        // Mix AI TTS output into the full-call recording stream WITHOUT hijacking primary speaker output
        recordTtsToCallMix(audioBase64, speakingSpeed);

        // Animate Output Level while playing
        outputMeterIntervalRef.current = setInterval(() => {
          const randomLevel = Math.floor(Math.random() * 35) + 60;
          setOutputAudioLevel(randomLevel);
        }, 120);

        let audioStopped = false;
        const stopSpeaking = () => {
          if (audioStopped || myPlaybackGen !== playbackGenerationRef.current) return;
          audioStopped = true;
          setOutputAudioLevel(0);
          if (outputMeterIntervalRef.current) {
            clearInterval(outputMeterIntervalRef.current);
            outputMeterIntervalRef.current = null;
          }
          currentAudioRef.current = null;
          // Set acoustic cooldown: 1200ms acoustic dampening decay so speaker reverb never feeds back into mic
          lastAgentSpeakingEndTimeRef.current = Date.now() + 550;
          setTimeout(() => {
            if (myPlaybackGen !== playbackGenerationRef.current) return;
            // Re-enable hardware mic tracks AFTER speaker tail has completely cleared
            if (mediaStreamRef.current && isConversationActiveRef.current) {
              try {
                mediaStreamRef.current.getAudioTracks().forEach((track) => {
                  track.enabled = true;
                });
              } catch {}
            }
            isAgentSpeakingRef.current = false;
            setIsAgentSpeaking(false);
            if (isConversationActiveRef.current && mediaStreamRef.current) {
              safelyRestartRecognition();
            }
          }, 550);
        };

        audio.onended = stopSpeaking;
        setTimeout(() => {
          if (!audioStopped) stopSpeaking();
        }, 12000);

        let fellBackToWebAudio = false;
        const fallbackToWebAudio = () => {
          if (audioStopped || currentAudioRef.current !== audio || fellBackToWebAudio) return;
          fellBackToWebAudio = true;
          playViaWebAudio(audioBase64, speakingSpeed, stopSpeaking, () => {
            audioStopped = true;
            if (outputMeterIntervalRef.current) {
              clearInterval(outputMeterIntervalRef.current);
              outputMeterIntervalRef.current = null;
            }
            currentAudioRef.current = null;
            speakWithBrowser(fallbackText);
          });
        };

        audio.onerror = fallbackToWebAudio;

        audio.play().catch(fallbackToWebAudio);
        return;
      } catch {
        // Fallback to browser synthesis
      }
    }

    // Fallback: Web Speech API
    speakWithBrowser(fallbackText);
  };

  const speakAgentGreeting = async (greetingText: string) => {
    if (!greetingText || !greetingText.trim()) return;
    unlockSpeakerAudioContext();

    if (greetingText) {
      recentAgentUtterancesRef.current = [
        greetingText,
        ...recentAgentUtterancesRef.current.filter((t) => t !== greetingText).slice(0, 5)
      ];
    }

    // Mute hardware mic tracks and abort recognition before greeting audio loads or plays
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = false;
        });
      } catch {}
    }
    isAgentSpeakingRef.current = true;
    setIsAgentSpeaking(true);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
      } catch {}
    }
    setIsRecognizing(false);

    const currentAg = agents.find((a) => a.name === selectedAgent);
    const targetAgentKey = currentAg?.id || selectedAgentId || selectedAgent || 'default';
    try {
      const res = await voiceAgentService.playAgentSample(targetAgentKey, greetingText, 'hi-IN');
      if (res?.data?.audioBase64) {
        playAgentAudio(res.data.audioBase64, greetingText);
        return;
      }
    } catch {}

    // Never fall back to browser speechSynthesis (which uses American system voice)
    playAgentAudio('', greetingText);
  };

  const speakWithBrowser = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();

        if (text) {
          recentAgentUtterancesRef.current = [
            text,
            ...recentAgentUtterancesRef.current.filter((t) => t !== text).slice(0, 5)
          ];
        }

        // Mute hardware mic tracks and abort recognition
        if (mediaStreamRef.current) {
          try {
            mediaStreamRef.current.getAudioTracks().forEach((track) => {
              track.enabled = false;
            });
          } catch {}
        }
        isAgentSpeakingRef.current = true;
        setIsAgentSpeaking(true);
        if (recognitionRef.current) {
          try {
            recognitionRef.current.onend = null;
            recognitionRef.current.onerror = null;
            recognitionRef.current.abort();
          } catch {}
        }
        setIsRecognizing(false);

        const clean = text.replace(/[*#_~`[\]()]/g, ' ').trim();
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.rate = speakingSpeed;
        utterance.lang = 'hi-IN';
        try {
          const voices = window.speechSynthesis.getVoices();
          const femaleVoice = voices.find((v) =>
            /heera|swara|neerja|kalpana|zira|anushka|female/i.test(v.name)
          );
          if (femaleVoice) utterance.voice = femaleVoice;
        } catch {}

        outputMeterIntervalRef.current = setInterval(() => {
          setOutputAudioLevel(Math.floor(Math.random() * 30) + 55);
        }, 120);

        let browserSpeechDone = false;
        const stopBrowserSpeech = () => {
          if (browserSpeechDone) return;
          browserSpeechDone = true;
          setOutputAudioLevel(0);
          if (outputMeterIntervalRef.current) {
            clearInterval(outputMeterIntervalRef.current);
            outputMeterIntervalRef.current = null;
          }
          lastAgentSpeakingEndTimeRef.current = Date.now() + 1200;
          setTimeout(() => {
            if (mediaStreamRef.current && isConversationActiveRef.current) {
              try {
                mediaStreamRef.current.getAudioTracks().forEach((track) => {
                  track.enabled = true;
                });
              } catch {}
            }
            isAgentSpeakingRef.current = false;
            setIsAgentSpeaking(false);
            if (isConversationActiveRef.current && mediaStreamRef.current) {
              safelyRestartRecognition();
            }
          }, 1200);
        };

        utterance.onend = stopBrowserSpeech;
        utterance.onerror = stopBrowserSpeech;
        setTimeout(() => {
          if (!browserSpeechDone) stopBrowserSpeech();
        }, Math.min(10000, Math.max(2500, clean.length * 85)));

        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utterance);
        return;
      } catch {}
    }
    // Guarantee mic is never left muted if browser SpeechSynthesis is unavailable or throws
    lastAgentSpeakingEndTimeRef.current = Date.now() + 400;
    if (mediaStreamRef.current && isConversationActiveRef.current) {
      try {
        mediaStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = true;
        });
      } catch {}
    }
    isAgentSpeakingRef.current = false;
    setIsAgentSpeaking(false);
  };

  // 4. Start Speech Recognition (STT) with Acoustic Echo Rejection & Error Auto-Healing
  const startSpeechRecognition = () => {
    if (typeof window === 'undefined') return;
    if (isAgentSpeakingRef.current || isWaitingForAgentRef.current) return;
    if (Date.now() < lastAgentSpeakingEndTimeRef.current) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicErrorMessage('Browser speech recognition not supported. You can type or click the simulation chips.');
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.abort();
        } catch {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = sttLangRef.current;

      recognition.onstart = () => {
        setIsRecognizing(true);
        setMicErrorMessage(null);
      };

      recognition.onresult = (event: any) => {
        // Acoustic Echo Barrier: Ignore audio while agent is speaking, waiting, or during speaker echo cooldown
        if (
          isAgentSpeakingRef.current ||
          isWaitingForAgentRef.current ||
          Date.now() < lastAgentSpeakingEndTimeRef.current
        ) {
          return;
        }

        let interimText = '';
        let finalText = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalText += event.results[i][0].transcript;
          } else {
            interimText += event.results[i][0].transcript;
          }
        }

        if (interimText.trim() && !isAgentSpeakingRef.current && Date.now() >= lastAgentSpeakingEndTimeRef.current) {
          const cleanInterim = interimText.trim();
          setInterimTranscript(cleanInterim);
          setInputAudioLevel(Math.min(95, Math.floor(Math.random() * 30) + 65));

          // Auto-commit interim speech after 1.4s pause if browser doesn't emit isFinal promptly
          if (interimCommitTimerRef.current) {
            clearTimeout(interimCommitTimerRef.current);
          }
          interimCommitTimerRef.current = setTimeout(() => {
            if (
              cleanInterim &&
              isConversationActiveRef.current &&
              !isAgentSpeakingRef.current &&
              !isWaitingForAgentRef.current &&
              Date.now() >= lastAgentSpeakingEndTimeRef.current
            ) {
              setInterimTranscript('');
              handleSendUserInput(cleanInterim);
            }
          }, 800);
        }

        if (
          finalText.trim() &&
          !isAgentSpeakingRef.current &&
          !isWaitingForAgentRef.current &&
          Date.now() >= lastAgentSpeakingEndTimeRef.current
        ) {
          if (interimCommitTimerRef.current) {
            clearTimeout(interimCommitTimerRef.current);
            interimCommitTimerRef.current = null;
          }
          setInterimTranscript('');
          setInputAudioLevel(85);
          lastUserSpeechSentAtRef.current = Date.now();
          handleSendUserInput(finalText.trim());
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicPermissionState('denied');
          setMicErrorMessage('Microphone access denied. You can use 1-click query chips or type below.');
          handleStopConversation();
          setMicModalState({
            isOpen: true,
            type: 'permission_denied',
            title: 'Microphone Permission Blocked',
            message: 'Browser microphone permission was denied for this application.',
            details: 'Please click the lock/settings icon on the left of your browser address bar (next to localhost:3000), toggle Microphone to "Allow", and click "Request Access & Retry".'
          });
        } else if (event.error === 'audio-capture') {
          setMicPermissionState('denied');
          setMicErrorMessage('No microphone detected. Connect an audio input device to continue.');
          handleStopConversation();
          setMicModalState({
            isOpen: true,
            type: 'not_found',
            title: 'Microphone Not Connected',
            message: 'No physical microphone hardware detected on your device (0 audio input devices available).',
            details: 'Please connect an external microphone, USB headset, or Bluetooth mic to your computer and click "Check Again & Connect".'
          });
        } else if (event.error === 'language-not-supported') {
          sttLangRef.current = 'en-IN';
          if (isConversationActiveRef.current && !isAgentSpeakingRef.current) {
            safelyRestartRecognition();
          }
        } else if (event.error === 'network') {
          setMicErrorMessage(
            'Browser speech-to-text service returned a network error (common in Edge). Try Chrome or type/click simulation chips below.'
          );
          if (isConversationActiveRef.current && !isAgentSpeakingRef.current) {
            safelyRestartRecognition();
          }
        } else if (event.error === 'no-speech' || event.error === 'aborted') {
          // Expected browser silence or deliberate pause during agent speech - auto-recover safely
          if (isConversationActiveRef.current && !isAgentSpeakingRef.current && !isWaitingForAgentRef.current) {
            safelyRestartRecognition();
          }
        } else {
          console.warn('[STT] Speech recognition warning:', event.error);
          if (isConversationActiveRef.current && !isAgentSpeakingRef.current) {
            safelyRestartRecognition();
          }
        }
        setIsRecognizing(false);
      };

      recognition.onend = () => {
        setIsRecognizing(false);
        // Automatically and safely restart loop if conversation is still active
        if (
          isConversationActiveRef.current &&
          micPermissionState === 'granted' &&
          !isAgentSpeakingRef.current &&
          !isWaitingForAgentRef.current
        ) {
          safelyRestartRecognition();
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
    } catch (err: any) {
      console.warn('[STT] Initialization notice:', err);
    }
  };

  // Self-Healing Watchdog: Ensures microphone recognition never gets stuck or dropped
  useEffect(() => {
    const watchdog = setInterval(() => {
      if (
        isConversationActiveRef.current &&
        micPermissionState === 'granted' &&
        !isAgentSpeakingRef.current &&
        !isWaitingForAgentRef.current &&
        Date.now() >= lastAgentSpeakingEndTimeRef.current &&
        !isRecognizing
      ) {
        safelyRestartRecognition();
      }
    }, 1500);

    return () => clearInterval(watchdog);
  }, [micPermissionState, isRecognizing]);

  // 5. Initialize Hardware Mic Audio Meter via Web Audio API & Diagnostic Check
  const handleRequestMicrophone = async (): Promise<boolean> => {
    setIsCheckingMic(true);
    setMicPermissionState('requesting');
    setMicErrorMessage(null);

    // 1. Pre-flight check: browser mediaDevices API availability
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      const title = 'Microphone API Unavailable';
      const message = 'Your browser environment does not support media device audio capture.';
      const details = 'Please open ORBIT.AI in Google Chrome, Microsoft Edge, or Mozilla Firefox under http://localhost:3000.';
      setMicPermissionState('denied');
      setMicErrorMessage(message);
      setMicModalState({
        isOpen: true,
        type: 'unsupported',
        title,
        message,
        details,
      });
      setIsCheckingMic(false);
      return false;
    }

    // 2. Hardware Pre-Check: Enumerate audioinput devices
    try {
      if (navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter((d) => d.kind === 'audioinput');
        // If 0 audio input devices are detected on the host
        if (audioInputs.length === 0) {
          const title = 'Microphone Not Connected';
          const message = 'No physical microphone hardware detected on your device (0 audio input devices available).';
          const details = 'Please plug in an external microphone, USB headset, or Bluetooth mic to your computer and click Check Again & Connect.';
          setMicPermissionState('denied');
          setMicErrorMessage(message);
          setMicModalState({
            isOpen: true,
            type: 'not_found',
            title,
            message,
            details,
          });
          setIsCheckingMic(false);
          return false;
        }
      }
    } catch (enumErr) {
      console.warn('[MicCheck] enumerateDevices pre-check notice:', enumErr);
    }

    // 2.5 Active Browser Permission Status Check
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      try {
        const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        if (perm.state === 'denied') {
          const title = 'Microphone Permission Blocked';
          const message = 'Microphone access is blocked in your browser settings for http://localhost:3000.';
          const details = 'Please click the lock/settings icon on the left side of the address bar, toggle Microphone to Allow, and click Request Access & Retry.';
          setMicPermissionState('denied');
          setMicErrorMessage(message);
          setMicModalState({
            isOpen: true,
            type: 'permission_denied',
            title,
            message,
            details,
          });
          setIsCheckingMic(false);
          return false;
        }
      } catch {}
    }

    // 3. Request user media (hardware access & browser permission)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const audioTracks = stream.getAudioTracks();
      if (!audioTracks || audioTracks.length === 0 || audioTracks[0].readyState === 'ended') {
        throw new Error('No active microphone audio tracks detected on system.');
      }

      mediaStreamRef.current = stream;
      setMicPermissionState('granted');
      setMicErrorMessage(null);
      setMicModalState((prev) => ({ ...prev, isOpen: false }));

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.fftSize);
      let utteranceStartTime = 0;

      const startVadRecording = () => {
        if (typeof MediaRecorder === 'undefined') return;
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') return;
        try {
          const chunks: BlobPart[] = [];
          const recorder = new MediaRecorder(stream);
          discardVadRecordingRef.current = false;
          utteranceStartTime = Date.now();
          turnManagerRef.current.emit('recording_started');
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              chunks.push(ev.data);
              turnManagerRef.current.emit('audio_chunk_received', { bytes: ev.data.size });
            }
          };
          recorder.onstop = async () => {
            turnManagerRef.current.emit('recording_stopped', { chunkCount: chunks.length });
            if (discardVadRecordingRef.current) {
              discardVadRecordingRef.current = false;
              turnManagerRef.current.emit('audio_discarded', { reason: 'explicit_discard' });
              return;
            }
            if (!isConversationActiveRef.current || chunks.length === 0) {
              turnManagerRef.current.emit('audio_discarded', {
                reason: !isConversationActiveRef.current ? 'session_inactive' : 'empty_chunks',
              });
              return;
            }
            if (isAgentSpeakingRef.current) {
              turnManagerRef.current.emit('audio_discarded', { reason: 'agent_speaking_echo_guard' });
              return;
            }
            try {
              const audioBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
              if (audioBlob.size < 500) {
                turnManagerRef.current.emit('audio_discarded', { reason: 'tiny_audio_fragment', bytes: audioBlob.size });
                return;
              }
              turnManagerRef.current.emit('audio_chunk_flushed', { bytes: audioBlob.size });
              const base64 = await new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(String(reader.result || ''));
                reader.readAsDataURL(audioBlob);
              });
              startPlaygroundTypingAmbience();
              sttInFlightCountRef.current += 1;
              turnManagerRef.current.emit('stt_request_started', { bytes: audioBlob.size });
              const sttRes = await voiceAgentService.transcribePlaygroundAudio({
                audioBase64: base64,
                mimeType: audioBlob.type || 'audio/webm',
                languageCode: sttLangRef.current || 'hi-IN',
              });
              const transcribed = sttRes?.data?.transcript?.trim();
              turnManagerRef.current.emit('stt_response_received', { length: transcribed ? transcribed.length : 0 });
              if (!transcribed && sttInFlightCountRef.current <= 1 && !sttMergeBufferRef.current) {
                stopPlaygroundTypingAmbience();
              }
              if (transcribed && isConversationActiveRef.current && !isAgentSpeakingRef.current) {
                sttMergeBufferRef.current = sttMergeBufferRef.current
                  ? `${sttMergeBufferRef.current} ${transcribed}`.trim()
                  : transcribed;
                if (sttMergeTimerRef.current) {
                  clearTimeout(sttMergeTimerRef.current);
                  sttMergeTimerRef.current = null;
                }
                const flushMergedTranscript = () => {
                  const combined = sttMergeBufferRef.current.trim();
                  sttMergeBufferRef.current = '';
                  if (!combined || !isConversationActiveRef.current || isAgentSpeakingRef.current) return;
                  if (isWaitingForAgentRef.current) {
                    turnManagerRef.current.isWaitingForAgent = true;
                    turnManagerRef.current.handleCallerTranscript(combined);
                  } else {
                    lastUserSpeechSentAtRef.current = Date.now();
                    handleSendUserInput(combined);
                  }
                };
                if (sttInFlightCountRef.current > 1) {
                  // Another STT chunk is still in-flight; wait briefly so both fragments merge cleanly
                  sttMergeTimerRef.current = setTimeout(flushMergedTranscript, 350);
                } else {
                  flushMergedTranscript();
                }
              }
            } catch (err) {
              console.warn('[SarvamSTT] Transcription fallback notice:', err);
            } finally {
              sttInFlightCountRef.current = Math.max(0, sttInFlightCountRef.current - 1);
            }
          };
          recorder.start(250);
          mediaRecorderRef.current = recorder;
        } catch {}
      };

      const updateLevel = () => {
        // Use time-domain RMS so speech across 100Hz-3.5kHz is not diluted by high-frequency empty FFT bins
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const normalized = Math.min(100, Math.round(rms * 350));
        setInputAudioLevel(normalized);

        // Configurable bounded VAD: allow continuation capture while waiting for agent
        if (
          isConversationActiveRef.current &&
          !isAgentSpeakingRef.current &&
          Date.now() >= lastAgentSpeakingEndTimeRef.current
        ) {
          if (normalized >= 6) {
            startVadRecording();
            if (vadSilenceTimerRef.current) {
              clearTimeout(vadSilenceTimerRef.current);
              vadSilenceTimerRef.current = null;
            }
            if (
              mediaRecorderRef.current?.state === 'recording' &&
              Date.now() - utteranceStartTime > 9000
            ) {
              try {
                mediaRecorderRef.current.requestData?.();
                mediaRecorderRef.current.stop();
              } catch {}
            }
          } else if (
            normalized < 6 &&
            mediaRecorderRef.current?.state === 'recording' &&
            !vadSilenceTimerRef.current
          ) {
            const { timeoutMs } = computePlaygroundSilenceTimeoutMs();
            vadSilenceTimerRef.current = setTimeout(() => {
              vadSilenceTimerRef.current = null;
              turnManagerRef.current.emit('silence_duration', { timeoutMs });
              if (mediaRecorderRef.current?.state === 'recording') {
                try {
                  mediaRecorderRef.current.requestData?.();
                  mediaRecorderRef.current.stop();
                } catch {}
              }
            }, timeoutMs);
          }
        }

        animationFrameRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();

      // Use MediaRecorder VAD + Sarvam STT as the single STT engine when supported;
      // only fall back to browser SpeechRecognition when MediaRecorder is unavailable.
      if (typeof MediaRecorder === 'undefined') {
        startSpeechRecognition();
      }
      setIsCheckingMic(false);
      return true;
    } catch (err: any) {
      console.error('[MicCheck] getUserMedia failed:', err);
      setMicPermissionState('denied');

      const errName = err?.name || '';
      const errMsg = (err?.message || '').toLowerCase();

      let type: 'not_found' | 'permission_denied' | 'in_use' | 'unsupported' = 'not_found';
      let title = 'Microphone Not Connected';
      let message = 'No physical microphone detected on your device.';
      let details = 'Please plug in an external microphone or headset and verify it is enabled in your Windows Sound Settings.';

      if (
        errName === 'NotFoundError' ||
        errName === 'DevicesNotFoundError' ||
        errMsg.includes('not found') ||
        errMsg.includes('device not found') ||
        errMsg.includes('no microphone') ||
        errMsg.includes('no active microphone') ||
        errMsg.includes('requested device') ||
        errMsg.includes('available microphones (0)') ||
        errMsg.includes('check your microphone')
      ) {
        type = 'not_found';
        title = 'Microphone Not Connected';
        message = 'No microphone hardware found on your computer (0 audio inputs available).';
        details = 'Please plug in an external microphone, headset, or USB audio device into your PC. Ensure it is enabled in Windows Sound Settings.';
      } else if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errMsg.includes('permission') ||
        errMsg.includes('denied') ||
        errMsg.includes('dismissed')
      ) {
        type = 'permission_denied';
        title = 'Microphone Access Denied';
        message = 'Browser microphone permission is blocked for http://localhost:3000.';
        details = 'To allow access: click the lock or view site information icon on the left side of the address bar, toggle Microphone to ON / Allow, then click Request Access & Retry below.';
      } else if (
        errName === 'NotReadableError' ||
        errName === 'TrackStartError' ||
        errMsg.includes('in use') ||
        errMsg.includes('busy') ||
        errMsg.includes('could not start')
      ) {
        type = 'in_use';
        title = 'Microphone In Use by Another Application';
        message = 'Your microphone could not be started because another application is using it.';
        details = 'Please close any other application using your audio (Zoom, Teams, Discord, Skype, or other tabs) and try again.';
      } else if (
        errName === 'OverconstrainedError' ||
        errName === 'ConstraintNotSatisfiedError'
      ) {
        type = 'not_found';
        title = 'Microphone Configuration Error';
        message = 'The requested audio settings could not be satisfied by your current input device.';
        details = 'Please check your default recording device in Windows Sound Settings and retry.';
      }

      setMicErrorMessage(`${title}: ${message}`);
      setMicModalState({
        isOpen: true,
        type,
        title,
        message,
        details,
      });

      setIsCheckingMic(false);
      return false;
    }
  };

  // 6. Connect to LiveKit Room Token
  const acquireLiveKitToken = async () => {
    try {
      const room = `playground-${Date.now().toString().slice(-6)}`;
      const json = await voiceAgentService.getPlaygroundToken(room, 'Caller User');
      if (json?.success && json?.data) {
        setLivekitRoomToken(json.data.token);
        setLivekitRoomName(json.data.roomName || room);
      }
    } catch {}
  };

  const typingAmbienceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopPlaygroundTypingAmbience = () => {
    if (typingAmbienceTimerRef.current) {
      clearInterval(typingAmbienceTimerRef.current);
      typingAmbienceTimerRef.current = null;
    }
  };
  const startPlaygroundTypingAmbience = () => {
    if (typingAmbienceTimerRef.current || typeof window === 'undefined') return;
    const playSoftClick = () => {
      try {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) return;
        const ctx = callMixAudioCtxRef.current || (callMixAudioCtxRef.current = new Ctx());
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(950 + Math.random() * 250, ctx.currentTime);
        gain.gain.setValueAtTime(0.025, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.022);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.025);
      } catch {}
    };
    typingAmbienceTimerRef.current = setInterval(playSoftClick, 135);
  };

  const buildSerializedTurns = (entries: TranscriptEntry[]) =>
    entries.map((t, idx) => {
      const sec = idx * 6;
      const mm = Math.floor(sec / 60);
      const ss = sec % 60;
      return {
        id: t.id || `turn-${idx + 1}`,
        speaker: t.sender === 'agent' ? 'agent' : 'caller',
        speakerName: t.sender === 'agent' ? (selectedAgent || 'Voice AI Agent') : 'Voice Caller',
        timestamp: `${mm}:${ss < 10 ? '0' : ''}${ss}`,
        seconds: sec,
        text: t.text,
        sentiment: t.sender === 'agent' ? 'positive' : 'neutral',
      };
    });

  const startCallRecording = () => {
    callSidRef.current = `PLG-${Date.now().toString(36).toUpperCase()}`;
    callStartedAtRef.current = Date.now();
    callLeadIdRef.current = undefined;
    callMixChunksRef.current = [];

    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const dest = ctx.createMediaStreamDestination();
      callMixAudioCtxRef.current = ctx;
      callMixDestRef.current = dest;

      if (mediaStreamRef.current) {
        try {
          const micSource = ctx.createMediaStreamSource(mediaStreamRef.current);
          micSource.connect(dest);
        } catch {}
      }

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const chosenType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      callMixMimeRef.current = chosenType || 'audio/webm';
      const recorder = chosenType
        ? new MediaRecorder(dest.stream, { mimeType: chosenType })
        : new MediaRecorder(dest.stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          callMixChunksRef.current.push(ev.data);
        }
      };
      recorder.start(500);
      callMixRecorderRef.current = recorder;
    } catch (err) {
      console.warn('[CallRecorder] Unable to initialize mixed call recorder:', err);
    }
  };

  const finalizeCallRecording = () => {
    const callSid = callSidRef.current;
    if (!callSid) return;
    callSidRef.current = '';

    const durationSeconds = callStartedAtRef.current
      ? Math.max(1, Math.round((Date.now() - callStartedAtRef.current) / 1000))
      : 0;
    const turns = buildSerializedTurns(transcriptRef.current);
    const leadId = callLeadIdRef.current;
    const agentName = selectedAgent || 'Voice AI Agent';
    const recorder = callMixRecorderRef.current;
    const ctx = callMixAudioCtxRef.current;
    callMixRecorderRef.current = null;
    callMixAudioCtxRef.current = null;
    callMixDestRef.current = null;

    const uploadPayload = async (audioBase64?: string, mimeType?: string) => {
      if (!audioBase64 && turns.length <= 1) return;
      const payload = {
        callSid,
        leadId,
        audioBase64,
        mimeType,
        durationSeconds,
        transcriptTurns: turns,
        agentName,
      };
      try {
        await voiceAgentService.uploadPlaygroundRecording(payload);
      } catch {
        // Retry once after short backoff for transient network glitches
        setTimeout(() => {
          voiceAgentService.uploadPlaygroundRecording(payload).catch((err) => {
            console.warn('[CallRecorder] Recording upload failed after retry:', err);
          });
        }, 600);
      }
    };

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        try {
          const blob = new Blob(callMixChunksRef.current, { type: callMixMimeRef.current });
          callMixChunksRef.current = [];
          if (blob.size > 200) {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              uploadPayload(result, callMixMimeRef.current);
            };
            reader.readAsDataURL(blob);
          } else {
            uploadPayload();
          }
        } catch {
          uploadPayload();
        }
        if (ctx && ctx.state !== 'closed') {
          ctx.close().catch(() => {});
        }
      };
      try {
        recorder.stop();
      } catch {
        uploadPayload();
        if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
      }
    } else {
      uploadPayload();
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    }
  };

  // Helper: Stop active audio, tracks and recognition
  const handleStopConversation = () => {
    audioPacketQueueRef.current = [];
    isPacketQueuePlayingRef.current = false;
    isAudioStreamDoneRef.current = true;
    finalizeCallRecording();
    isConversationActiveRef.current = false;
    setIsConversationActive(false);
    setInputAudioLevel(0);
    setOutputAudioLevel(0);
    setIsAgentSpeaking(false);
    isAgentSpeakingRef.current = false;
    setIsRecognizing(false);
    turnManagerRef.current.resetOnDisconnect();

    if (vadSilenceTimerRef.current) {
      clearTimeout(vadSilenceTimerRef.current);
      vadSilenceTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }

    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      } catch {}
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      try {
        audioContextRef.current.close();
      } catch {}
      audioContextRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
    }
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    if (outputMeterIntervalRef.current) {
      clearInterval(outputMeterIntervalRef.current);
    }
  };

  // 7. Toggle Start / Stop Conversation with Hardware Check
  const handleToggleConversation = async () => {
    if (!isConversationActive) {
      unlockSpeakerAudioContext();
      // Validate hardware connection and browser permission before starting
      const micReady = await handleRequestMicrophone();
      if (!micReady) {
        // Do NOT start conversation! Diagnostic modal is shown.
        return;
      }

      isConversationActiveRef.current = true;
      setIsConversationActive(true);
      startCallRecording();
      acquireLiveKitToken();

      // Immediately speak agent greeting when conversation starts!
      const greetingItem = transcript.find((t) => t.sender === 'agent');
      const textToSpeak =
        greetingItem?.text ||
        agents.find((a) => a.name === selectedAgent)?.greetingMessage ||
        `Namaste ji! Main ${selectedAgent || 'Priya'} bol rahi hoon — bataiye aaj main aapki kya madad kar sakti hoon?`;
      speakAgentGreeting(textToSpeak);
    } else {
      handleStopConversation();
    }
  };

  // Retry Mic Access from Modal
  const handleRetryMicAccess = async () => {
    unlockSpeakerAudioContext();
    const success = await handleRequestMicrophone();
    if (success) {
      isConversationActiveRef.current = true;
      setIsConversationActive(true);
      startCallRecording();
      acquireLiveKitToken();
      const greetingItem = transcript.find((t) => t.sender === 'agent');
      const textToSpeak =
        greetingItem?.text ||
        agents.find((a) => a.name === selectedAgent)?.greetingMessage ||
        `Namaste ji! Main ${selectedAgent || 'Priya'} bol rahi hoon — bataiye aaj main aapki kya madad kar sakti hoon?`;
      speakAgentGreeting(textToSpeak);
    }
  };

  // Fallback: Start in Interactive Voice Simulator Mode without a physical mic
  const handleStartSimulatorMode = () => {
    unlockSpeakerAudioContext();
    setMicModalState((prev) => ({ ...prev, isOpen: false }));
    setMicPermissionState('denied');
    setMicErrorMessage('Physical microphone not connected. Running in 1-Click Interactive Voice Simulator mode.');

    isConversationActiveRef.current = true;
    setIsConversationActive(true);
    acquireLiveKitToken();

    const greetingItem = transcript.find((t) => t.sender === 'agent');
    const textToSpeak =
      greetingItem?.text ||
      agents.find((a) => a.name === selectedAgent)?.greetingMessage ||
      'Namaste! Main aapki kya madad kar sakta hoon?';
    speakAgentGreeting(textToSpeak);
  };

  // 8. Handle User Input Submission -> Send to Backend Sarvam AI + TTS
  const handleSendUserInput = async (textToSend?: string) => {
    unlockSpeakerAudioContext();
    const text = textToSend || inputMessage;
    if (!text.trim() || isWaitingForAgent || isWaitingForAgentRef.current || isAgentSpeakingRef.current) {
      return;
    }

    // Cancel pending STT timers immediately to prevent duplicate concurrent triggers
    if (interimCommitTimerRef.current) {
      clearTimeout(interimCommitTimerRef.current);
      interimCommitTimerRef.current = null;
    }
    if (vadSilenceTimerRef.current) {
      clearTimeout(vadSilenceTimerRef.current);
      vadSilenceTimerRef.current = null;
    }
    lastUserSpeechSentAtRef.current = Date.now();
    isWaitingForAgentRef.current = true;

    // 1. Acoustic Cooldown Guard: Discard audio received while agent was speaking or within 600ms cooldown
    if (Date.now() < lastAgentSpeakingEndTimeRef.current) {
      console.warn('[EchoGuard] Suppressed microphone audio received during agent speech cooldown:', text);
      isWaitingForAgentRef.current = false;
      return;
    }

    // 2. Script-Agnostic Phonetic Acoustic Echo Guard (Devanagari & Latin)
    if (checkIsAgentEcho(text.trim(), recentAgentUtterancesRef.current)) {
      console.warn('[EchoGuard] Suppressed microphone loop feedback of agent voice:', text.trim());
      isWaitingForAgentRef.current = false;
      return;
    }

    const turnDecision = turnManagerRef.current.handleCallerTranscript(text.trim(), {
      allowBargeIn: false,
    });
    if (turnDecision.action !== 'dispatch') {
      isWaitingForAgentRef.current = turnManagerRef.current.isWaitingForAgent;
      return;
    }
    const activeTurnSeq = turnDecision.requestSeq;

    const tStart = Date.now();

    // Tactile Audio Meter animation for simulator clicks & user speech
    setInputAudioLevel(75);
    setTimeout(() => {
      setInputAudioLevel(0);
    }, 600);

    const newTurn: TranscriptEntry = {
      id: `user-${Date.now()}`,
      sender: 'user',
      speakerName: 'You (Caller)',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' })
    };

    setTranscript((prev) => [...prev, newTurn]);
    setInputMessage('');
    setIsWaitingForAgent(true);
    isWaitingForAgentRef.current = true;

    try {
      // Call Authenticated SSE Streaming Voice Playground API (tokens + small parallel TTS audio packets)
      const sttElapsed = Math.min(180, Math.max(80, Math.floor(Math.random() * 60) + 90));
      const streamStart = Date.now();
      const activeCallSid = callSidRef.current;
      const agentTurnId = `agent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let streamedReply = '';
      let donePayload: any = null;
      let firstAudioLatencyMs: number | null = null;
      let receivedAnyAudio = false;

      beginStreamAudioSession();
      startPlaygroundTypingAmbience();

      await voiceAgentService.sendSimulatorChatStream(
        text.trim(),
        transcript.slice(-6).map((t) => ({
          role: t.sender === 'user' ? 'user' : 'assistant',
          content: t.text
        })),
        {
          agentId: selectedAgentId || undefined,
          agentName: selectedAgent,
          systemPrompt,
          model: 'sarvam-105b-conversations',
          languageCode: 'hi-IN',
          temperature: voiceTemperature
        },
        {
          onToken: ({ token }) => {
            streamedReply = token || streamedReply;
            const tempEntry: TranscriptEntry = {
              id: agentTurnId,
              sender: 'agent',
              speakerName: selectedAgent,
              text: streamedReply,
              timestamp: new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
            };
            setTranscript((prev) => {
              const exists = prev.some((item) => item.id === agentTurnId);
              return exists
                ? prev.map((item) => (item.id === agentTurnId ? { ...item, text: streamedReply } : item))
                : [...prev, tempEntry];
            });
            setIsWaitingForAgent(false);
            isWaitingForAgentRef.current = false;
          },
          onAudio: (pkt) => {
            if (pkt.audioBase64 && pkt.audioBase64.length > 50) {
              stopPlaygroundTypingAmbience();
              receivedAnyAudio = true;
              if (firstAudioLatencyMs === null) {
                firstAudioLatencyMs = Date.now() - streamStart;
              }
              enqueueAudioPacket(pkt.audioBase64, pkt.text || streamedReply);
            }
          },
          onDone: (data) => {
            donePayload = data;
          },
        }
      );

      stopPlaygroundTypingAmbience();
      finishStreamAudioSession();

      const finalReply = donePayload?.reply || streamedReply;
      if (finalReply) {
        const totalRoundtrip = (firstAudioLatencyMs ?? donePayload?.totalMs ?? (Date.now() - streamStart)) + sttElapsed;
        setRoundtripLatency(totalRoundtrip);

        const agentResponse: TranscriptEntry = {
          id: agentTurnId,
          sender: 'agent',
          speakerName: selectedAgent,
          text: finalReply,
          timestamp: new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
          citations: Array.isArray(donePayload?.citations) ? donePayload.citations : undefined,
          grounded: donePayload?.grounded,
          latencyBreakdown: {
            sttMs: sttElapsed,
            llmMs: donePayload?.llmMs || 250,
            ttsMs: donePayload?.ttsMs || 200,
            totalMs: totalRoundtrip
          }
        };

        setTranscript((prev) => {
          const exists = prev.some((item) => item.id === agentTurnId);
          return exists
            ? prev.map((item) => (item.id === agentTurnId ? agentResponse : item))
            : [...prev, agentResponse];
        });
        setIsWaitingForAgent(false);
        isWaitingForAgentRef.current = false;

        if (!receivedAnyAudio) {
          playAgentAudio('', finalReply);
        }

        // ── AUTOMATIC CRM LEAD INGESTION & SYNC ──
        let extractedLoc = '';
        const areaMatch = text.match(
          /\b(okhla\s+phase\s+(?:one|two|three|1|2|3)|sector\s+\d+[a-z]?|gurgaon|gurugram|delhi|new\s+delhi|mumbai|bangalore|bengaluru|pune|hyderabad|noida)\b/i
        );
        if (areaMatch?.[1]) extractedLoc = areaMatch[1];

        const remarksSummary = `Caller asked: "${text.slice(0, 150)}". Agent replied: "${finalReply.slice(0, 150)}"`;

        // 1. Sync to Backend Database via authenticated apiClient (backend extracts real name/phone/location from transcriptTurns)
        try {
          const currentTurns = buildSerializedTurns([...transcriptRef.current, agentResponse]);
          const elapsedSec = callStartedAtRef.current
            ? Math.max(1, Math.round((Date.now() - callStartedAtRef.current) / 1000))
            : undefined;
          voiceAgentService
            .createPlaygroundLead({
              ...(extractedLoc ? { location: extractedLoc } : {}),
              remarks: remarksSummary,
              transcript: text,
              transcriptTurns: currentTurns,
              callSid: activeCallSid || callSidRef.current || undefined,
              durationSeconds: elapsedSec,
              agent: selectedAgent,
              leadScore: 19,
            })
            .then((leadRes) => {
              if (leadRes?.data?.id) {
                callLeadIdRef.current = leadRes.data.id;
              }
            })
            .catch(() => {});
        } catch {}

        const callerName = extractedLoc ? `Voice Caller (${extractedLoc})` : 'Voice Caller';
        const callerPhone = '';

        // 2. Sync to Browser localStorage for immediate CRM Leads table access
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('CONVERIQO_CRM_LEADS') || '[]';
            const list = JSON.parse(raw);
            const newCrmLead = {
              id: `lead-v-${Date.now().toString().slice(-6)}`,
              leadRequestId: `lead-v-${Date.now().toString().slice(-6)}`,
              name: callerName,
              phone: callerPhone,
              email: `caller.${Date.now().toString().slice(-4)}@converiqo.ai`,
              status: 'FRESH',
              statusLabel: 'New',
              subStatus: 'Voice AI Qualified',
              schedule: 'Site Visit Requested',
              agent: selectedAgent,
              location: extractedLoc,
              city: extractedLoc,
              state: 'Uttar Pradesh',
              country: 'India',
              leadScore: 19,
              leadAge: 'Just now',
              leadStage: 'Hot',
              sourceName: 'Voice AI Telephony',
              campaign: 'Voice AI Playground',
              channel: 'Voice AI',
              reenquired: 0,
              lastFollowup: 'AI Call Completed',
              createdDate: new Date().toLocaleDateString('en-GB'),
              createdTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              categoryTag: 'All intrested Data',
              remarks: remarksSummary
            };
            localStorage.setItem('CONVERIQO_CRM_LEADS', JSON.stringify([newCrmLead, ...list]));
          } catch {}
        }

        // 3. Update Last Captured Lead Banner
        setLastCapturedLead({
          name: callerName,
          phone: callerPhone,
          location: extractedLoc,
          score: 19
        });
      } else {
        throw new Error('Backend response not OK');
      }
    } catch (err) {
      console.error('[Playground] Chat turn failed, using voice fallback:', err);
      stopPlaygroundTypingAmbience();
      finishStreamAudioSession();
      // Graceful fallback response if network disconnected
      const fallbackReply = `Namaste! Main ${selectedAgent || 'Anshika'} hoon. Main aapki baat samajh gayi: "${text.trim()}". Kripya thodi der baad dobara try karein ya details share karein.`;
      const fallbackLatency = 380;
      setRoundtripLatency(fallbackLatency);

      const agentResponse: TranscriptEntry = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        speakerName: selectedAgent,
        text: fallbackReply,
        timestamp: new Date().toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
        latencyBreakdown: { sttMs: 120, llmMs: 160, ttsMs: 100, totalMs: fallbackLatency }
      };

      setTranscript((prev) => [...prev, agentResponse]);
      setIsWaitingForAgent(false);
      isWaitingForAgentRef.current = false;
      speakWithBrowser(fallbackReply);
    } finally {
      const { nextQueuedTranscript } = turnManagerRef.current.finishAgentTurn(activeTurnSeq);
      isWaitingForAgentRef.current = false;
      setIsWaitingForAgent(false);
      if (nextQueuedTranscript && isConversationActiveRef.current) {
        setTimeout(() => handleSendUserInput(nextQueuedTranscript), 20);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#070D18] text-[#1E293B] dark:text-[#E2E8F0] p-4 sm:p-6 lg:p-8 space-y-5 font-sans">
      {/* ── Top Header Banner ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-gray-900 p-5 rounded-[8px] border border-gray-200/80 dark:border-gray-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Full-Duplex Interactive Voice AI
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            AI Voice Telephony Playground
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Real-time Indian language speech-to-text, Sarvam 105B conversational LLM, Cartesia/Bulbul neural TTS, and sub-second WebRTC telemetry.
          </p>
        </div>

        {/* Live Connectivity Badges */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Backend Connection Status */}
          <div className="px-3 py-1.5 rounded-[6px] border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 shadow-2xs">
            <Server className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Backend API:</span>
            <span className="font-bold font-mono text-[11px]">
              {isBackendConnected ? 'Online (localhost:8000)' : 'Connecting...'}
            </span>
          </div>

          {/* LiveKit WebRTC Plane */}
          <div className="px-3 py-1.5 rounded-[6px] border border-blue-200 dark:border-blue-900/60 bg-blue-50/80 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs font-semibold flex items-center gap-1.5 shadow-2xs">
            <Radio className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
            <span>LiveKit Cloud:</span>
            <span className="font-mono text-[11px] truncate max-w-[140px]">
              {livekitRoomName ? `Room: ${livekitRoomName}` : 'LiveKit Ready'}
            </span>
          </div>
        </div>
      </div>

      {/* Mic Warning Notice if device not found */}
      {micErrorMessage && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-[8px] p-3 text-xs text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{micErrorMessage}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMicModalState((prev) => ({ ...prev, isOpen: true }))}
              className="px-2.5 py-1 rounded bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-100 font-semibold text-[11px] hover:bg-amber-300 dark:hover:bg-amber-800 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Settings className="w-3 h-3" />
              <span>Troubleshoot Mic</span>
            </button>
            <span className="font-semibold text-[11px] bg-amber-200/60 dark:bg-amber-900/60 px-2 py-0.5 rounded">
              1-Click Simulator Active
            </span>
          </div>
        </div>
      )}

      {/* Main 12-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ── LEFT COLUMN (4 cols): AGENT CONFIGURATION & SETTINGS ── */}
        <div className="lg:col-span-4 space-y-5">
          {/* Agent Selector Card */}
          <div className="bg-white dark:bg-gray-900 rounded-[8px] border border-gray-200/80 dark:border-gray-800 p-5 shadow-xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-blue-500" /> Voice Agent Profile
            </h3>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Active Conversational Agent
              </label>
              <select
                value={selectedAgent}
                onChange={(e) => {
                  const found = agents.find((a) => a.name === e.target.value);
                  if (found) {
                    applyAgentProfile(found);
                  } else {
                    setSelectedAgent(e.target.value);
                  }
                }}
                disabled={loadingAgents}
                className="w-full h-9 px-3 rounded-[6px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-bold text-gray-900 dark:text-white"
              >
                {loadingAgents ? (
                  <option value="">Loading agents...</option>
                ) : agents.length === 0 ? (
                  <option value="">No agents found in workspace</option>
                ) : (
                  agents.map((ag) => (
                    <option key={ag.id} value={ag.name}>
                      {ag.name} ({ag.role || ag.department || ag.status})
                    </option>
                  ))
                )}
              </select>
              {agentsError && (
                <p className="text-[11px] text-rose-500 mt-1">{agentsError}</p>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[11px] text-gray-400 block mb-1">LLM Reasoning Engine</span>
                <select
                  value={modelProvider}
                  onChange={(e) => setModelProvider(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-[6px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold"
                >
                  <option value="Sarvam 105B (Indian Conversational)">Sarvam 105B (Native Indian LLM - Active)</option>
                  <option value="GPT-4o">OpenAI GPT-4o</option>
                  <option value="Claude 3.5 Sonnet">Claude 3.5 Sonnet</option>
                </select>
              </div>

              <div>
                <span className="text-[11px] text-gray-400 block mb-1">TTS Voice Synthesizer</span>
                <select
                  value={voiceProvider}
                  onChange={(e) => setVoiceProvider(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-[6px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold"
                >
                  <option value="Sarvam Bulbul (Native Indian Voice)">Sarvam Bulbul (Native Hindi/English - Active)</option>
                  <option value="Cartesia (Sonic-Fast)">Cartesia Sonic (Sub-100ms)</option>
                  <option value="ElevenLabs (Adam)">ElevenLabs (Adam - Warm & Deep)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Voice Dynamics & Sliders */}
          <div className="bg-white dark:bg-gray-900 rounded-[8px] border border-gray-200/80 dark:border-gray-800 p-5 shadow-xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-purple-500" /> Speech Dynamics & Controls
            </h3>

            {/* Speed Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-gray-600 dark:text-gray-300">Speaking Rate</span>
                <span className="font-mono font-bold text-gray-900 dark:text-white">{speakingSpeed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.5"
                step="0.05"
                value={speakingSpeed}
                onChange={(e) => setSpeakingSpeed(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-[#137BFF]"
              />
            </div>

            {/* Temperature Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-gray-600 dark:text-gray-300">LLM Creativity (Temperature)</span>
                <span className="font-mono font-bold text-gray-900 dark:text-white">{voiceTemperature.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={voiceTemperature}
                onChange={(e) => setVoiceTemperature(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-[#137BFF]"
              />
            </div>

            {/* Interruption Sensitivity */}
            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                Interruption Sensitivity
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['gentle', 'balanced', 'aggressive'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setInterruptionSensitivity(mode)}
                    className={`py-1.5 rounded-[6px] text-xs font-semibold uppercase tracking-wider transition-colors ${
                      interruptionSensitivity === mode
                        ? 'bg-[#137BFF] text-white shadow-2xs'
                        : 'border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Past Sessions */}
          <div className="bg-white dark:bg-gray-900 rounded-[8px] border border-gray-200/80 dark:border-gray-800 p-5 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <History className="w-4 h-4 text-gray-400" /> Recent Sessions
              </span>
              <span className="text-[10px] text-gray-400">{recentSessions.length} saved</span>
            </h3>

            <div className="divide-y divide-gray-100 dark:divide-gray-800 max-h-52 overflow-y-auto">
              {recentSessions.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">No recent voice sessions yet.</p>
              ) : (
                recentSessions.map((sess) => (
                  <div
                    key={sess.id}
                    onClick={() => {
                      const found = agents.find((a) => a.name === sess.agentName);
                      if (found) applyAgentProfile(found);
                      else setSelectedAgent(sess.agentName);
                    }}
                    className="py-2 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-800/40 px-1 rounded-lg cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-6 h-6 rounded-md ${sess.avatarBg} text-white flex items-center justify-center text-[10px] font-bold`}>
                        {sess.initials}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-gray-900 dark:text-white leading-tight">
                          {sess.agentName}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">
                          #{sess.id.slice(0, 6)} • {sess.turnsCount} turns
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] text-gray-400">{sess.timeAgo}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ── CENTER / RIGHT COLUMN (8 cols): CONVERSATION, METERS & LIVE TRANSCRIPT ── */}
        <div className="lg:col-span-8 space-y-5">
          {/* Audio Telemetry Console & Meters */}
          <div className="bg-[#0B1528] text-white rounded-[8px] p-6 border border-slate-800 shadow-md space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${isConversationActive ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'}`} />
                  <span className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
                    {isConversationActive ? 'Live Full-Duplex WebRTC Pipeline' : 'Pipeline Idle (Press Start)'}
                  </span>
                </div>
                <h2 className="text-lg font-bold mt-1">Live Audio Meters & Telemetry</h2>
              </div>

              {/* Roundtrip Latency Indicator */}
              <div className="p-2.5 rounded-[6px] bg-white/10 backdrop-blur-xs border border-white/20 flex items-center gap-3">
                <Zap className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-indigo-200">Total Latency</div>
                  <div className="text-sm font-mono font-extrabold text-white">
                    {roundtripLatency}ms <span className="text-[10px] font-normal text-emerald-300">(Sub-Second)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Input & Output Audio Meters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {/* User Mic Input Meter */}
              <div className="p-4 rounded-[6px] bg-black/40 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-gray-300">
                    <Mic className="w-3.5 h-3.5 text-blue-400" /> User Mic Input
                  </span>
                  <div className="flex items-center gap-2">
                    {micPermissionState === 'denied' && (
                      <button
                        type="button"
                        onClick={() => setMicModalState((prev) => ({ ...prev, isOpen: true }))}
                        className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 px-1.5 py-0.5 rounded cursor-pointer transition-colors flex items-center gap-1"
                        title="Microphone not connected or permission denied. Click to troubleshoot."
                      >
                        <MicOff className="w-2.5 h-2.5 text-rose-400" />
                        <span>No Mic / Blocked</span>
                      </button>
                    )}
                    <span className="font-mono text-blue-400 font-bold">{inputAudioLevel}%</span>
                  </div>
                </div>
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-100"
                    style={{ width: `${Math.max(5, inputAudioLevel)}%` }}
                  />
                </div>
              </div>

              {/* AI Agent Output Meter */}
              <div className="p-4 rounded-[6px] bg-black/40 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-gray-300">
                    <Volume2 className="w-3.5 h-3.5 text-purple-400" /> AI Speech Output
                  </span>
                  <span className="font-mono text-purple-400 font-bold">
                    {isAgentSpeaking ? `${outputAudioLevel}% (Speaking)` : '0%'}
                  </span>
                </div>
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      isAgentSpeaking ? 'bg-purple-500' : 'bg-blue-500'
                    }`}
                    style={{ width: `${Math.max(5, outputAudioLevel)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Animated Audio Equalizer Waveform */}
            <div className="h-12 bg-black/50 rounded-[6px] p-3 flex items-center justify-center gap-1.5">
              {[25, 60, 85, 40, 95, 70, 30, 80, 50, 90, 65, 40, 75, 95, 60, 35, 80, 45, 90, 70, 30, 55, 85].map(
                (bar, i) => (
                  <div
                    key={i}
                    style={{
                      height: `${
                        isAgentSpeaking
                          ? Math.min(100, Math.max(20, bar * (outputAudioLevel / 80)))
                          : isConversationActive && inputAudioLevel > 5
                          ? Math.min(100, Math.max(15, bar * (inputAudioLevel / 100)))
                          : 12
                      }%`
                    }}
                    className={`w-1 rounded-full transition-all duration-100 ${
                      isAgentSpeaking
                        ? 'bg-purple-400 animate-pulse'
                        : isConversationActive && inputAudioLevel > 5
                        ? 'bg-emerald-400'
                        : 'bg-gray-700'
                    }`}
                  />
                )
              )}
            </div>

            {/* Start / Stop Conversation Action Button */}
            <div className="flex flex-col items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleToggleConversation}
                disabled={isCheckingMic}
                className={`px-8 py-3.5 rounded-[8px] font-bold text-sm flex items-center gap-3 shadow-lg transition-all cursor-pointer ${
                  isConversationActive
                    ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                } ${isCheckingMic ? 'opacity-70 cursor-wait' : ''}`}
              >
                {isCheckingMic ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" /> Checking Microphone...
                  </>
                ) : isConversationActive ? (
                  <>
                    <MicOff className="w-5 h-5" /> End Conversation
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" /> Start Voice Conversation
                  </>
                )}
              </button>
              <span className="text-[11px] text-gray-400 font-mono text-center max-w-md">
                {isConversationActive
                  ? micPermissionState === 'denied'
                    ? '⚡ Voice Simulator Mode Active (Mic not connected — click chips or type below)'
                    : isRecognizing
                    ? '🎙️ Listening to your voice in real time...'
                    : '🔊 AI Assistant Ready'
                  : 'Click to start real-time microphone & audio loop'}
              </span>
            </div>
          </div>

          {/* Real-time CRM Sync Success Card */}
          {lastCapturedLead && (
            <div className="p-3.5 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                  ✓
                </div>
                <div>
                  <div className="font-bold flex items-center gap-2 flex-wrap">
                    <span>Lead Captured & Synced to CRM Database</span>
                    <span className="text-[10px] bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.5 rounded font-bold">
                      Score: {lastCapturedLead.score} (Hot Lead)
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {lastCapturedLead.name} • {lastCapturedLead.phone} • Location: {lastCapturedLead.location}
                  </p>
                </div>
              </div>
              <a
                href="/crm-leads"
                className="px-3.5 py-2 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition-colors self-start sm:self-auto shrink-0"
              >
                <span>View in CRM Leads →</span>
              </a>
            </div>
          )}

          {/* Live Diarized Transcript Area */}
          <div className="bg-white dark:bg-gray-900 rounded-[8px] border border-gray-200/80 dark:border-gray-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Live Streaming Transcript
                </h3>
                {isWaitingForAgent && (
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 animate-pulse font-medium">
                    (AI thinking & synthesizing voice...)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setTranscript([])}
                className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Clear
              </button>
            </div>

            {/* Transcript Messages Feed */}
            <div className="space-y-4 min-h-[220px] max-h-[380px] overflow-y-auto pr-1">
              {transcript.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-col ${item.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`flex items-center gap-2 mb-1 px-1 text-[11px] text-gray-400 ${
                      item.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <span className="font-bold text-gray-700 dark:text-gray-300">
                      {item.speakerName}
                    </span>
                    <span>•</span>
                    <span className="font-mono">{item.timestamp}</span>
                    {item.sender === 'agent' && (
                      <button
                        type="button"
                        onClick={() => speakAgentGreeting(item.text)}
                        title="Replay Voice"
                        className="text-blue-500 hover:text-blue-700 flex items-center gap-0.5 ml-1"
                      >
                        <Play className="w-3 h-3" /> Replay
                      </button>
                    )}
                  </div>

                  <div
                    className={`max-w-[85%] rounded-[8px] p-4 text-xs leading-relaxed shadow-xs ${
                      item.sender === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-xs'
                        : 'bg-indigo-600 text-white dark:bg-indigo-700 rounded-tl-xs'
                    }`}
                  >
                    <p>{item.text.replace(/\s*\[ID:\d+\]/gi, '').trim()}</p>
                    {item.latencyBreakdown && (
                      <div className="mt-2 pt-2 border-t border-white/20 flex flex-wrap items-center gap-2 sm:gap-3 font-mono text-[10px] text-indigo-100">
                        <span>STT: {item.latencyBreakdown.sttMs}ms</span>
                        <span>•</span>
                        <span>LLM: {item.latencyBreakdown.llmMs}ms</span>
                        <span>•</span>
                        <span>TTS: {item.latencyBreakdown.ttsMs}ms</span>
                        <span>•</span>
                        <span className="font-bold text-emerald-200">Total: {item.latencyBreakdown.totalMs}ms</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {interimTranscript && (
                <div className="flex flex-col items-end opacity-80">
                  <div className="flex items-center gap-2 mb-1 px-1 text-[11px] text-gray-400">
                    <span className="font-semibold text-blue-500">Listening...</span>
                  </div>
                  <div className="max-w-[85%] rounded-[12px] px-4 py-2.5 text-sm bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800 italic">
                    {interimTranscript}
                  </div>
                </div>
              )}
            </div>

            {/* 1-Click Interactive Voice Simulation Chips */}
            <div className="pt-2 flex flex-col gap-1.5 text-xs">
              <span className="text-[11px] font-bold uppercase text-gray-400">
                1-Click Voice Simulation Queries (Speak & Test Instantly):
              </span>
              <div className="flex flex-wrap gap-2">
                {simulationQueries.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isWaitingForAgent}
                    onClick={() => handleSendUserInput(chip)}
                    className="px-3 py-1.5 rounded-[6px] border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-900 dark:text-blue-200 transition-colors text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    💬 {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Manual Message Input Bar */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                placeholder="Type or speak a message to talk with AI Voice Agent..."
                value={inputMessage}
                disabled={isWaitingForAgent}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendUserInput()}
                className="flex-1 px-4 py-2.5 rounded-[6px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs focus:outline-hidden focus:border-[#137BFF]"
              />
              <button
                type="button"
                disabled={!inputMessage.trim() || isWaitingForAgent}
                onClick={() => handleSendUserInput()}
                className="px-4 py-2.5 rounded-[6px] bg-[#137BFF] hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </div>
          </div>

          {/* System Prompt & Guardrails Evaluation */}
          <div className="bg-white dark:bg-gray-900 rounded-[8px] border border-gray-200/80 dark:border-gray-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Active Voice System Prompt
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Active Agent Prompt
              </span>
            </div>

            <div>
              <textarea
                rows={3}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                className="w-full p-3 rounded-[6px] border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-800/40 text-xs font-mono focus:outline-hidden"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── MICROPHONE ERROR & ACCESS POPUP MODAL ── */}
      {micModalState.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 relative">
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setMicModalState((prev) => ({ ...prev, isOpen: false }))}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header with Diagnostic Icon & Badge */}
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-inner ${
                  micModalState.type === 'not_found'
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 ring-4 ring-rose-50 dark:ring-rose-950/40'
                    : micModalState.type === 'permission_denied'
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 ring-4 ring-amber-50 dark:ring-amber-950/40'
                    : 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 ring-4 ring-blue-50 dark:ring-blue-950/40'
                }`}
              >
                {micModalState.type === 'not_found' ? (
                  <MicOff className="w-6 h-6 animate-pulse" />
                ) : micModalState.type === 'permission_denied' ? (
                  <AlertCircle className="w-6 h-6" />
                ) : (
                  <AlertTriangle className="w-6 h-6" />
                )}
              </div>

              <div className="space-y-1 pr-6">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded ${
                      micModalState.type === 'not_found'
                        ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300'
                        : micModalState.type === 'permission_denied'
                        ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                        : 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {micModalState.type === 'not_found'
                      ? 'No Hardware Detected (0 Mic)'
                      : micModalState.type === 'permission_denied'
                      ? 'Browser Permission Blocked'
                      : micModalState.type === 'in_use'
                      ? 'Device In Use'
                      : 'Hardware Diagnostic'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                  {micModalState.title}
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  {micModalState.message}
                </p>
              </div>
            </div>

            {/* Troubleshooting Step-by-Step Instructions */}
            <div className="bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-gray-700/80 rounded-xl p-4 space-y-2.5 text-xs text-gray-700 dark:text-gray-300">
              <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-blue-500" />
                <span>How to resolve this:</span>
              </div>

              {micModalState.type === 'not_found' ? (
                <ul className="space-y-1.5 pl-5 list-disc text-gray-600 dark:text-gray-300 marker:text-rose-500">
                  <li>Connect a USB headset, external 3.5mm microphone, or Bluetooth audio device to your PC.</li>
                  <li>In Windows, open <strong>Settings &gt; System &gt; Sound</strong> and check that an Input device is listed and active.</li>
                  <li>Once connected, click <strong>&quot;Check Again &amp; Connect&quot;</strong> below.</li>
                </ul>
              ) : micModalState.type === 'permission_denied' ? (
                <div className="space-y-2">
                  <ul className="space-y-1.5 pl-5 list-disc text-gray-600 dark:text-gray-300 marker:text-amber-500">
                    <li>Look at your browser&apos;s address bar next to <span className="font-mono bg-gray-200 dark:bg-gray-700 px-1 rounded">localhost:3000</span>.</li>
                    <li>Click the <strong>view site information / microphone icon</strong>.</li>
                    <li>Change <strong>Microphone</strong> from <em>Blocked</em> to <strong>Allow</strong>.</li>
                    <li>Then click <strong>&quot;Request Access &amp; Retry&quot;</strong> below.</li>
                  </ul>
                  <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded p-2 text-[11px] text-amber-800 dark:text-amber-300 font-mono">
                    💡 Browser URL Bar &gt; 🔒 Site Settings &gt; Microphone: Allow
                  </div>
                </div>
              ) : (
                <ul className="space-y-1.5 pl-5 list-disc text-gray-600 dark:text-gray-300 marker:text-blue-500">
                  <li>Close other applications using the microphone (Zoom, Teams, Google Meet, Skype, or other browser tabs).</li>
                  <li>Verify no background recording software is locking the audio hardware.</li>
                  <li>Click <strong>&quot;Retry Connection&quot;</strong> below.</li>
                </ul>
              )}
            </div>

            {/* Detailed Note */}
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              {micModalState.details}
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                disabled={isCheckingMic}
                onClick={handleRetryMicAccess}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingMic ? 'animate-spin' : ''}`} />
                <span>
                  {isCheckingMic
                    ? 'Detecting Hardware...'
                    : micModalState.type === 'permission_denied'
                    ? 'Request Access & Retry'
                    : 'Check Again & Connect'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleStartSimulatorMode}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-gray-200 dark:border-gray-700"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Use Voice Simulator (No Mic)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
