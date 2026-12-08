"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Search,
  Filter,
  Send,
  Paperclip,
  CheckCheck,
  Bot,
  User,
  Phone,
  PhoneCall,
  Clock,
  Tag,
  Folder,
  ChevronDown,
  ChevronRight,
  MoreVertical,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Plus,
  RefreshCw,
  Sparkles,
  Inbox as InboxIcon,
  Archive,
  Layers,
  FileText,
  UserCheck,
  Smartphone,
  Globe,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import {
  inboxService,
  BackendInboxConversation,
  BackendInboxActivity,
  InboxCitation,
} from "@/services/inboxService";

interface Message {
  id: string;
  sender: "customer" | "bot" | "agent";
  senderName: string;
  text: string;
  timestamp: string;
  status: "sent" | "delivered" | "read";
  citations?: InboxCitation[];
}

interface Conversation {
  id: string;
  name: string;
  phone: string;
  email?: string;
  channel: "WhatsApp" | "Web Chat" | "Instagram" | "Voice Call";
  backendChannel?: string;
  channelConversationId?: string | null;
  channelNumber: string;
  folder: "All" | "Unread" | "Unassigned" | "Assigned to Me" | "Bot Handled";
  campaign: string;
  lastMessage: string;
  lastTimestamp: string;
  unreadCount: number;
  assignedAgent: string | null;
  isBotHandled: boolean;
  leadId: string;
  tags: string[];
  disposition: string;
  audioDuration?: string;
  messages: Message[];
}

function mapChannelToUi(channel: string): Conversation["channel"] {
  const upper = String(channel || "").toUpperCase();
  if (upper === "CALL") return "Voice Call";
  if (upper === "WHATSAPP") return "WhatsApp";
  if (upper === "INSTAGRAM") return "Instagram";
  return "Web Chat";
}

