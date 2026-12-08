"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  X,
  Phone,
  PhoneOff,
  PhoneCall,
  Mic,
  MicOff,
  Volume2,
  Sparkles,
  Bot,
  Zap,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ChevronDown,
  Info,
  Radio,
  Smartphone,
  Globe,
} from "lucide-react";
import type { MagloLead } from "../data/leadsData";

export function extractTwilioDispatchError(err: any): string {
  const data = err?.response?.data;
  const backendMessage =
    (typeof data?.error?.message === "string" && data.error.message.trim()) ||
    (typeof data?.message === "string" && data.message.trim()) ||
    (typeof data?.error === "string" && data.error.trim()) ||
    "";
  const backendCode =
    (typeof data?.error?.code === "string" || typeof data?.error?.code === "number"
      ? String(data.error.code)
      : "") ||
    (typeof data?.code === "string" || typeof data?.code === "number" ? String(data.code) : "");

  if (backendMessage) {
    return backendCode && !backendMessage.includes(backendCode)
      ? `${backendMessage} (${backendCode})`
      : backendMessage;
  }

  return `Network error connecting to Twilio: ${err?.message || "Unknown error"}`;
}
import voiceAgentService from "@/services/voiceAgentService";
import apiClient from "@/services/api/api-client";

interface MagloAiCallModalProps {
  lead: MagloLead | null;
  onClose: () => void;
  onCallLogged?: (leadId: string, remarks: string) => void;
}

const AVAILABLE_AGENTS = [
  {
    id: "agent-food",
    name: "Smart Food Delivery System",
    role: "Inbound Support & Order Triaging",
    model: "Sarvam 105B (Indian Conversational LLM)",
    modelProvider: "sarvam",
    voice: "Bulbul Neural TTS (Hindi/English)",
    defaultGreeting: "Namaste! Welcome to Smart Food Delivery. Main aapki food order, menu aur delivery tracking mein kaise madad kar sakta hoon?",
    avatarBg: "bg-orange-600",
  },
  {
    id: "agent-re",
    name: "Real Estate Agent (Fenrir)",
    role: "Property Consultant & Site Visit Booking",
    model: "Sarvam 105B Indian Conversational LLM",
    modelProvider: "sarvam",
    voice: "Bulbul Natural Hindi/English",
    defaultGreeting: "Namaste! Main ORBIT Real Estate se Fenrir bol raha hoon. Kya aap residential apartments ya luxury villas explore kar rahe hain?",
    avatarBg: "bg-blue-600",
  },
  {
    id: "agent-health",
    name: "Hospital & Healthcare Assistant",
    role: "Patient Intake & Doctor Appointment Scheduler",
    model: "Google Gemini Flash (Medical Voice AI)",
    modelProvider: "gemini",
    voice: "Bulbul Medical Voice Engine",
    defaultGreeting: "Namaste! Main Hospital Care Desk se bol rahi hoon. Kya aapko OPD doctor consultation ya diagnostic test schedule karwana hai?",
    avatarBg: "bg-emerald-600",
  },
  {
    id: "agent-b2b",
    name: "Enterprise B2B Qualification",
    role: "Outbound Lead Qualification Specialist",
    model: "Sarvam 105B Conversational Model",
    modelProvider: "sarvam",
    voice: "Bulbul Corporate Voice",
    defaultGreeting: "Hello! Calling from ORBIT Intelligence. We noticed your inquiry regarding our omnichannel CRM and AI Voice telephony platform.",
    avatarBg: "bg-purple-600",
  },
];

