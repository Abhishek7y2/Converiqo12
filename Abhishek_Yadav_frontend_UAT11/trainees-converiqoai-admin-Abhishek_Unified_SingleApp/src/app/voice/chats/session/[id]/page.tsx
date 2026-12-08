"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronDown,
  Repeat,
  Wrench,
  CheckCircle2,
  Paperclip,
  Camera,
  Mic,
  Send,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Download,
  Share2,
  Sparkles,
  Bot,
  User,
  Copy,
  Check,
  RotateCcw
} from "lucide-react";
import voiceAgentService from "@/services/voiceAgentService";

interface DialogueMessage {
  id: string;
  sender: "agent" | "user";
  text: string;
  time: string;
  audioDuration?: string;
  toolCalls?: string[];
}

const INITIAL_TRANSCRIPT: DialogueMessage[] = [
  {
    id: "m-1",
    sender: "user",
    text: "hi",
    time: "06:09 PM",
    audioDuration: "0:02"
  },
  {
    id: "m-2",
    sender: "agent",
    text: "Namaste Mister Ajay, mai Riya JP Greens se baat kr rhi hoon. Kya aap 2 minute baat kr sakte hain?",
    time: "06:09 PM",
    audioDuration: "0:06"
  },
  {
    id: "m-3",
    sender: "agent",
    text: "Hi",
    time: "06:09 PM",
    audioDuration: "0:01"
  },
  {
    id: "m-4",
    sender: "user",
    text: "Hi",
    time: "06:09 PM",
    audioDuration: "0:01"
  },
  {
    id: "m-5",
    sender: "agent",
    text: "Namaste Mister Ajay, mai Riya JP Greens se baat kr rhi hoon. Kya aap 2 minute baat kr sakte hain?",
    time: "06:09 PM",
    audioDuration: "0:06"
  },
  {
    id: "m-6",
    sender: "user",
    text: "जी, बताइए।",
    time: "06:09 PM",
    audioDuration: "0:03"
  },
  {
    id: "m-7",
    sender: "agent",
    text: "Thank you Mister Ajay. Aap apartments dekh rhe hain ya duplex houses?",
    time: "06:09 PM",
    audioDuration: "0:05"
  },
  {
    id: "m-8",
    sender: "user",
    text: "मैं यहां अपार्टमेंट देख रहा हूं।",
    time: "06:09 PM",
    audioDuration: "0:04"
  },
  {
    id: "m-9",
    sender: "agent",
    text: "Samajh gayi. Aapka budget kitna soch rakha hai?",
    time: "06:09 PM",
    audioDuration: "0:04"
  },
  {
    id: "m-10",
    sender: "user",
    text: "Yeah, around Rs 80 lakhs.",
    time: "06:09 PM",
    audioDuration: "0:03"
  },
  {
    id: "m-11",
    sender: "agent",
    text: "Theek hai. Aap ye investment ke liye le rhe hain ya khud rehne ke liye?",
    time: "06:09 PM",
    audioDuration: "0:05"
  },
  {
    id: "m-12",
    sender: "user",
    text: "यार मैं यह इन्वेस्टमेंट परपस से तो नहीं मैं खुद रहने के लिए देख रहा हूं।",
    time: "06:09 PM",
    audioDuration: "0:06"
  },
  {
    id: "m-13",
    sender: "agent",
    text: "Aur aapko kitne BHK chahiye, 2, 2.5 ya 3 BHK?",
    time: "06:09 PM",
    audioDuration: "0:04"
  },
  {
    id: "m-14",
    sender: "user",
    text: "Yeah, 2.5 would be good for me.",
    time: "06:09 PM",
    audioDuration: "0:03"
  },
  {
    id: "m-15",
    sender: "agent",
    text: "Aur aapko ready to move in chahiye ya under construction bhi chalega?",
    time: "06:09 PM",
    audioDuration: "0:05"
  },
  {
    id: "m-16",
    sender: "user",
    text: "Yeah, but I'm trying to immediately shift hone ke liye dekh raha hun. So, ready to move in would be much better.",
    time: "06:09 PM",
    audioDuration: "0:07"
  },
  {
    id: "m-17",
    sender: "agent",
    text: "Thank you Mister Ajay, ek second, mai note kr leti hoon. Aapke liye JP Greens ka Wish Town Enclave bilkul sahi rahega. Yahan 2, 2.5 aur 3 BHK lavish apartments hain, saath mein servant room bhi milta hai. Luxurious facilities hain, jaise Sports Club, multiple community halls, bahut saari greenery, 15 feet ki road ke saath pathway, aur multiple level ka underground parking. Kya aap ek site visit karna chahenge? Aapko kaunsa din aur time slot suit karega?",
    time: "06:09 PM",
    audioDuration: "0:14"
  },
  {
    id: "m-18",
    sender: "user",
    text: "Yar aap Sunday ka book kar lo evening time around 5:00-6:00 p.m.",
    time: "06:09 PM",
    audioDuration: "0:05"
  },
  {
    id: "m-19",
    sender: "agent",
    text: "Perfect Mister Ajay, mai aapka Sunday 5 PM book kr leti hoon. Mr. Sameer Kumar aapko aapka dream apartment dhundhne mein help karenge. Aur Vo jaldi hi aapse connect karenge. Thank you, aapka din achha",
    time: "06:09 PM",
    audioDuration: "0:09"
  },
  {
    id: "m-20",
    sender: "user",
    text: "रेट आप संडे इवनिंग 5:00 6:00 p.m. के अराउंड बुक कर लो।",
    time: "06:09 PM",
    audioDuration: "0:05"
  },
  {
    id: "m-21",
    sender: "agent",
    text: "Perfect Mister Ajay, mai aapka Sunday 5 PM book kr leti hoon. Mr. Sameer Kumar aapko aapka dream apartment dhundhne mein help karenge. Aur Vo jaldi hi aapse connect karenge. Thank you, aapka din achha rahe.",
    time: "06:09 PM",
    audioDuration: "0:09"
  },
  {
    id: "m-22",
    sender: "user",
    text: "Thank you. क्या आप एक साइट विजिट करना चाहेंगे? आपको कौन सा दिन और टाइम स्लॉट सूट करेगा?",
    time: "06:09 PM",
    audioDuration: "0:06"
  },
  {
    id: "m-23",
    sender: "agent",
    text: "Perfect Mister Ajay, mai aapka Sunday 5 PM book kr leti hoon. Mr. Sameer Kumar aapko aapka dream apartment dhundhne",
    time: "06:09 PM",
    audioDuration: "0:07"
  }
];