function mapBackendConvToUi(c: BackendInboxConversation): Conversation {
  const uiChannel = mapChannelToUi(c.channel);
  const meta = (c.metadata || {}) as Record<string, any>;
  const assignedName = c.assignedUser
    ? `${c.assignedUser.firstName || ""} ${c.assignedUser.lastName || ""}`.trim()
    : meta.agentName || null;

  return {
    id: c.id,
    name: c.participantName || c.contact?.name || c.lead?.name || c.participantPhone || "Customer",
    phone: c.participantPhone || c.contact?.phone || c.lead?.phone || "",
    email: c.participantEmail || c.contact?.email || c.lead?.email || undefined,
    channel: uiChannel,
    backendChannel: c.channel,
    channelConversationId: c.channelConversationId ?? null,
    channelNumber: meta.agentName || c.channel,
    folder: c.unreadCount > 0 ? "Unread" : !c.assignedUserId ? "Unassigned" : "All",
    campaign: uiChannel === "Voice Call" ? "Voice AI Telephony" : uiChannel,
    lastMessage: c.lastMessagePreview || "No messages yet",
    lastTimestamp: c.lastActivityAt ? new Date(c.lastActivityAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Recent",
    unreadCount: c.unreadCount || 0,
    assignedAgent: assignedName,
    isBotHandled: uiChannel === "Voice Call" || Boolean(meta.ragRunId),
    leadId: c.leadId || c.id,
    tags: [uiChannel, c.status, ...(meta.grounded ? ["RAG Grounded"] : [])],
    disposition: c.status || "OPEN",
    messages: [],
  };
}

function mapBackendActivityToUi(a: BackendInboxActivity): Message {
  const isInbound = a.direction === "INBOUND" || a.senderType === "CUSTOMER";
  const isBot = a.senderType === "BOT" || a.senderType === "SYSTEM" || Boolean(a.metadata?.ragRunId);
  return {
    id: a.id,
    sender: isInbound ? "customer" : isBot ? "bot" : "agent",
    senderName: a.senderId || (isInbound ? "Customer" : isBot ? a.metadata?.agentName || "ORBIT Intelligence" : "Agent"),
    text: a.body,
    timestamp: a.timestamp ? new Date(a.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "",
    status: "read",
    citations: Array.isArray(a.metadata?.citations) ? a.metadata!.citations : undefined,
  };
}

const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: "conv-voice-1",
    name: "Rohan Sharma",
    phone: "+91 98765 43210",
    email: "rohan.sharma@converiqo.ai",
    channel: "Voice Call",
    channelNumber: "Smart Food Delivery System",
    folder: "Bot Handled",
    campaign: "Smart Food Delivery Inbound",
    lastMessage: "Voice AI call completed: Customer wants 2 chocolate ice creams delivered.",
    lastTimestamp: "Just now",
    unreadCount: 0,
    assignedAgent: "Smart Food Delivery Agent (Sarvam 105B)",
    isBotHandled: true,
    leadId: "8a8607d8",
    tags: ["Hot Lead", "Food Delivery", "Voice AI"],
    disposition: "Order Confirmed",
    audioDuration: "0m 45s",
    messages: [
      {
        id: "m-v1",
        sender: "bot",
        senderName: "Smart Food delivery system",
        text: "Namaste! Welcome to Smart Food Delivery. Main aapki food order, restaurant menu aur delivery tracking mein kaise madad kar sakta hoon?",
        timestamp: "08:03 AM",
        status: "read",
      },
      {
        id: "m-v2",
        sender: "customer",
        senderName: "Rohan Sharma (Caller)",
        text: "नमस्ते! मुझे दो चॉकलेट की आइसक्रीम चाहिए। क्या आप अभी डिलीवर कर सकते हैं?",
        timestamp: "08:26 AM",
        status: "read",
      },
      {
        id: "m-v3",
        sender: "bot",
        senderName: "Smart Food delivery system",
        text: "ज़रूर! Do chocolate ice creams... ek baat confirm kar do, aapko kaunsi chocolate flavor chahiye? Jaise classic chocolate ya dark chocolate?",
        timestamp: "08:29 AM",
        status: "read",
      },
    ],
  },
  {
    id: "conv-1",
    name: "Arya",
    phone: "+919456179075",
    email: "arya.lead@converiqo.com",
    channel: "WhatsApp",
    channelNumber: "+917303393703",
    folder: "Bot Handled",
    campaign: "Arya",
    lastMessage: "Hi user, your order #jean has been confirmed! Expected delivery: today.",
    lastTimestamp: "8 hours ago",
    unreadCount: 0,
    assignedAgent: "BOT (chatbot_dynamic_header)",
    isBotHandled: true,
    leadId: "1424759",
    tags: ["Hot Lead", "VIP Client"],
    disposition: "Order Confirmed",
    messages: [
      {
        id: "m-1",
        sender: "customer",
        senderName: "Arya",
        text: "Hi, I wanted to check my order status for the denim item.",
        timestamp: "09:40 AM",
        status: "read",
      },
      {
        id: "m-2",
        sender: "bot",
        senderName: "BOT (chatbot_dynamic_header)",
        text: "Hi user, your order #jean has been confirmed! Items: 2. Total: ₹20,000. Expected Delivery: today. Track your order anytime.",
        timestamp: "09:41 AM",
        status: "read",
      },
      {
        id: "m-3",
        sender: "customer",
        senderName: "Arya",
        text: "Great! Can you also send the GST invoice receipt?",
        timestamp: "09:45 AM",
        status: "read",
      },
      {
        id: "m-4",
        sender: "bot",
        senderName: "BOT (chatbot_dynamic_header)",
        text: "Invoice #INV-2026-9042 has been dispatched to your WhatsApp number. Click below to download.",
        timestamp: "09:45 AM",
        status: "read",
      },
    ],
  },
  {
    id: "conv-2",
    name: "test user 140",
    phone: "+919876543210",
    channel: "WhatsApp",
    channelNumber: "+917303393703",
    folder: "Unassigned",
    campaign: "THANKS FOR CONNECTING",
    lastMessage: "Hi Vikramaditya Singhania, can I speak to a live representative?",
    lastTimestamp: "8 hours ago",
    unreadCount: 2,
    assignedAgent: null,
    isBotHandled: false,
    leadId: "1416504",
    tags: ["Callback Needed"],
    disposition: "Interested",
    messages: [
      {
        id: "m-21",
        sender: "customer",
        senderName: "test user 140",
        text: "Hi Vikramaditya Singhania, can I speak to a live representative?",
        timestamp: "10:14 AM",
        status: "delivered",
      },
    ],
  },
  {
    id: "conv-3",
    name: "test user 129",
    phone: "+919767878777",
    channel: "Web Chat",
    channelNumber: "Website Live Chat",
    folder: "Assigned to Me",
    campaign: "Onboarding 2026",
    lastMessage: 'thank you! Just write "get started" when you are ready.',
    lastTimestamp: "10 hours ago",
    unreadCount: 0,
    assignedAgent: "Charles Hamilton",
    isBotHandled: false,
    leadId: "1425493",
    tags: ["Demo Scheduled"],
    disposition: "Meeting Fixed",
    messages: [
      {
        id: "m-31",
        sender: "customer",
        senderName: "test user 129",
        text: "Can you provide the API documentation for the Tata Teleservices trunk?",
        timestamp: "Yesterday",
        status: "read",
      },
      {
        id: "m-32",
        sender: "agent",
        senderName: "Charles Hamilton",
        text: 'thank you! Just write "get started" when you are ready. Our engineers have shared the credentials.',
        timestamp: "Yesterday",
        status: "read",
      },
    ],
  },
  {
    id: "conv-4",
    name: "Pooja Riya",
    phone: "+917713104900",
    email: "pooja.riya@techcorp.in",
    channel: "WhatsApp",
    channelNumber: "+917303393703",
    folder: "Unread",
    campaign: "Arya",
    lastMessage: "Please confirm our video consultation for 4 PM today.",
    lastTimestamp: "12:57 PM",
    unreadCount: 3,
    assignedAgent: "Aastha Goyal",
    isBotHandled: false,
    leadId: "1392243",
    tags: ["High Intent"],
    disposition: "Follow Up",
    messages: [
      {
        id: "m-41",
        sender: "customer",
        senderName: "Pooja Riya",
        text: "Please confirm our video consultation for 4 PM today.",
        timestamp: "12:57 PM",
        status: "delivered",
      },
    ],
  },
  {
    id: "conv-5",
    name: "Charu Pundir",
    phone: "+918765432109",
    channel: "Instagram",
    channelNumber: "Instagram Direct",
    folder: "All",
    campaign: "Seasonal Offer",
    lastMessage: "a day ago via Instagram Direct. Can I get pricing for 50 enterprise seats?",
    lastTimestamp: "a day ago",
    unreadCount: 0,
    assignedAgent: "Abhishek Gupta",
    isBotHandled: false,
    leadId: "1419116",
    tags: ["Enterprise Lead"],
    disposition: "Interested",
    messages: [
      {
        id: "m-51",
        sender: "customer",
        senderName: "Charu Pundir",
        text: "Can I get pricing for 50 enterprise seats?",
        timestamp: "1 Nov",
        status: "read",
      },
    ],
  },
];