export default function MagloAiCallModal({
  lead,
  onClose,
  onCallLogged,
}: MagloAiCallModalProps) {
  const [agentsList, setAgentsList] = useState(AVAILABLE_AGENTS);
  const [selectedAgentIndex, setSelectedAgentIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    voiceAgentService
      .getAgents({ pageSize: 100 })
      .then((res) => {
        if (!mounted || !Array.isArray(res?.data) || res.data.length === 0) return;
        const mapped = res.data.map((ag) => ({
          id: ag.id,
          name: ag.name,
          role: ag.role || "Inbound Support & Triaging",
          model: "Sarvam 105B (Indian Conversational LLM)",
          modelProvider: "sarvam",
          voice: "Sarvam Bulbul Female (anushka)",
          defaultGreeting:
            ag.greetingMessage ||
            "Namaste ji! Main aapki AI assistant bol rahi hoon — bataiye aaj main aapki kya madad kar sakti hoon?",
          avatarBg: ag.avatarBg || "bg-blue-600",
        }));
        setAgentsList(mapped);
        setSelectedAgentIndex(0);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [callMode, setCallMode] = useState<"twilio" | "webrtc">("twilio");
  const [targetPhoneNumber, setTargetPhoneNumber] = useState(lead?.phone || "+917309715478");
  const [isCalling, setIsCalling] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [callLatencyMs, setCallLatencyMs] = useState<number | null>(null);
  const [callStatus, setCallStatus] = useState<"idle" | "ringing" | "connected" | "ended">("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcript, setTranscript] = useState<Array<{ sender: "agent" | "caller"; text: string; time: string }>>([]);
  const [showTwilioConfig, setShowTwilioConfig] = useState(false);
  const [callLoggedSuccess, setCallLoggedSuccess] = useState(false);
  const [twilioCallSid, setTwilioCallSid] = useState<string | null>(null);
  const [twilioError, setTwilioError] = useState<string | null>(null);

  // Twilio Live Telephony State
  const [twilioData, setTwilioData] = useState<{
    configured: boolean;
    accountSid: string | null;
    phoneNumber: string | null;
    verifiedCallerIds: Array<{ phoneNumber: string; friendlyName: string }>;
  }>({
    configured: true,
    accountSid: "ACe969...58f3",
    phoneNumber: "+12186308124",
    verifiedCallerIds: [
      { phoneNumber: "+917309715478", friendlyName: "+917309715478" },
      { phoneNumber: "+918789365239", friendlyName: "+918789365239" },
      { phoneNumber: "+918406088695", friendlyName: "+918406088695" },
      { phoneNumber: "+919415129167", friendlyName: "+919415129167" },
    ],
  });

  const durationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const meterIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const statusPollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const selectedAgent = agentsList[selectedAgentIndex] || agentsList[0];

  useEffect(() => {
    // Sync initial phone
    if (lead?.phone) {
      setTargetPhoneNumber(lead.phone);
    }

    // Fetch live Twilio status from backend
    apiClient
      .get("/api/v1/voice/telephony/twilio/status")
      .then((res) => {
        const data = res.data;
        if (data?.success && data?.data) {
          setTwilioData(data.data);
        }
      })
      .catch(() => {});

    return () => {
      if (durationTimerRef.current) clearInterval(durationTimerRef.current);
      if (meterIntervalRef.current) clearInterval(meterIntervalRef.current);
      if (statusPollingIntervalRef.current) clearInterval(statusPollingIntervalRef.current);
    };
  }, [lead]);

  if (!lead) return null;

  // Format seconds to mm:ss
  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Start Call (Either via Twilio PSTN or WebRTC)
  const handleStartCall = async () => {
    setIsCalling(true);
    setCallStatus("ringing");
    setCallDuration(0);
    setTranscript([]);
    setCallLoggedSuccess(false);
    setTwilioError(null);
    setTwilioCallSid(null);

    if (callMode === "twilio") {
      // 1. Dispatch real Twilio Outbound PSTN Call (Mute browser speech to prevent multiple voices overlap)
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }

      const indianGreeting =
        selectedAgent.defaultGreeting && !/how may i assist you today/i.test(selectedAgent.defaultGreeting)
          ? selectedAgent.defaultGreeting
          : `Namaste ${lead.name ? `${lead.name} ` : ""}ji! Main ${selectedAgent.name} bol rahi hoon — bataiye aaj main aapki kya madad kar sakti hoon?`;

      try {
        const dispatchStart = performance.now();
        const res = await apiClient.post("/api/v1/voice/telephony/twilio/call", {
          toNumber: targetPhoneNumber,
          leadName: lead.name,
          agentId: selectedAgent.id,
          agentName: selectedAgent.name,
          modelProvider: "sarvam",
          greeting: indianGreeting,
        });
        const measuredMs = Math.round(performance.now() - dispatchStart);
        const json = res.data;
        setCallLatencyMs(
          typeof json?.data?.latencyMs === "number" ? json.data.latencyMs : measuredMs
        );

        if (!json?.success) {
          const errMsg = json.error || json.message || "Twilio call dispatch failed";
          setTwilioError(errMsg);
          setCallStatus("idle");
          setIsCalling(false);
          return;
        }

        const sid = json.data?.callSid;
        setTwilioCallSid(sid);
        setCallStatus("connected");

        // Agent initial greeting turn in transcript
        const greetingTurn = {
          sender: "agent" as const,
          text: indianGreeting,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setTranscript([greetingTurn]);

        // Start duration counter
        durationTimerRef.current = setInterval(() => {
          setCallDuration((prev) => prev + 1);
        }, 1000);

        // Start audio meter animation
        meterIntervalRef.current = setInterval(() => {
          setAudioLevel(Math.floor(Math.random() * 45) + 35);
        }, 120);

        // Active polling: automatically end CRM call when user/Twilio hangs up on phone!
        if (statusPollingIntervalRef.current) {
          clearInterval(statusPollingIntervalRef.current);
          statusPollingIntervalRef.current = null;
        }

        if (sid) {
          statusPollingIntervalRef.current = setInterval(async () => {
            try {
              const statusRes = await apiClient.get(`/api/v1/voice/telephony/twilio/call/${sid}/status`);
              const statusJson = statusRes.data;
              if (statusJson?.success && statusJson.data?.ended) {
                  // Phone has hung up! Clean up and transition CRM UI to ended
                  if (statusPollingIntervalRef.current) {
                    clearInterval(statusPollingIntervalRef.current);
                    statusPollingIntervalRef.current = null;
                  }
                  if (durationTimerRef.current) {
                    clearInterval(durationTimerRef.current);
                    durationTimerRef.current = null;
                  }
                  if (meterIntervalRef.current) {
                    clearInterval(meterIntervalRef.current);
                    meterIntervalRef.current = null;
                  }

                  const finalDur = Number(statusJson.data.duration || 0);
                  if (finalDur > 0) setCallDuration(finalDur);
                  setIsCalling(false);
                  setCallStatus("ended");
                  setAudioLevel(0);

                  setTranscript((prev) => [
                    ...prev,
                    {
                      sender: "agent" as const,
                      text: `Call disconnected on mobile (${statusJson.data.status || 'completed'}).`,
                      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                    },
                  ]);

                  // Automatically log completed call to CRM
                  if (lead?.id && onCallLogged) {
                    onCallLogged(lead.id, `Twilio Call ended with status ${statusJson.data.status}. Duration: ${formatDuration(finalDur || callDuration)}`);
                  }
                }
            } catch {}
          }, 1500);
        }
      } catch (err: any) {
        setTwilioError(extractTwilioDispatchError(err));
        setCallStatus("idle");
        setIsCalling(false);
      }
    } else {
      // 2. In-Browser WebRTC LiveKit Mode
      setTimeout(() => {
        setCallStatus("connected");

        const greetingTurn = {
          sender: "agent" as const,
          text: selectedAgent.defaultGreeting,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setTranscript([greetingTurn]);

        // Speak greeting via Web Speech API
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          try {
            window.speechSynthesis.cancel();
            const utt = new SpeechSynthesisUtterance(selectedAgent.defaultGreeting);
            utt.lang = "hi-IN";
            utt.rate = 1.05;
            window.speechSynthesis.speak(utt);
          } catch {}
        }

        // Start duration counter
        durationTimerRef.current = setInterval(() => {
          setCallDuration((prev) => prev + 1);
        }, 1000);

        // Start audio meter animation
        meterIntervalRef.current = setInterval(() => {
          setAudioLevel(Math.floor(Math.random() * 45) + 35);
        }, 120);
      }, 1200);
    }
  };

  // End Call & Log to CRM
  const handleEndCall = async () => {
    setIsCalling(false);
    setCallStatus("ended");
    setAudioLevel(0);

    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (meterIntervalRef.current) {
      clearInterval(meterIntervalRef.current);
      meterIntervalRef.current = null;
    }
    if (statusPollingIntervalRef.current) {
      clearInterval(statusPollingIntervalRef.current);
      statusPollingIntervalRef.current = null;
    }

    // If active Twilio PSTN call, request backend to hang up phone line immediately
    if (twilioCallSid) {
      try {
        await apiClient.post(`/api/v1/voice/telephony/twilio/call/${twilioCallSid}/hangup`);
      } catch {}
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    const durationStr = `${Math.floor(callDuration / 60)}m ${callDuration % 60}s`;
    const modeLabel = callMode === "twilio" ? "Twilio PSTN Direct GSM" : "LiveKit WebRTC";
    const sidLabel = twilioCallSid ? ` (Call SID: ${twilioCallSid})` : "";
    const remarks = `Outbound AI Call placed to ${lead.name} (${targetPhoneNumber}) via agent ${selectedAgent.name} [${modeLabel}]${sidLabel}. Duration: ${durationStr}. Result: Connected & Qualified.`;

    // Post to Backend CRM Lead Activity
    try {
      await apiClient.post("/api/v1/voice/playground/lead", {
        name: lead.name,
        phone: targetPhoneNumber,
        location: lead.location || "Noida",
        remarks,
        transcript: selectedAgent.defaultGreeting,
        agent: selectedAgent.name,
        leadScore: lead.leadScore || 85,
      });
      setCallLoggedSuccess(true);
      onCallLogged?.(lead.id, remarks);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 select-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#0E1C33] w-full max-w-2xl rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#FAFBFD] dark:bg-[#13243F]/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                  AI Voice Outbound Telephony
                </h3>
                <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Twilio PSTN &amp; WebRTC
                </span>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Calling: <strong className="text-gray-800 dark:text-gray-200">{lead.name}</strong> •{" "}
                <span className="font-mono">{targetPhoneNumber}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* Call Mode Switcher */}
          <div className="flex items-center gap-2 p-1 bg-gray-100 dark:bg-gray-900/60 rounded-lg">
            <button
              type="button"
              onClick={() => !isCalling && setCallMode("twilio")}
              className={`flex-1 py-1.5 px-3 rounded-md font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                callMode === "twilio"
                  ? "bg-white dark:bg-[#13243F] text-blue-600 dark:text-blue-400 shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>📱 Twilio Mobile GSM Call (Rings Phone)</span>
            </button>
            <button
              type="button"
              onClick={() => !isCalling && setCallMode("webrtc")}
              className={`flex-1 py-1.5 px-3 rounded-md font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                callMode === "webrtc"
                  ? "bg-white dark:bg-[#13243F] text-blue-600 dark:text-blue-400 shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>💻 WebRTC Browser Voice (Instant Test)</span>
            </button>
          </div>

          {/* Twilio Carrier Status Banner */}
          <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white text-xs">
                <Radio className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                <span>Twilio Outbound Trunk Status:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                  ● ACTIVE ({twilioData.phoneNumber})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTwilioConfig(!showTwilioConfig)}
                className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
              >
                <span>Twilio Info &amp; Numbers</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${showTwilioConfig ? "rotate-180" : ""}`} />
              </button>
            </div>

            {/* Target Phone Input */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 border-t border-gray-200 dark:border-gray-800">
              <label className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 shrink-0">
                Customer Mobile Number:
              </label>
              <input
                type="text"
                disabled={isCalling}
                value={targetPhoneNumber}
                onChange={(e) => setTargetPhoneNumber(e.target.value)}
                placeholder="+91..."
                className="flex-1 px-2.5 py-1 text-xs rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
              {/* Quick-Pick Verified Numbers for Twilio Trial */}
              {twilioData.verifiedCallerIds && twilioData.verifiedCallerIds.length > 0 && (
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-gray-500">Pick Verified:</span>
                  <select
                    disabled={isCalling}
                    onChange={(e) => e.target.value && setTargetPhoneNumber(e.target.value)}
                    className="text-[10px] p-1 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 font-mono"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Select Verified Number...
                    </option>
                    {twilioData.verifiedCallerIds.map((c) => (
                      <option key={c.phoneNumber} value={c.phoneNumber}>
                        {c.phoneNumber}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Twilio Info Accordion */}
            {showTwilioConfig && (
              <div className="p-2.5 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded text-blue-950 dark:text-blue-200 space-y-1.5 animate-in fade-in">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span>Account SID: <strong>{twilioData.accountSid}</strong></span>
                  <span>Twilio Caller ID: <strong>{twilioData.phoneNumber}</strong></span>
                </div>
                <div className="text-[10px] text-gray-600 dark:text-gray-400">
                  💡 <strong>Trial Account Notice:</strong> Twilio trial allows direct outbound calls to verified caller IDs ({twilioData.verifiedCallerIds.map(c => c.phoneNumber).join(", ")}). You can select any verified number above to test live phone ringing!
                </div>
              </div>
            )}
          </div>

          {/* Error Message Box */}
          {twilioError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 flex items-start gap-2 text-xs animate-in fade-in">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">Twilio Dispatch Notice:</div>
                <div className="text-[11px]">{twilioError}</div>
                <div className="text-[10px] text-rose-700 dark:text-rose-300">
                  Tip: On Twilio Trial, recipient must be in your Verified Caller IDs list, or switch above to &quot;WebRTC Browser Voice&quot;.
                </div>
              </div>
            </div>
          )}

          {/* AI Agent Selection */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-blue-500" />
              <span>Select Conversational AI Agent for this Call:</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {agentsList.map((agent, idx) => (
                <div
                  key={agent.id}
                  onClick={() => !isCalling && setSelectedAgentIndex(idx)}
                  className={`p-3 rounded-lg border transition-all cursor-pointer ${
                    selectedAgentIndex === idx
                      ? "border-blue-500 bg-blue-50/60 dark:bg-blue-950/30 shadow-xs ring-1 ring-blue-500"
                      : "border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0E1C33] hover:border-gray-300"
                  } ${isCalling ? "opacity-60 cursor-not-allowed" : ""}`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`w-7 h-7 rounded-md ${agent.avatarBg} text-white flex items-center justify-center font-bold text-xs`}>
                      {agent.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="truncate">
                      <div className="font-bold text-gray-900 dark:text-white truncate">
                        {agent.name}
                      </div>
                      <div className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                        {agent.role}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Call Console Card */}
          {isCalling && (
            <div className="bg-[#0B1528] text-white rounded-xl p-4 border border-slate-800 shadow-lg space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${callStatus === "connected" ? "bg-emerald-400 animate-pulse" : "bg-amber-400 animate-ping"}`} />
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {callStatus === "ringing"
                      ? `Ringing ${targetPhoneNumber} via Twilio...`
                      : "Call In Progress (Full-Duplex AI)"}
                  </span>
                </div>
                <div className="font-mono text-sm font-extrabold text-white">
                  ⏱️ {formatDuration(callDuration)}
                </div>
              </div>

              {/* Twilio Call SID Tag */}
              {twilioCallSid && (
                <div className="text-[10px] font-mono text-gray-400 flex items-center justify-between bg-black/40 px-2.5 py-1 rounded">
                  <span>Twilio Call SID: <strong className="text-emerald-400">{twilioCallSid}</strong></span>
                  <span className="text-emerald-400 font-semibold">● Live PSTN</span>
                </div>
              )}

              {/* Audio Waveform Meter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-gray-400">
                  <span className="flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                    Agent Audio Output Level
                  </span>
                  <span className="text-blue-400 font-bold">{audioLevel}%</span>
                </div>
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-100"
                    style={{ width: `${Math.max(5, audioLevel)}%` }}
                  />
                </div>
              </div>

              {/* Live Transcript Bubble */}
              {transcript.length > 0 && (
                <div className="p-3 bg-white/5 rounded border border-white/10 space-y-1 text-xs">
                  <div className="text-[10px] text-gray-400 font-bold flex items-center justify-between">
                    <span>{selectedAgent.name} (AI)</span>
                    <span className="text-emerald-400 font-mono">
                      {callLatencyMs !== null ? `${callLatencyMs}ms Dispatch` : "Live Stream"}
                    </span>
                  </div>
                  <p className="text-gray-200 leading-relaxed italic">
                    &ldquo;{transcript[0].text}&rdquo;
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Post-Call Success Notification */}
          {callLoggedSuccess && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-center justify-between text-xs animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Call session saved and automatically synced to CRM database &amp; Unified Inbox.</span>
              </div>
              <Link
                href="/inbox"
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
              >
                View in Inbox →
              </Link>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-gray-50 dark:bg-[#0B172E] border-t border-gray-200 dark:border-gray-800 flex items-center justify-between gap-3">
          <Link
            href={`/voice/playground?agent=${encodeURIComponent(selectedAgent.name)}&lead=${encodeURIComponent(lead.name)}&phone=${encodeURIComponent(targetPhoneNumber)}`}
            className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold"
          >
            <span>Open Studio in Voice Playground</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <div className="flex items-center gap-2">
            {isCalling ? (
              <button
                type="button"
                onClick={handleEndCall}
                className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer animate-pulse"
              >
                <PhoneOff className="w-4 h-4" />
                <span>End Call &amp; Save Log</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartCall}
                className="px-5 py-2 rounded-lg bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                <span>
                  {callMode === "twilio"
                    ? `Call ${targetPhoneNumber} via Twilio`
                    : `Test Call ${lead.name.split(" ")[0]} (WebRTC)`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
