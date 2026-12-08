"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Search,
  Paperclip,
  Send,
  MoreVertical,
  CheckCheck,
  Video,
  Phone,
  Zap,
  LayoutGrid,
  ExternalLink,
  X,
  Smile,
  RotateCw,
  AlertCircle,
  Clock,
  Plus,
} from "lucide-react";
import {
  whatsappService,
  getWhatsAppInboxWebSocketUrl,
  type WhatsAppConversationItem,
  type WhatsAppMessageItem,
  type WhatsAppTemplateItem,
  type WhatsAppInboxWsEvent,
} from "@/services/whatsapp/whatsappService";

export const WhatsAppInboxView: React.FC = () => {
  const [conversations, setConversations] = useState<WhatsAppConversationItem[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeConversation, setActiveConversation] = useState<WhatsAppConversationItem | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessageItem[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplateItem[]>([]);

  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [inboxTab, setInboxTab] = useState<"all" | "archived">("all");
  const [messageInput, setMessageInput] = useState("");

  // Modals state
  const [showFlowModal, setShowFlowModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [newChatPhone, setNewChatPhone] = useState("");
  const [newChatName, setNewChatName] = useState("");
  const [newChatError, setNewChatError] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<WhatsAppTemplateItem | null>(null);
  const [templateSearch, setTemplateSearch] = useState("");

  const activeChatIdRef = useRef<string | null>(activeChatId);
  activeChatIdRef.current = activeChatId;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const convId = new URLSearchParams(window.location.search).get("conversationId");
      if (convId) setActiveChatId(convId);
    }
  }, []);

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await whatsappService.listConversations({
        status: inboxTab === "archived" ? "ARCHIVED" : "ALL",
        search: searchQuery.trim() || undefined,
        limit: 50,
      });
      const rawItems = Array.isArray(res.items) ? res.items : [];
      const items =
        inboxTab === "archived"
          ? rawItems
          : rawItems.filter((c) => c.status !== "ARCHIVED");
      setConversations(items);
      if (items.length > 0 && (!activeChatIdRef.current || !items.some((c) => c.id === activeChatIdRef.current))) {
        setActiveChatId(items[0].id);
      } else if (items.length === 0) {
        setActiveChatId(null);
        setActiveConversation(null);
        setMessages([]);
      }
    } catch (err: any) {
      const status = err?.response?.status;
      setListError(
        status === 401
          ? "Session expired or unauthorized. Please sign in again."
          : status === 403
          ? "Permission denied (whatsapp:read required)."
          : err?.response?.data?.message || err?.message || "Failed to load WhatsApp conversations."
      );
      setConversations([]);
    } finally {
      setLoadingList(false);
    }
  }, [inboxTab, searchQuery]);

  const loadActiveThread = useCallback(async (convId: string) => {
    setLoadingThread(true);
    setThreadError(null);
    setSendError(null);
    try {
      const res = await whatsappService.getConversation(convId);
      setActiveConversation(res.conversation);
      setMessages(Array.isArray(res.messages) ? res.messages : []);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err: any) {
      setThreadError(
        err?.response?.data?.message || err?.message || "Failed to load conversation messages."
      );
      setMessages([]);
    } finally {
      setLoadingThread(false);
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    try {
      const res = await whatsappService.listTemplates({ limit: 50 });
      const items = Array.isArray(res.items) ? res.items : [];
      setTemplates(items);
      if (items.length > 0) {
        setSelectedTemplate((prev) => prev ?? items[0]);
      }
    } catch {
      setTemplates([]);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeChatId) {
      loadActiveThread(activeChatId);
    }
  }, [activeChatId, loadActiveThread]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  // Native WebSocket subscription matching backend whatsapp.gateway.ts (/ws/v1/whatsapp/inbox)
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let isUnmounted = false;
    let attempt = 0;

    const connect = () => {
      if (isUnmounted) return;
      const wsUrl = getWhatsAppInboxWebSocketUrl();
      if (!wsUrl) return;

      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        attempt = 0;
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as WhatsAppInboxWsEvent<any>;
          if (payload.type === "inbox:new_message" && payload.data) {
            const incoming = payload.data as WhatsAppMessageItem;
            if (incoming.conversationId === activeChatIdRef.current) {
              setMessages((prev) => {
                if (prev.some((m) => m.id === incoming.id)) return prev;
                return [...prev, incoming];
              });
            }
            loadConversations();
          } else if (payload.type === "inbox:message_status_updated" && payload.data) {
            const updated = payload.data as { id?: string; providerMessageId?: string; status: WhatsAppMessageItem["status"] };
            setMessages((prev) =>
              prev.map((m) =>
                (updated.id && m.id === updated.id) ||
                (updated.providerMessageId && m.providerMessageId === updated.providerMessageId)
                  ? { ...m, status: updated.status }
                  : m
              )
            );
          } else if (payload.type === "inbox:conversation_updated" && payload.data) {
            const convUpdate = payload.data as Partial<WhatsAppConversationItem> & { id: string };
            setConversations((prev) =>
              prev.map((c) => (c.id === convUpdate.id ? { ...c, ...convUpdate } : c))
            );
            if (convUpdate.id === activeChatIdRef.current) {
              setActiveConversation((prev) => (prev ? { ...prev, ...convUpdate } : prev));
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!isUnmounted) {
          const delayMs = Math.min(30000, 2000 * Math.pow(2, attempt));
          attempt += 1;
          reconnectTimer = setTimeout(() => {
            connect();
            if (activeChatIdRef.current) {
              loadActiveThread(activeChatIdRef.current);
            }
          }, delayMs);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      isUnmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [loadConversations, loadActiveThread]);

  const handleSendMessage = async () => {
    if (!messageInput.trim() || !activeConversation || isSending) return;
    const textToSend = messageInput.trim();
    const optimisticId = `opt_${Date.now()}`;
    const optimisticMsg: WhatsAppMessageItem = {
      id: optimisticId,
      conversationId: activeConversation.id,
      tenantId: activeConversation.tenantId,
      direction: "OUTBOUND",
      type: "TEXT",
      textBody: textToSend,
      status: "QUEUED",
      createdAt: new Date().toISOString(),
    };

    setSendError(null);
    setMessageInput("");
    setMessages((prev) => [...prev, optimisticMsg]);
    setIsSending(true);

    try {
      const res = await whatsappService.sendMessage(activeConversation.id, {
        type: "TEXT",
        text: textToSend,
      });
      const saved = res.message;
      setMessages((prev) => {
        const withoutOpt = prev.filter((m) => m.id !== optimisticId);
        if (withoutOpt.some((m) => m.id === saved.id)) return withoutOpt;
        return [...withoutOpt, saved];
      });
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? { ...c, lastMessageText: textToSend, lastMessageTime: saved.createdAt }
            : c
        )
      );
    } catch (err: any) {
      // Rollback optimistic message and restore input text
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setMessageInput(textToSend);
      setSendError(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          "Failed to send WhatsApp message."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSelectAndSendTemplate = async (tpl: WhatsAppTemplateItem) => {
    if (!activeConversation || isSending) return;
    setSendError(null);
    setIsSending(true);
    try {
      const res = await whatsappService.sendMessage(activeConversation.id, {
        type: "TEMPLATE",
        templateName: tpl.name,
        templateLanguage: tpl.language || "en_US",
      });
      const saved = res.message;
      setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
      setShowTemplateModal(false);
    } catch (err: any) {
      setSendError(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          "Failed to send template message."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleQuickAction = async (action: "RESOLVE" | "REOPEN" | "ARCHIVE") => {
    if (!activeConversation) return;
    try {
      await whatsappService.executeQuickAction(activeConversation.id, { action });
      await loadConversations();
      if (action !== "ARCHIVE") {
        await loadActiveThread(activeConversation.id);
      }
    } catch (err: any) {
      setSendError(err?.response?.data?.message || err?.message || `Action ${action} failed.`);
    }
  };

  const displayName = (conv: WhatsAppConversationItem) =>
    conv.customerName || conv.contact?.name || conv.lead?.name || conv.customerPhone;

  return (
    <div className="flex h-[calc(100vh-100px)] -m-4 md:-m-5 bg-white dark:bg-[#0E1C33] overflow-hidden select-none border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px]">
      {/* COLUMN 1: Conversations List */}
      <div className="w-72 border-r border-[#E5E5E5] dark:border-[#22365A] flex flex-col h-full shrink-0 bg-[#F3F3F3]/60 dark:bg-[#0E1C33]">
        <div className="p-3 border-b border-[#E5E5E5] dark:border-[#22365A] space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-[#181818] dark:text-white">Conversations</h2>
              <span
                title={wsConnected ? "Live WebSocket Connected" : "WebSocket Disconnected"}
                className={`w-2 h-2 rounded-full ${wsConnected ? "bg-[#25D366]" : "bg-gray-400"}`}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNewChatError(null);
                  setShowNewChatModal(true);
                }}
                title="Start New Chat"
                className="px-2 py-0.5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>New</span>
              </button>
              <button
                type="button"
                onClick={loadConversations}
                title="Refresh conversations"
                className="p-1 rounded hover:bg-gray-200 dark:hover:bg-[#13243F]"
              >
                <RotateCw className={`w-3.5 h-3.5 text-gray-500 ${loadingList ? "animate-spin" : ""}`} />
              </button>
              <div className="flex items-center gap-1 text-xs text-[#6B6B6B]">
                <input
                  type="checkbox"
                  id="archivedToggle"
                  checked={inboxTab === "archived"}
                  onChange={(e) => setInboxTab(e.target.checked ? "archived" : "all")}
                  className="rounded-[2px] text-[#008069] focus:ring-[#008069]"
                />
                <label htmlFor="archivedToggle" className="cursor-pointer font-medium text-[11px]">
                  Archived
                </label>
              </div>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search chat..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-white dark:bg-[#13243F] border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] text-[#181818] dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#008069]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E5E5E5] dark:divide-[#22365A]">
          {loadingList ? (
            <div className="p-6 text-center text-xs text-gray-500">Loading conversations...</div>
          ) : listError ? (
            <div className="p-4 text-center space-y-2">
              <p className="text-xs text-red-600">{listError}</p>
              <button
                type="button"
                onClick={loadConversations}
                className="px-3 py-1 rounded bg-[#008069] text-white text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-500">
              No {inboxTab === "archived" ? "archived" : "open"} conversations found.
            </div>
          ) : (
            conversations.map((chat) => {
              const isSelected = chat.id === activeChatId;
              const name = displayName(chat);
              const timeStr = chat.lastMessageTime
                ? new Date(chat.lastMessageTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                : "";

              return (
                <div
                  key={chat.id}
                  onClick={() => setActiveChatId(chat.id)}
                  className={`p-3 flex items-start gap-2.5 cursor-pointer transition-colors ${
                    isSelected
                      ? "border-l-3 border-[#008069] bg-[#E7F7EF] dark:bg-[#13243F]"
                      : "hover:bg-white dark:hover:bg-[#13243F]/40"
                  }`}
                >
                  <div className="w-8 h-8 rounded-[4px] bg-[#E7F7EF] dark:bg-[#13243F] text-[#008069] dark:text-[#00A884] flex items-center justify-center font-bold text-xs shrink-0 border border-[#008069]/20">
                    {name.charAt(0).toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-[#181818] dark:text-white truncate">
                        {name}
                      </span>
                      <span className="text-[10px] text-gray-400 font-mono">{timeStr}</span>
                    </div>

                    <p className="text-[11px] text-[#6B6B6B] dark:text-gray-400 truncate mt-0.5">
                      {chat.lastMessageText || "No messages yet"}
                    </p>

                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[9px] px-1 py-0.2 rounded-[2px] bg-emerald-50 dark:bg-emerald-950 text-[#008069] dark:text-[#00A884] font-medium border border-[#008069]/30">
                        {chat.serviceWindow?.isOpen ? "24h Open" : "Window Expired"}
                      </span>
                      {chat.unreadCount > 0 && (
                        <span className="w-4 h-4 rounded-[2px] bg-[#008069] text-white text-[10px] font-bold flex items-center justify-center ml-auto">
                          {chat.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* COLUMN 2: Active Chat Canvas */}
      <div className="flex-1 flex flex-col h-full bg-[#ECE5DD] dark:bg-[#0B141A] overflow-hidden relative">
        {!activeConversation ? (
          <div className="flex-1 flex items-center justify-center text-xs text-gray-500">
            {loadingList ? "Loading inbox..." : "Select a conversation to view messages."}
          </div>
        ) : (
          <>
            <div className="h-[50px] px-5 bg-white dark:bg-[#0E1C33] border-b border-[#E5E5E5] dark:border-[#22365A] flex items-center justify-between shrink-0 shadow-2xs z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[4px] bg-[#E7F7EF] text-[#008069] font-bold text-xs flex items-center justify-center border border-[#008069]/20">
                  {displayName(activeConversation).charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-xs text-[#181818] dark:text-white leading-tight">
                    {displayName(activeConversation)}
                  </h3>
                  <span className="text-[11px] text-gray-400 font-mono">
                    {activeConversation.customerPhone}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-gray-500">
                <button
                  type="button"
                  onClick={() => handleQuickAction(activeConversation.status === "RESOLVED" ? "REOPEN" : "RESOLVE")}
                  className="px-2 py-1 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] text-[11px] font-semibold hover:bg-[#F3F3F3] dark:hover:bg-[#13243F]"
                >
                  {activeConversation.status === "RESOLVED" ? "Reopen" : "Resolve"}
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAction("ARCHIVE")}
                  className="px-2 py-1 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] text-[11px] font-semibold hover:bg-[#F3F3F3] dark:hover:bg-[#13243F]"
                >
                  Archive
                </button>
                <button className="p-1.5 rounded-[4px] hover:bg-[#F3F3F3] dark:hover:bg-[#13243F] transition-colors">
                  <Phone className="w-4 h-4 text-[#008069]" />
                </button>
                <button className="p-1.5 rounded-[4px] hover:bg-[#F3F3F3] dark:hover:bg-[#13243F] transition-colors">
                  <Video className="w-4 h-4 text-[#008069]" />
                </button>
                <button className="p-1.5 rounded-[4px] hover:bg-[#F3F3F3] dark:hover:bg-[#13243F] transition-colors">
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-5 overflow-y-auto space-y-3.5 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:16px_16px] dark:bg-none">
              {loadingThread ? (
                <div className="text-center text-xs text-gray-500 py-8">Loading message history...</div>
              ) : threadError ? (
                <div className="p-4 bg-white dark:bg-[#0E1C33] rounded-[4px] text-center space-y-2 border border-red-200">
                  <p className="text-xs text-red-600">{threadError}</p>
                  <button
                    type="button"
                    onClick={() => loadActiveThread(activeConversation.id)}
                    className="px-3 py-1 rounded bg-[#008069] text-white text-xs font-semibold"
                  >
                    Retry
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center text-xs text-gray-500 py-8">No messages in this conversation yet.</div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.direction === "OUTBOUND";
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMe ? "justify-end" : "justify-start"} items-end gap-2`}
                    >
                      <div
                        className={`max-w-md rounded-[4px] p-3 text-xs shadow-2xs relative ${
                          isMe
                            ? "bg-[#D9FDD3] dark:bg-[#005C4B] text-[#181818] dark:text-[#E7ECF1] border border-emerald-300/40 dark:border-emerald-800/40"
                            : "bg-white dark:bg-[#1F2C34] text-[#181818] dark:text-[#E7ECF1] border border-[#E5E5E5] dark:border-[#22365A]"
                        }`}
                      >
                        <div className="whitespace-pre-line leading-relaxed">
                          {msg.textBody || (msg.templateName ? `[Template: ${msg.templateName}]` : `[${msg.type}]`)}
                        </div>
                        <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-gray-500 dark:text-gray-400">
                          <span className="font-mono">
                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                          {isMe && (
                            msg.status === "QUEUED" ? (
                              <Clock className="w-3 h-3 text-gray-400" />
                            ) : (
                              <CheckCheck className={`w-3.5 h-3.5 ${msg.status === "READ" ? "text-[#3B82F6]" : "text-gray-400"}`} />
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 bg-white dark:bg-[#0E1C33] border-t border-[#E5E5E5] dark:border-[#22365A] space-y-2">
              {sendError && (
                <div className="p-2 rounded-[4px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {sendError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSendError(null)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFlowModal(true)}
                  className="h-7 px-2.5 rounded-[4px] border border-[#008069] text-[#008069] dark:text-[#00A884] bg-[#E7F7EF]/50 dark:bg-emerald-950/40 text-[11px] font-semibold flex items-center gap-1.5 hover:bg-[#E7F7EF] transition-colors"
                >
                  <Zap className="w-3 h-3 text-[#008069]" />
                  <span>Send WhatsApp Flow</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTemplateModal(true)}
                  className="h-7 px-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] text-[#444444] dark:text-gray-300 bg-white dark:bg-[#13243F] text-[11px] font-semibold flex items-center gap-1.5 hover:bg-[#F3F3F3] transition-colors"
                >
                  <LayoutGrid className="w-3 h-3 text-[#008069]" />
                  <span>Select Template</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button type="button" className="p-1.5 text-gray-400 hover:text-gray-600 rounded-[4px]">
                  <Smile className="w-4 h-4" />
                </button>
                <button type="button" className="p-1.5 text-gray-400 hover:text-gray-600 rounded-[4px]">
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  placeholder={
                    activeConversation.serviceWindow?.isOpen
                      ? "Type a WhatsApp message..."
                      : "24h window expired — send an approved template"
                  }
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                  className="flex-1 h-8 px-3 text-xs bg-[#F3F3F3] dark:bg-[#13243F] border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] text-[#181818] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#008069]"
                />
                <button
                  type="button"
                  onClick={handleSendMessage}
                  disabled={isSending}
                  className="h-8 w-8 rounded-[4px] bg-[#008069] hover:bg-[#075E54] disabled:opacity-50 text-white flex items-center justify-center transition-colors shadow-2xs shrink-0"
                  title="Send Message"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* COLUMN 3: Contact Details Inspector */}
      <div className="w-72 border-l border-[#E5E5E5] dark:border-[#22365A] p-4 overflow-y-auto space-y-4 shrink-0 bg-white dark:bg-[#0E1C33]">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xs text-[#181818] dark:text-white">Customer Profile</h3>
          <span className={`w-2 h-2 rounded-full ${wsConnected ? "bg-[#25D366] animate-pulse" : "bg-gray-400"}`} />
        </div>

        {activeConversation ? (
          <>
            <div className="text-center pb-3 border-b border-[#E5E5E5] dark:border-[#22365A]">
              <div className="w-12 h-12 mx-auto rounded-[4px] bg-[#E7F7EF] text-[#008069] font-bold text-base flex items-center justify-center border border-[#008069]/20">
                {displayName(activeConversation).charAt(0).toUpperCase()}
              </div>
              <h4 className="font-bold text-xs text-[#181818] dark:text-white mt-2">
                {displayName(activeConversation)}
              </h4>
              <span className="text-[11px] text-gray-400 font-mono">
                {activeConversation.customerPhone}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <span className="text-[10px] text-[#6B6B6B] font-medium uppercase">Phone Number</span>
                <div className="font-mono font-semibold text-[#181818] dark:text-gray-200 mt-0.5">
                  {activeConversation.customerPhone}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#6B6B6B] font-medium uppercase">Email Address</span>
                <div className="text-gray-500 mt-0.5">
                  {activeConversation.contact?.email || activeConversation.lead?.email || "Not provided"}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#6B6B6B] font-medium uppercase">24h Service Window</span>
                <div className="text-gray-600 dark:text-gray-300 mt-0.5">
                  {activeConversation.serviceWindow?.isOpen ? "Open" : "Expired (Template Required)"}
                </div>
              </div>
            </div>

            {activeConversation.lead?.id && (
              <a
                href={`/crm-leads?leadId=${encodeURIComponent(activeConversation.lead.id)}`}
                className="w-full h-8 px-3 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white font-semibold text-xs shadow-2xs flex items-center justify-center gap-1.5 transition-all"
              >
                <span>Open in CRM Leads</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </>
        ) : (
          <p className="text-xs text-gray-500">No active customer selected.</p>
        )}
      </div>

      {/* POPUP 3: Start New Chat Modal */}
      {showNewChatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(29,45,62,0.42)] dark:bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] p-5 max-w-md w-full shadow-xl border border-[#E5E5E5] dark:border-[#22365A] space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#E5E5E5] dark:border-[#22365A]">
              <h3 className="text-sm font-bold text-[#181818] dark:text-white">Start New WhatsApp Chat</h3>
              <button type="button" onClick={() => setShowNewChatModal(false)} className="p-1 text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            {newChatError && (
              <div className="p-2.5 rounded-[4px] bg-red-50 border border-red-200 text-xs text-red-700">
                {newChatError}
              </div>
            )}
            <div className="space-y-2.5">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Phone Number *
                </label>
                <input
                  type="text"
                  placeholder="+91 9876543210"
                  value={newChatPhone}
                  onChange={(e) => setNewChatPhone(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs font-mono border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#13243F] text-[#181818] dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Customer Name (optional)
                </label>
                <input
                  type="text"
                  placeholder="Enter customer name"
                  value={newChatName}
                  onChange={(e) => setNewChatName(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#13243F] text-[#181818] dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewChatModal(false)}
                className="h-8 px-3.5 rounded-[4px] border border-gray-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={startingChat}
                onClick={async () => {
                  if (!newChatPhone.trim()) {
                    setNewChatError("Please enter a phone number.");
                    return;
                  }
                  setStartingChat(true);
                  setNewChatError(null);
                  try {
                    const phone = newChatPhone.trim().startsWith("+")
                      ? newChatPhone.trim()
                      : `+91${newChatPhone.trim()}`;
                    const res = await whatsappService.startConversation({
                      customerPhone: phone,
                      customerName: newChatName.trim() || undefined,
                    });
                    setShowNewChatModal(false);
                    setNewChatPhone("");
                    setNewChatName("");
                    if (res?.conversation?.id) {
                      setActiveChatId(res.conversation.id);
                    }
                    await loadConversations();
                  } catch (err: any) {
                    setNewChatError(
                      err?.response?.data?.error?.message ||
                        err?.response?.data?.message ||
                        err?.message ||
                        "Failed to start conversation."
                    );
                  } finally {
                    setStartingChat(false);
                  }
                }}
                className="h-8 px-4 rounded-[4px] bg-[#008069] hover:bg-[#075E54] disabled:opacity-50 text-white text-xs font-semibold"
              >
                {startingChat ? "Starting..." : "Start Chat"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP 1: Send WhatsApp Flow Modal (Explicitly unavailable for inline sendMessage) */}
      {showFlowModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(29,45,62,0.42)] dark:bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] p-5 max-w-md w-full shadow-xl border border-[#E5E5E5] dark:border-[#22365A]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] dark:border-[#22365A]">
              <h3 className="text-sm font-bold text-[#181818] dark:text-white">
                Send WhatsApp Interactive Flow
              </h3>
              <button type="button" onClick={() => setShowFlowModal(false)} className="p-1 text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-[4px] mt-3 border border-amber-200">
              Inline interactive Flow dispatch from Inbox is not supported by the current backend `sendMessageSchema` (`TEXT | TEMPLATE | IMAGE | DOCUMENT | VIDEO | AUDIO`). Please use an approved Template with a Flow button instead.
            </p>
            <div className="flex justify-end mt-4">
              <button
                type="button"
                onClick={() => setShowFlowModal(false)}
                className="h-8 px-4 rounded-[4px] border border-[#C9C9C9] text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP 2: Select Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(29,45,62,0.42)] dark:bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] p-5 max-w-2xl w-full shadow-xl border border-[#E5E5E5] dark:border-[#22365A]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] dark:border-[#22365A]">
              <h3 className="text-sm font-bold text-[#181818] dark:text-white">Select Approved Template</h3>
              <button type="button" onClick={() => setShowTemplateModal(false)} className="p-1 text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 pt-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search templates..."
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-[#13243F] border border-[#747474] rounded-[4px] text-[#181818] dark:text-white"
                />
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {templates.length === 0 ? (
                  <p className="text-xs text-gray-500 p-3 text-center">No templates available.</p>
                ) : (
                  templates
                    .filter((t) => t.name.toLowerCase().includes(templateSearch.toLowerCase()))
                    .map((tpl) => (
                      <div
                        key={tpl.id}
                        onClick={() => setSelectedTemplate(tpl)}
                        className={`p-2 rounded-[4px] flex items-center justify-between cursor-pointer border transition-all ${
                          selectedTemplate?.id === tpl.id
                            ? "bg-[#E7F7EF] dark:bg-emerald-950/40 border-[#008069] font-semibold text-[#008069]"
                            : "border-transparent hover:bg-[#F3F3F3] dark:hover:bg-[#13243F]"
                        }`}
                      >
                        <span className="text-xs">{tpl.name}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded-[2px] bg-pink-50 text-pink-700 font-semibold border border-pink-200">
                          {tpl.category} ({tpl.status})
                        </span>
                      </div>
                    ))
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5E5E5] dark:border-[#22365A] mt-4">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="h-8 px-4 rounded-[4px] border border-[#C9C9C9] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedTemplate || isSending}
                onClick={() => selectedTemplate && handleSelectAndSendTemplate(selectedTemplate)}
                className="h-8 px-5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] disabled:opacity-50 text-white font-semibold text-xs shadow-2xs"
              >
                Send Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