export default function OmnichannelInboxPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string>("");
  const [activeFolder, setActiveFolder] = useState<string>("All");
  const [activeChannel, setActiveChannel] = useState<string>("All Channels");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [messageInput, setMessageInput] = useState<string>("");
  const [isDetailsOpen, setIsDetailsOpen] = useState<boolean>(true);
  const [isLoadingConversations, setIsLoadingConversations] = useState<boolean>(true);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const loadConversations = React.useCallback(async () => {
    setIsLoadingConversations(true);
    setInboxError(null);
    try {
      const { items } = await inboxService.listConversations({ limit: 50 });
      const mapped = items.map(mapBackendConvToUi);
      setConversations((prev) => {
        const msgMap = new Map(prev.map((c) => [c.id, c.messages]));
        return mapped.map((c) => ({ ...c, messages: msgMap.get(c.id) || [] }));
      });
      setSelectedConvId((curr) => curr || mapped[0]?.id || "");
    } catch (err: any) {
      setInboxError(err?.response?.data?.message || err?.message || "Failed to load Unified Inbox conversations.");
    } finally {
      setIsLoadingConversations(false);
    }
  }, []);

  const loadActivitiesForConv = React.useCallback(async (convId: string) => {
    if (!convId) return;
    try {
      const { items } = await inboxService.listActivities(convId, { limit: 100 });
      const msgs = items.map(mapBackendActivityToUi);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, messages: msgs } : c))
      );
    } catch {
      // Non-fatal; conversation list remains intact
    }
  }, []);

  // Load real conversations on mount
  React.useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load real activities whenever selected conversation changes
  React.useEffect(() => {
    if (selectedConvId) {
      loadActivitiesForConv(selectedConvId);
    }
  }, [selectedConvId, loadActivitiesForConv]);

  const selectedConvIdRef = React.useRef(selectedConvId);
  React.useEffect(() => {
    selectedConvIdRef.current = selectedConvId;
  }, [selectedConvId]);

  // Connect to /ws/v1/inbox via single-use ticket with safe reconnect
  React.useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const connectWs = async () => {
      if (cancelled) return;
      try {
        const ticket = await inboxService.createWsTicket();
        if (cancelled) return;
        ws = new WebSocket(inboxService.getWsUrl(ticket));
        ws.onopen = () => {
          if (!cancelled) setWsConnected(true);
        };
        ws.onmessage = (ev) => {
          try {
            const event = JSON.parse(ev.data);
            if (event?.type === "inbox:activity_created" || event?.type === "inbox:conversation_updated") {
              loadConversations();
              const activeId = selectedConvIdRef.current;
              if (event?.data?.conversationId && event.data.conversationId === activeId) {
                loadActivitiesForConv(activeId);
              }
            }
          } catch {}
        };
        ws.onclose = () => {
          if (!cancelled) {
            setWsConnected(false);
            reconnectTimer = setTimeout(connectWs, 3000);
          }
        };
        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        if (!cancelled) {
          setWsConnected(false);
          reconnectTimer = setTimeout(connectWs, 5000);
        }
      }
    };

    connectWs();
    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [loadConversations, loadActivitiesForConv]);

  // Selected active conversation
  const selectedConv = useMemo(() => {
    return conversations.find((c) => c.id === selectedConvId) || conversations[0];
  }, [conversations, selectedConvId]);

  // Filtered conversation list
  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      const matchFolder =
        activeFolder === "All" ||
        (activeFolder === "Unread" && c.unreadCount > 0) ||
        (activeFolder === "Unassigned" && !c.assignedAgent) ||
        (activeFolder === "Assigned to Me" && c.assignedAgent === "Charles Hamilton") ||
        (activeFolder === "Bot Handled" && c.isBotHandled) ||
        c.campaign === activeFolder ||
        c.tags.includes(activeFolder);

      const matchChannel =
        activeChannel === "All Channels" || c.channel === activeChannel || c.channelNumber.includes(activeChannel);

      const matchSearch =
        !searchQuery ||
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery) ||
        c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase());

      return matchFolder && matchChannel && matchSearch;
    });
  }, [conversations, activeFolder, activeChannel, searchQuery]);

  // Send message handler (persists to real backend Inbox API)
  const handleSendMessage = async () => {
    if (!messageInput.trim() || !selectedConv) return;
    const text = messageInput.trim();
    setMessageInput("");

    try {
      await inboxService.ingestActivity({
        channel: selectedConv.backendChannel || "WEBCHAT",
        channelConversationId: selectedConv.channelConversationId || selectedConv.id,
        participantPhone: selectedConv.phone || undefined,
        participantName: selectedConv.name,
        direction: "OUTBOUND",
        senderType: "AGENT",
        body: text,
        idempotencyKey: `ui-${selectedConv.id}-${Date.now()}`,
      });
      await loadActivitiesForConv(selectedConv.id);
    } catch {
      const fallbackMsg: Message = {
        id: `m-${Date.now()}`,
        sender: "agent",
        senderName: "Agent",
        text,
        timestamp: "Just now",
        status: "sent",
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConv.id
            ? { ...c, lastMessage: text, lastTimestamp: "Just now", messages: [...c.messages, fallbackMsg] }
            : c
        )
      );
    }
  };

  return (
    <div className="w-full text-[#181818] dark:text-[#E7ECF1] flex flex-col h-full space-y-3 pb-6">
      {/* Universal Ribbon Header */}
      <CrmSectionTabs activeTab="Inbox" />

      <div className="max-w-[1700px] w-full mx-auto px-2 sm:px-4 space-y-3 flex-1 flex flex-col min-h-0">
        {/* 1. ORBIT Enterprise Compact KPI Cards Bar matching design system */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            {
              title: "Total Conversations",
              value: String(conversations.length),
              icon: MessageSquare,
              color: "text-[#137BFF]",
              bg: "bg-[#E8F2FF] dark:bg-[#137BFF]/20",
              sub: "Live workspace",
            },
            {
              title: "Unread Messages",
              value: String(conversations.filter((c) => c.unreadCount > 0).length),
              icon: InboxIcon,
              color: "text-[#059669]",
              bg: "bg-[#ECFDF5] dark:bg-[#059669]/20",
              sub: conversations.length > 0 ? `${Math.round((conversations.filter((c) => c.unreadCount > 0).length / conversations.length) * 100)}% unread` : "0% unread",
            },
            {
              title: "Unassigned Queue",
              value: String(conversations.filter((c) => !c.assignedAgent).length),
              icon: AlertCircle,
              color: "text-[#D97706]",
              bg: "bg-[#FEF3C7] dark:bg-[#D97706]/20",
              sub: "Needs assignment",
            },
            {
              title: "AI Bot Handled",
              value: String(conversations.filter((c) => c.isBotHandled).length),
              icon: Bot,
              color: "text-[#7C3AED]",
              bg: "bg-[#EDE9FE] dark:bg-[#7C3AED]/20",
              sub: "Automated",
            },
            {
              title: "Avg First Response",
              value: "4.2m",
              icon: Clock,
              color: "text-[#0891B2]",
              bg: "bg-[#CFFAFE] dark:bg-[#0891B2]/20",
              sub: "Target < 5m",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="bg-white dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] p-2.5 sm:p-3 flex items-center justify-between shadow-2xs hover:border-[#137BFF] transition-all"
              >
                <div className="space-y-0.5">
                  <span className="text-[11px] font-semibold text-[#64748B] dark:text-gray-400 block truncate">
                    {card.title}
                  </span>
                  <div className="text-[20px] font-bold text-[#0F172A] dark:text-white tabular-nums">
                    {card.value}
                  </div>
                  <span className="text-[10px] text-[#64748B] dark:text-gray-400">{card.sub}</span>
                </div>
                <div className={`w-8 h-8 rounded-[4px] ${card.bg} ${card.color} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
            );
          })}
        </div>

        {/* 2. Main 4-Column Omnichannel Inbox Workspace */}
        <div className="bg-white dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] shadow-2xs flex-1 flex overflow-hidden min-h-[580px]">
          {/* Column 1: Folders & Inboxes Navigation Rail (width: ~220px) */}
          <div className="w-56 border-r border-[#E2E8F0] dark:border-[#1E3050] bg-[#F8FAFC] dark:bg-[#0B172E] flex flex-col shrink-0 select-none text-[12px]">
            {/* Trunk / Channel Header */}
            <div className="p-3 border-b border-[#E2E8F0] dark:border-[#1E3050] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-gray-400 tracking-wider block">
                Channel / Trunk
              </span>
              <div className="flex items-center justify-between bg-white dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] rounded-[4px] px-2 py-1.5 text-[11px] font-semibold">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                  <span className="truncate">Unified Omnichannel</span>
                </div>
                <span className="text-[9px] bg-emerald-50 text-emerald-700 font-bold px-1 rounded-[2px]">WA</span>
              </div>
            </div>

            {/* Folder Links */}
            <div className="flex-1 overflow-y-auto p-2 space-y-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-gray-400 tracking-wider px-2 py-1 block">
                  Folders
                </span>
                <div className="space-y-0.5">
                  {[
                    { id: "All", label: "All Conversations", count: 116, icon: InboxIcon },
                    { id: "Unread", label: "Unread", count: 14, icon: MessageSquare, badge: "amber" },
                    { id: "Unassigned", label: "Unassigned", count: 18, icon: AlertCircle, badge: "rose" },
                    { id: "Assigned to Me", label: "Assigned to Me", count: 42, icon: UserCheck },
                    { id: "Bot Handled", label: "Bot Handled", count: 74, icon: Bot },
                  ].map((f) => {
                    const Icon = f.icon;
                    const isActive = activeFolder === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setActiveFolder(f.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[4px] font-medium transition-all text-left ${
                          isActive
                            ? "bg-[#137BFF] text-white shadow-xs font-semibold"
                            : "text-[#475569] dark:text-gray-300 hover:bg-[#E2E8F0]/50 dark:hover:bg-[#1E3050]"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{f.label}</span>
                        </div>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-[#E2E8F0] dark:bg-gray-800 text-[#64748B] dark:text-gray-400"
                          }`}
                        >
                          {f.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Campaigns Folder */}
              <div>
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-gray-400 tracking-wider px-2 py-1 block">
                  Campaigns
                </span>
                <div className="space-y-0.5">
                  {["Arya", "THANKS FOR CONNECTING", "Seasonal Offer"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setActiveFolder(c)}
                      className={`w-full flex items-center justify-between px-2.5 py-1 rounded-[4px] text-[11px] transition-all text-left truncate ${
                        activeFolder === c
                          ? "bg-[#137BFF] text-white font-semibold"
                          : "text-[#64748B] dark:text-gray-400 hover:bg-[#E2E8F0]/40"
                      }`}
                    >
                      <span className="truncate">{c}</span>
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Labels / Tags */}
              <div>
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-gray-400 tracking-wider px-2 py-1 block">
                  Labels & Tags
                </span>
                <div className="flex flex-wrap gap-1 px-1">
                  {["Hot Lead", "VIP Client", "Callback Needed", "Demo Scheduled"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setActiveFolder(t)}
                      className={`text-[10px] px-2 py-0.5 rounded-[4px] border font-medium transition-all ${
                        activeFolder === t
                          ? "bg-[#137BFF] border-[#137BFF] text-white"
                          : "bg-white dark:bg-[#0D1C34] border-[#E2E8F0] dark:border-[#1E3050] text-[#64748B] dark:text-gray-400 hover:border-gray-400"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Canned Templates */}
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E3050]">
                <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-[#137BFF] cursor-pointer hover:underline">
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Templates (25)
                  </span>
                  <ChevronRight className="w-3 h-3" />
                </div>
              </div>
            </div>
          </div>

          {/* Column 2: Conversation Threads List (width: ~310px) */}
          <div className="w-80 border-r border-[#E2E8F0] dark:border-[#1E3050] flex flex-col shrink-0 bg-white dark:bg-[#0D1C34]">
            {/* Search Bar & Channel Pills */}
            <div className="p-2.5 border-b border-[#E2E8F0] dark:border-[#1E3050] space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search name or number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F8FAFC] dark:bg-[#0B172E] border border-[#CBD5E1] dark:border-[#1E3050] rounded-[4px] focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto text-[11px]">
                {["All Channels", "WhatsApp", "Voice Call", "Web Chat", "Instagram"].map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setActiveChannel(ch)}
                    className={`px-2 py-0.5 rounded-[4px] font-medium whitespace-nowrap transition-all ${
                      activeChannel === ch
                        ? "bg-[#137BFF] text-white"
                        : "bg-[#F1F5F9] dark:bg-[#1E3050] text-[#64748B] dark:text-gray-300 hover:bg-[#E2E8F0]"
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation Items List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-[#1E3050]">
              {filteredConversations.length === 0 ? (
                <div className="p-6 text-center text-[12px] text-gray-400">
                  No conversations match this folder filter.
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isSelected = conv.id === selectedConvId;
                  return (
                    <div
                      key={conv.id}
                      onClick={() => {
                      setSelectedConvId(conv.id);
                      if (conv.unreadCount > 0) {
                        inboxService.updateReadStatus(conv.id, true).catch(() => {});
                        setConversations((prev) =>
                          prev.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
                        );
                      }
                    }}
                      className={`p-3 cursor-pointer transition-all border-l-3 ${
                        isSelected
                          ? "bg-[#F0F7FF] dark:bg-[#137BFF]/10 border-l-[#137BFF]"
                          : "hover:bg-[#F8FAFC] dark:hover:bg-[#0B172E] border-l-transparent"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1 mb-1">
                        <div className="flex items-center gap-2 truncate">
                          <div className={`w-7 h-7 rounded-full ${conv.channel === "Voice Call" ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" : "bg-[#E2E8F0] dark:bg-gray-700 text-[#0F172A] dark:text-white"} flex items-center justify-center font-bold text-[11px] shrink-0`}>
                            {conv.channel === "Voice Call" ? <PhoneCall className="w-3.5 h-3.5" /> : conv.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-[12px] font-bold text-[#0F172A] dark:text-white truncate">
                            {conv.name}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#64748B] dark:text-gray-400 shrink-0 tabular-nums">
                          {conv.lastTimestamp}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#475569] dark:text-gray-300 line-clamp-1 leading-snug">
                        {conv.lastMessage}
                      </p>

                      <div className="flex items-center justify-between mt-2 text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.2 rounded font-bold uppercase tracking-wider flex items-center gap-1 ${
                              conv.channel === "WhatsApp"
                                ? "bg-emerald-50 text-emerald-700"
                                : conv.channel === "Voice Call"
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200/60"
                                : conv.channel === "Web Chat"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-purple-50 text-purple-700"
                            }`}
                          >
                            {conv.channel === "Voice Call" && <PhoneCall className="w-2.5 h-2.5" />}
                            {conv.channel}
                          </span>
                          {conv.isBotHandled && (
                            <span className="flex items-center gap-0.5 text-indigo-600 bg-indigo-50 px-1 py-0.2 rounded font-semibold">
                              <Bot className="w-2.5 h-2.5" />
                              Bot
                            </span>
                          )}
                        </div>

                        {conv.unreadCount > 0 && (
                          <span className="w-4 h-4 rounded-full bg-[#137BFF] text-white flex items-center justify-center font-bold text-[9px]">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 3: Active Live Chat Thread Workspace (Flexible middle) */}
          <div className="flex-1 flex flex-col bg-white dark:bg-[#0D1C34] overflow-hidden min-w-0">
            {!selectedConv ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#64748B] dark:text-gray-400">
                <MessageSquare className="w-10 h-10 mb-3 opacity-30 text-[#137BFF]" />
                <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                  No conversation selected
                </p>
                <p className="text-xs mt-1 max-w-xs">
                  Incoming Voice AI, WhatsApp, and Web Chat threads will appear here once a conversation starts.
                </p>
              </div>
            ) : (
            <>
            {/* Thread Header */}
            <div className="h-12 border-b border-[#E2E8F0] dark:border-[#1E3050] px-4 flex items-center justify-between bg-[#F8FAFC] dark:bg-[#0B172E] shrink-0">
              <div className="flex items-center gap-2.5 truncate">
                <div className="w-7 h-7 rounded-full bg-[#137BFF] text-white flex items-center justify-center font-bold text-[11px]">
                  {selectedConv.name.charAt(0).toUpperCase()}
                </div>
                <div className="truncate">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold text-[#0F172A] dark:text-white truncate">
                      {selectedConv.name}
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B] dark:text-gray-400">
                      {selectedConv.phone}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#059669] flex items-center gap-1 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    via {selectedConv.channelNumber}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-[4px] font-semibold border border-indigo-200">
                  <Bot className="w-3 h-3" />
                  {selectedConv.assignedAgent || "Unassigned"}
                </span>
                <button
                  type="button"
                  onClick={() => setIsDetailsOpen(!isDetailsOpen)}
                  className="px-2.5 py-1 text-[11px] border border-[#CBD5E1] dark:border-[#1E3050] rounded-[4px] text-[#475569] dark:text-gray-300 hover:bg-white font-medium"
                >
                  {isDetailsOpen ? "Hide Profile" : "View Profile"}
                </button>
              </div>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F1F5F9]/50 dark:bg-[#08111F]">
              <div className="text-center my-2">
                <span className="text-[10px] font-semibold text-[#94A3B8] bg-white dark:bg-gray-800 px-2 py-0.5 rounded-full border border-[#E2E8F0] dark:border-[#1E3050]">
                  {selectedConv.channel === "Voice Call"
                    ? "Live Voice Telephony • Indian Language STT + Sarvam 105B LLM + Bulbul TTS"
                    : "Session encrypted via WhatsApp Cloud API"}
                </span>
              </div>

              {/* Inbound Voice Call Telemetry Banner */}
              {selectedConv.channel === "Voice Call" && (
                <div className="bg-white dark:bg-[#0D1C34] border border-rose-200 dark:border-rose-900/60 rounded-[6px] p-3 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                        <PhoneCall className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-2">
                          <span>Inbound AI Voice Call Session</span>
                          <span className="text-[9px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded font-bold uppercase tracking-wider">
                            LiveKit WebRTC
                          </span>
                        </div>
                        <div className="text-[10px] text-gray-500 dark:text-gray-400">
                          Duration: {selectedConv.audioDuration || "0m 45s"} • Agent: {selectedConv.assignedAgent}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-emerald-500" />
                        <span>Lead Score: 92/100 (Hot)</span>
                      </span>
                      <Link
                        href="/crm-leads"
                        className="text-[10px] bg-blue-50 hover:bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-bold transition-colors inline-flex items-center gap-1"
                      >
                        <span>CRM Lead</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="p-2 bg-slate-50 dark:bg-slate-900/50 rounded border border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono text-gray-600 dark:text-gray-300">
                    <div className="flex items-center gap-3">
                      <span>⚡ Pipeline: <strong>{(selectedConv as any).latencyMs ? `${(selectedConv as any).latencyMs}ms` : "Sarvam Live"}</strong></span>
                      <span>🎙️ STT: <strong>{(selectedConv as any).sttMs ? `${(selectedConv as any).sttMs}ms` : "Deepgram/Saarika"}</strong></span>
                      <span>🧠 LLM: <strong>{(selectedConv as any).llmMs ? `${(selectedConv as any).llmMs}ms` : "Sarvam 105B"}</strong></span>
                      <span>🔊 TTS: <strong>{(selectedConv as any).ttsMs ? `${(selectedConv as any).ttsMs}ms` : "Bulbul v3"}</strong></span>
                    </div>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">● Audio Recorded & Diarized</span>
                  </div>
                </div>
              )}

              {selectedConv.messages.map((msg) => {
                const isCustomer = msg.sender === "customer";
                const isBot = msg.sender === "bot";

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? "items-start" : "items-end"}`}
                  >
                    <div
                      className={`max-w-[70%] p-3 rounded-[4px] shadow-2xs text-[12px] leading-relaxed ${
                        isCustomer
                          ? "bg-white dark:bg-[#0D1C34] border border-[#E2E8F0] dark:border-[#1E3050] text-[#181818] dark:text-white"
                          : isBot
                          ? "bg-[#EEF2FF] dark:bg-[#1E1B4B] border border-[#C7D2FE] dark:border-[#3730A3] text-[#1E1B4B] dark:text-[#E0E7FF]"
                          : "bg-[#137BFF] text-white"
                      }`}
                    >
                      <p>{msg.text}</p>
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-black/10 dark:border-white/15 flex flex-wrap gap-1">
                        {msg.citations.map((cit) => (
                          <span
                            key={`${msg.id}-cit-${cit.id}`}
                            title={cit.snippet || cit.fileName}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/15 text-[10px] font-medium"
                          >
                            <span>[ID:{cit.id}]</span>
                            <span>{cit.fileName}</span>
                            {cit.pageNumber ? <span>· p.{cit.pageNumber}</span> : null}
                          </span>
                        ))}
                      </div>
                    )}
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-[#94A3B8] mt-1 px-1">
                      <span>{msg.senderName}</span>
                      <span>•</span>
                      <span>{msg.timestamp}</span>
                      {!isCustomer && <CheckCheck className="w-3 h-3 text-blue-500" />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Message Composer */}
            <div className="p-3 border-t border-[#E2E8F0] dark:border-[#1E3050] bg-white dark:bg-[#0D1C34] shrink-0 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMessageInput((prev) => prev + " Hi, how can I help you today?")}
                    className="px-2 py-0.5 bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded text-[10px] font-medium"
                  >
                    + Greeting
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessageInput((prev) => prev + " Please find the link to schedule your call.")}
                    className="px-2 py-0.5 bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded text-[10px] font-medium"
                  >
                    + Schedule Link
                  </button>
                </div>
                <span>Press Enter ↵ to send</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  title="Attach file"
                  className="p-2 border border-[#CBD5E1] dark:border-[#1E3050] rounded-[4px] text-gray-500 hover:bg-[#F8FAFC]"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Type your message here..."
                  className="flex-1 px-3 py-2 text-[12px] bg-white dark:bg-[#0B172E] border border-[#CBD5E1] dark:border-[#1E3050] rounded-[4px] focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
                />
                <button
                  type="button"
                  onClick={handleSendMessage}
                  className="px-4 py-2 bg-[#137BFF] hover:bg-[#0F6BE6] text-white text-[12px] font-semibold rounded-[4px] flex items-center gap-1.5 shadow-2xs transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </div>
            </>
            )}
          </div>

          {/* Column 4: Contact & Lead Details Panel (width: ~260px) */}
          {isDetailsOpen && selectedConv && (
            <div className="w-64 border-l border-[#E2E8F0] dark:border-[#1E3050] bg-[#F8FAFC] dark:bg-[#0B172E] p-3 flex flex-col shrink-0 overflow-y-auto text-[12px] space-y-4">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                  Contact Details
                </span>
                <h4 className="text-[14px] font-bold text-[#0F172A] dark:text-white">
                  {selectedConv.name}
                </h4>
                <div className="text-[11px] font-mono text-[#137BFF]">{selectedConv.phone}</div>
                {selectedConv.email && (
                  <div className="text-[11px] text-[#64748B] truncate">{selectedConv.email}</div>
                )}
              </div>

              <div className="space-y-2 border-t border-[#E2E8F0] dark:border-[#1E3050] pt-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">WhatsApp Opted:</span>
                  <span className="font-semibold text-emerald-600">Yes ✓</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">Lead ID:</span>
                  <Link
                    href={`/crm-leads`}
                    className="font-mono text-[#137BFF] hover:underline flex items-center gap-0.5"
                  >
                    #{selectedConv.leadId}
                    <ExternalLink className="w-2.5 h-2.5" />
                  </Link>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">Campaign:</span>
                  <span className="font-semibold text-[#0F172A] dark:text-white truncate">
                    {selectedConv.campaign}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">Disposition:</span>
                  <span className="px-1.5 py-0.2 bg-blue-50 text-blue-700 rounded text-[10px] font-semibold">
                    {selectedConv.disposition}
                  </span>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E2E8F0] dark:border-[#1E3050] pt-3">
                <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                  Active Tags
                </span>
                <div className="flex flex-wrap gap-1">
                  {selectedConv.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] px-2 py-0.5 bg-white dark:bg-[#0D1C34] border border-[#CBD5E1] dark:border-[#1E3050] rounded font-medium text-[#475569] dark:text-gray-300"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E3050] space-y-1.5">
                <Link
                  href="/crm-leads"
                  className="w-full py-1.5 bg-[#137BFF] hover:bg-[#0F6BE6] text-white text-[11px] font-semibold rounded-[4px] flex items-center justify-center gap-1 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open in Leads CRM
                </Link>
                <Link
                  href="/activity"
                  className="w-full py-1.5 bg-white dark:bg-[#0D1C34] border border-[#CBD5E1] dark:border-[#1E3050] text-[#475569] dark:text-gray-300 text-[11px] font-semibold rounded-[4px] flex items-center justify-center gap-1 transition-colors"
                >
                  <Clock className="w-3 h-3" />
                  View Activity Timeline
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