export default function VoiceChatSessionPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const sessionId = (params?.id as string) || "8c7f6603-293f-4d31-80f6-2b054bc09034";
  const initialPrompt = searchParams.get("prompt");

  const [messages, setMessages] = useState<DialogueMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [showVoiceSimModal, setShowVoiceSimModal] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [status, setStatus] = useState<"Idle" | "Listening" | "Speaking">("Idle");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const speakText = (text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "hi-IN";
        utterance.rate = 1.0;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Speech synthesis fallback
      }
    }
  };

  const startVoiceDictation = async () => {
    setMicError(null);

    // 0. Pre-check if any physical audio input device exists to avoid browser NotFoundError
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasAudioInput = devices.some((d) => d.kind === "audioinput");
        if (!hasAudioInput) {
          setShowVoiceSimModal(true);
          setMicError("No physical microphone hardware detected on this PC. Voice prompt chips are active below.");
          setIsRecording(false);
          setStatus("Idle");
          return;
        }
      } catch {
        // Enumerate failed, proceed safely
      }
    }

    // 1. Check if browser supports Web Speech Recognition
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = navigator.language || "hi-IN";

        recognition.onresult = (event: any) => {
          let liveTranscript = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            liveTranscript += event.results[i][0].transcript;
          }
          if (liveTranscript.trim()) {
            setInputText(liveTranscript.trim());
          }
        };

        recognition.onerror = (event: any) => {
          // Suppress console error to avoid Next.js dev overlay popups
          if (event.error === "audio-capture" || event.error === "not-allowed") {
            setShowVoiceSimModal(true);
            setMicError("Hardware microphone not found or not connected to this PC. Please select a quick voice query below.");
            stopVoiceDictation();
          }
        };

        recognition.start();
        recognitionRef.current = recognition;
        setIsRecording(true);
        setStatus("Listening");
        return;
      } catch {
        // Direct speech recognition failed, proceed to media stream check
      }
    }

    // 2. Hardware media stream check with safe error absorption
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setShowVoiceSimModal(true);
        setMicError("Microphone input is not supported in this browser. You can use the quick voice chips below.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setIsRecording(true);
      setStatus("Listening");
    } catch (err: any) {
      setIsRecording(false);
      setStatus("Idle");
      setShowVoiceSimModal(true);

      const errName = err?.name || "";
      const errMsg = err?.message || "";

      if (
        errName === "NotFoundError" ||
        errName === "DevicesNotFoundError" ||
        errMsg.toLowerCase().includes("not found")
      ) {
        setMicError("No microphone hardware detected on this PC. You can use the simulated voice prompts below.");
      } else if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setMicError("Microphone permission was denied. Please allow microphone in your browser bar.");
      } else {
        setMicError("Could not access microphone hardware. You can use the simulated voice prompts below.");
      }
    }
  };

  const stopVoiceDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
    setStatus("Idle");
  };

  const handleToggleMic = () => {
    if (isRecording) {
      stopVoiceDictation();
    } else {
      startVoiceDictation();
    }
  };

  useEffect(() => {
    return () => {
      stopVoiceDictation();
    };
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    let mounted = true;
    voiceAgentService
      .getSessionDetails(sessionId)
      .then((res: any) => {
        const session = res?.data || res;
        const turns = session?.transcript;
        if (!mounted || !Array.isArray(turns) || turns.length === 0) return;
        setMessages(
          turns.map((t: any, idx: number) => ({
            id: t.id || `turn-${idx + 1}`,
            sender: t.speaker === "caller" || t.sender === "user" ? "user" : "agent",
            text: String(t.text || ""),
            time: t.timestamp || "—",
            audioDuration: "0:05",
          }))
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [sessionId]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      const newMsg: DialogueMessage = {
        id: `user-${Date.now()}`,
        sender: "user",
        text: initialPrompt,
        time: "Just now",
        audioDuration: "0:03"
      };
      setMessages((prev) => [...prev, newMsg]);

      setTimeout(() => {
        const agentReply: DialogueMessage = {
          id: `agent-${Date.now()}`,
          sender: "agent",
          text: `Namaste, maine aapka query receive kar liya hai. Mai JP Greens customer service team se live connect kar rahi hoon. Ek second hold kijiye.`,
          time: "Just now",
          audioDuration: "0:06"
        };
        setMessages((prev) => [...prev, agentReply]);
      }, 900);
    }
  }, [initialPrompt]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendQueryDirectly = (userText: string) => {
    if (!userText.trim()) return;
    if (isRecording) {
      stopVoiceDictation();
    }
    setShowVoiceSimModal(false);
    setMicError(null);

    const newMsg: DialogueMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: userText,
      time: "Just now",
      audioDuration: "0:04"
    };

    setMessages((prev) => [...prev, newMsg]);
    setStatus("Speaking");

    void (async () => {
      try {
        const history = messages.slice(-8).map((m) => ({
          role: (m.sender === "user" ? "user" : "assistant") as "user" | "assistant",
          content: m.text,
        }));
        const res = await voiceAgentService.sendVoiceChatMessage({
          message: userText,
          sessionId: String(params?.id || "session"),
          history,
        });
        const replyText = res.reply || res.spokenReply || "I could not generate a response right now.";
        const agentReply: DialogueMessage = {
          id: `agent-${Date.now()}`,
          sender: "agent",
          text: replyText,
          time: "Just now",
          audioDuration: "0:05",
          toolCalls: res.toolCalls,
        };
        setMessages((prev) => [...prev, agentReply]);
        speakText(replyText);
      } catch (err) {
        console.error("Voice chat message failed:", err);
        setMessages((prev) => [
          ...prev,
          {
            id: `agent-err-${Date.now()}`,
            sender: "agent",
            text: "Sorry, I encountered an error contacting the knowledge orchestrator.",
            time: "Just now",
          },
        ]);
      } finally {
        setStatus("Idle");
      }
    })();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecording) {
      stopVoiceDictation();
    }
    if (!inputText.trim()) return;

    const userText = inputText.trim();
    setInputText("");

    const newMsg: DialogueMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: userText,
      time: "Just now",
      audioDuration: "0:04"
    };

    const nextMessages = [...messages, newMsg];
    setMessages(nextMessages);
    setStatus("Speaking");

    try {
      const history = messages.slice(-8).map((m) => ({
        role: (m.sender === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.text,
      }));
      const res = await voiceAgentService.sendVoiceChatMessage({
        message: userText,
        sessionId: String(params?.id || "session"),
        history,
      });
      const replyText = res.reply || res.spokenReply || "I could not generate a response right now.";
      const agentReply: DialogueMessage = {
        id: `agent-${Date.now()}`,
        sender: "agent",
        text: replyText,
        time: "Just now",
        audioDuration: "0:05",
        toolCalls: res.toolCalls,
      };
      setMessages((prev) => [...prev, agentReply]);
      speakText(replyText);
    } catch (err) {
      console.error("Voice chat message failed:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `agent-err-${Date.now()}`,
          sender: "agent",
          text: "Sorry, I encountered an error contacting the knowledge orchestrator.",
          time: "Just now",
        },
      ]);
    } finally {
      setStatus("Idle");
    }
  };

  const togglePlayAudio = (id: string, text?: string) => {
    if (playingId === id) {
      setPlayingId(null);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } else {
      setPlayingId(id);
      if (text) {
        speakText(text);
      }
      setTimeout(() => {
        setPlayingId(null);
      }, 3500);
    }
  };

  const copyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex flex-col bg-slate-50 dark:bg-[#070F1E] text-slate-800 dark:text-slate-100 relative">
      {/* Background Doodle Simulation */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.04]"
        style={{
          backgroundImage: `radial-gradient(#6366f1 1px, transparent 1px), radial-gradient(#0ea5e9 1px, transparent 1px)`,
          backgroundSize: "36px 36px",
          backgroundPosition: "0 0, 18px 18px"
        }}
      />

      {/* Top Session Header - Exactly matches screenshot */}
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#0E1C33]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href="/voice/chats"
            className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Back to Chats"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                Real Estate Agent
              </h2>
              <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 font-normal">
                #48C09034
              </span>
            </div>
          </div>

          {/* Status Badges Group */}
          <div className="hidden sm:flex items-center gap-1.5 ml-2">
            {/* Idle pill */}
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span>{status}</span>
            </span>

            {/* TURNS */}
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              <Repeat className="w-3 h-3 text-slate-400" />
              <span>TURNS {messages.length}</span>
            </span>

            {/* TOOLS */}
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              <Wrench className="w-3 h-3 text-slate-400" />
              <span>TOOLS 0</span>
            </span>

            {/* Completed */}
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              <span>Completed</span>
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMessages(INITIAL_TRANSCRIPT)}
            className="p-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center gap-1"
            title="Reset to initial screenshot session"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
          <button
            onClick={() => {
              const fullText = messages.map((m) => `[${m.time}] ${m.sender.toUpperCase()}: ${m.text}`).join("\n\n");
              const blob = new Blob([fullText], { type: "text/plain" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `voice-session-${sessionId.slice(0, 8)}.txt`;
              a.click();
            }}
            className="p-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center gap-1"
            title="Export full transcript"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Export</span>
          </button>
        </div>
      </header>

      {/* Main Dialogue Stream Container */}
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-3 sm:px-6 py-6 pb-28 flex flex-col gap-4">
        {messages.map((msg) => {
          const isAgent = msg.sender === "agent";
          const isPlaying = playingId === msg.id;

          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 sm:gap-3 transition duration-200 ${
                isAgent ? "justify-start" : "justify-end"
              }`}
            >
              {/* Agent Avatar */}
              {isAgent && (
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-sky-400 to-indigo-600 flex items-center justify-center text-white shadow-xs shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              {/* Message Bubble Card */}
              <div
                className={`relative group max-w-[85%] sm:max-w-[75%] rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed transition ${
                  isAgent
                    ? "bg-white dark:bg-[#11213D] border border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-100 shadow-sm rounded-tl-xs"
                    : "bg-[#4338ca] dark:bg-[#4f46e5] text-white shadow-md shadow-indigo-600/10 rounded-tr-xs"
                }`}
              >
                {/* Agent Header Tag */}
                {isAgent && (
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Agent
                    </span>
                    <div className="opacity-0 group-hover:opacity-100 transition flex items-center gap-1.5">
                      <button
                        onClick={() => togglePlayAudio(msg.id, msg.text)}
                        className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                        title="Simulate Voice Playback"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5 text-indigo-600 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => copyMessage(msg.id, msg.text)}
                        className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                        title="Copy text"
                      >
                        {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {/* Message Text */}
                <p className="whitespace-pre-wrap">{msg.text}</p>

                {/* Footer Time & Audio bar */}
                <div
                  className={`mt-2 flex items-center justify-between text-[10px] ${
                    isAgent ? "text-slate-400 dark:text-slate-500" : "text-indigo-200"
                  }`}
                >
                  <span className="font-mono">{msg.time}</span>
                  {msg.audioDuration && (
                    <button
                      onClick={() => togglePlayAudio(msg.id)}
                      className={`inline-flex items-center gap-1 font-mono hover:underline ${
                        isPlaying ? "font-bold text-indigo-500 dark:text-indigo-300" : ""
                      }`}
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{isPlaying ? "Playing..." : msg.audioDuration}</span>
                    </button>
                  )}
                </div>

                {/* Dropdown Chevron for expandable card details (as seen in screenshot) */}
                {isAgent && (
                  <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-white dark:bg-[#11213D] border border-slate-200 dark:border-slate-700 rounded-full p-0.5 shadow-xs text-slate-400 hover:text-slate-600 transition cursor-pointer">
                    <ChevronDown className="w-3 h-3" />
                  </div>
                )}
              </div>

              {/* User Avatar */}
              {!isAgent && (
                <div className="w-8 h-8 rounded-full bg-indigo-700 text-white flex items-center justify-center text-xs font-semibold shadow-xs shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </main>

      {/* Microphone Notice / Voice Simulation Modal */}
      {showVoiceSimModal && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 max-w-xl w-full px-4 animate-in fade-in slide-in-from-bottom-2">
          <div className="bg-white dark:bg-[#11213D] border border-indigo-200 dark:border-indigo-800 text-slate-800 dark:text-slate-100 text-xs p-3.5 rounded-2xl shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold">
                <Sparkles className="w-4 h-4" />
                <span>Microphone Hardware Not Detected — Voice Query Chips</span>
              </div>
              <button
                type="button"
                onClick={() => setShowVoiceSimModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold px-1.5 py-0.5 rounded text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Aapke computer me 3.5mm mic ya USB headset connected nahi hai. Earphone plug karein ya neeche kisi bhi query par click karke voice test karein:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {[
                "Ji, mujhe 2.5 BHK apartments ke floor plans aur pricing bataiye.",
                "Sunday evening 5:00 PM site visit schedule kar dijiye.",
                "Kya is project me power backup aur covered car parking hai?",
                "Bank loan approval aur down payment scheme kya hai?"
              ].map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    sendQueryDirectly(chip);
                  }}
                  className="px-2.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900 border border-indigo-200 dark:border-indigo-800 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 text-left transition flex items-start gap-1.5"
                >
                  <span className="text-base leading-none">🎙️</span>
                  <span>{chip}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Input Bar - Matches screenshot bottom */}
      <div className="fixed bottom-3 left-0 right-0 z-30 px-3 flex justify-center pointer-events-none">
        <form
          onSubmit={handleSendMessage}
          className={`pointer-events-auto w-full max-w-3xl bg-white dark:bg-[#11213D] border shadow-2xl rounded-full px-3 py-2 sm:px-4 sm:py-2.5 flex items-center gap-2 sm:gap-3 transition-all ${
            isRecording
              ? "border-rose-400 ring-2 ring-rose-400/40 shadow-rose-500/10"
              : "border-slate-200 dark:border-slate-700/80 shadow-indigo-600/10 focus-within:ring-2 focus-within:ring-indigo-500/50"
          }`}
        >
          <button
            type="button"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Attach property documents / files"
          >
            <Paperclip className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={isRecording ? "Listening to your voice... Speak now" : "How can I help you today?"}
            className={`flex-1 bg-transparent border-none outline-none text-xs sm:text-sm font-normal px-1 transition-colors ${
              isRecording
                ? "text-rose-600 dark:text-rose-300 placeholder-rose-400 animate-pulse font-medium"
                : "text-slate-800 dark:text-slate-100 placeholder-slate-400"
            }`}
          />

          <button
            type="button"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition hidden sm:inline-flex"
            title="Visual input"
          >
            <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={handleToggleMic}
            className={`p-2 rounded-full transition-all cursor-pointer ${
              isRecording
                ? "bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/50 scale-105"
                : "text-rose-500 hover:text-rose-600 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60"
            }`}
            title={isRecording ? "Listening... Click to stop" : "Click to speak with microphone"}
          >
            <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="submit"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-md active:scale-95 transition"
            title="Send Message"
          >
            <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
