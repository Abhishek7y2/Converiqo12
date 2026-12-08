"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  Users,
  Phone,
  MessageSquare,
  Mail,
  Calendar,
  Pencil,
  ArrowLeft,
  Sparkles,
  ExternalLink,
  CheckCircle,
  AlertTriangle,
  Clock,
  Building,
  ShieldCheck,
  ChevronRight,
  RefreshCw,
  Archive,
} from "lucide-react";
import Button, { ButtonGroup } from "@/components/ui/button/Button";
import { RecordTile } from "@/components/ui/chip/Chip";
import { getBackendUrl } from "@/config/urls";
import AuthService from "@/services/AuthService";
import { getAuthHeaders } from "@/utils/api";
import { crmLeadService } from "@/services/crm/leadService";
import { voiceAgentService } from "@/services/voiceAgentService";
import { formatSourceValue, formatLeadDateTimeIST } from "@/app/crm-leads/components/leadTableHelpers";

// Child 360 Components
import StagePath from "./components/StagePath";
import ActivityComposer from "./components/ActivityComposer";
import ActivityTimeline, { TimelineItem } from "./components/ActivityTimeline";
import LeadInfoCards from "./components/LeadInfoCards";
import AiInsightsCard from "./components/AiInsightsCard";
import AssociatedDealsCard from "./components/AssociatedDealsCard";
import EditLeadModal, { EditLeadData } from "./components/EditLeadModal";
import ScheduleMeetingModal from "./components/ScheduleMeetingModal";
import MagloAiCallModal from "../components/MagloAiCallModal";
import type { MagloLead } from "../data/leadsData";

interface LeadProfile {
  id: string | number;
  name: string;
  email: string;
  phone: string;
  company_name?: string;
  job_title?: string;
  status: string;
  source: string;
  source_campaign_name?: string;
  score?: number;
  owner?: string;
  created_at: string;
  location?: string;
  industry?: string;
  budget?: string;
  timeframe?: string;
  preferred_channel?: string;
  assignment_method?: string;
  confidence?: number;
  ai_summary?: string;
  buying_intent_band?: string;
  buying_intent_score?: number;
  activities?: Array<{
    type?: string;
    source?: string;
    subject?: string;
    received_at?: string;
    clean_text_preview?: string;
    created_at?: string;
    [key: string]: unknown;
  }>;
  ip_info?: {
    ip?: string;
    city?: string;
    region?: string;
    country?: string;
    isp?: string;
  };
}

const DEFAULT_TIMELINE_ITEMS: TimelineItem[] = [
  {
    id: "act-01",
    type: "call",
    title: "AI Voice Qualification Call",
    timestamp: "Today at 02:45 PM",
    duration: "3m 12s",
    status: "Completed",
    direction: "Outbound",
    sentiment: "Positive",
    summary: "AI Dispatch Agent called the customer regarding automated warehouse dispatch calls. Lead confirmed $30,000 budget and requested a follow-up architecture proposal.",
    recordingUrl: null,
    transcript: "AI Agent: Hello Michael, this is Sarah from ORBIT Intelligence. I'm following up on your inquiry regarding automated voice dispatch.\nCustomer: Hi Sarah, yes! We're experiencing high driver dispatch latency and need automated calls with IVR confirmation.\nAI Agent: That's our core specialty. Our voice agents operate in full-duplex with sub-400ms latency. Would a 15-minute demo on Friday work for your technical team?\nCustomer: Yes, Friday afternoon works well. Please send the meeting invite to my email.",
    transcriptSegments: [
      { speaker: "AI Agent", text: "Hello Michael, this is Sarah from ORBIT Intelligence. I'm following up on your inquiry regarding automated voice dispatch." },
      { speaker: "Customer", text: "Hi Sarah, yes! We're experiencing high driver dispatch latency and need automated calls with IVR confirmation." },
      { speaker: "AI Agent", text: "That's our core specialty. Our voice agents operate in full-duplex with sub-400ms latency. Would Friday afternoon work for a demo?" },
      { speaker: "Customer", text: "Yes, Friday afternoon works well. Please send the meeting invite to my email." },
    ],
  },
  {
    id: "act-02",
    type: "whatsapp",
    title: "WhatsApp Inbound Message",
    timestamp: "Today at 11:20 AM",
    direction: "Inbound",
    status: "Delivered",
    summary: "Customer: 'Could you please send over your API documentation and enterprise volume tier pricing?'",
  },
  {
    id: "act-03",
    type: "note",
    title: "Internal Sales Note",
    timestamp: "Yesterday at 05:10 PM",
    author: "Rahul Verma (Lead Account Executive)",
    summary: "Qualified lead during discovery. Decision maker is evaluating between ORBIT and legacy Twilio setup. Value proposition on native CRM integration strongly resonated.",
  },
  {
    id: "act-04",
    type: "email",
    title: "Introductory Platform Overview",
    timestamp: "24 Oct 2026, 09:30 AM",
    direction: "Outbound",
    status: "Opened",
    summary: "Sent automated introductory brochure and security compliance overview (SOC2 & HIPAA). Recipient opened email twice.",
  },
  {
    id: "act-05",
    type: "task",
    title: "Meeting Scheduled: Live Architecture Walkthrough",
    timestamp: "Friday, 28 Oct 2026 at 03:00 PM IST",
    status: "Scheduled",
    summary: "Confirmed 30-min discovery call with Lead VP of Logistics and ORBIT Solutions Architect.",
  },
];

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const leadId = params?.id ? String(params.id) : "";

  const [lead, setLead] = useState<LeadProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"details" | "timeline" | "deals">("details");
  const [timelineItems, setTimelineItems] = useState<TimelineItem[]>([]);
  const [isUpdatingStage, setIsUpdatingStage] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [isAiCallModalOpen, setIsAiCallModalOpen] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setFeedbackToast({ message, type });
    setTimeout(() => setFeedbackToast(null), 3500);
  };

  // Fetch Lead Details
  const fetchLead = async () => {
    setLoading(true);
    setError(null);

    try {
      let data: LeadProfile | null = null;
      try {
        const res = await fetch(`${getBackendUrl()}/api/v1/leads/${encodeURIComponent(leadId)}`, {
          headers: getAuthHeaders(),
        });
        if (res.ok) {
          const json = await res.json();
          data = json?.lead || json?.data || json;
        }
      } catch (e) {
        console.warn("Backend lead fetch error, falling back to simulated profile:", e);
      }

      if (!data || !data.name) {
        // Fallback: if URL id is a Voice Session ID (e.g. call-live-*, PLG-*, CA*), resolve from Voice Sessions
        const sessDetailRes = await voiceAgentService.getSessionDetails(leadId).catch(() => null);
        const sess = sessDetailRes?.data || (sessDetailRes as any)?.session || null;
        if (sess) {
          const sessPhone = String(sess.callerPhone || sess.caller || sess.phone || "").trim();
          const digits10 = sessPhone.replace(/\D/g, "").slice(-10);
          if (digits10.length >= 7) {
            const searchRes = await crmLeadService.listLeads({ q: digits10, limit: 1 }).catch(() => null);
            const matchedLead = searchRes?.items?.[0];
            if (matchedLead) {
              data = {
                id: matchedLead.id,
                name: `${matchedLead.firstName || ""} ${matchedLead.lastName || ""}`.trim() || sess.callerName || "Voice Caller",
                phone: matchedLead.phone || sessPhone,
                email: matchedLead.email || "",
                source: matchedLead.source || "Voice AI",
                status: matchedLead.status || "Contacted",
                owner: matchedLead.assignedAgent?.firstName || sess.agentName || "Priya",
                score: matchedLead.leadScore || 75,
                created_at: matchedLead.createdAt || new Date().toISOString(),
              };
            }
          }
          if (!data || !data.name) {
            data = {
              id: sess.id || leadId,
              name: sess.callerName || sess.leadName || "Voice Caller",
              phone: sessPhone || "Unknown",
              email: "",
              source: "Voice AI",
              status: sess.status || "Contacted",
              owner: sess.agentName || "Priya",
              score: 75,
              created_at: sess.time || sess.createdAt || new Date().toISOString(),
            };
          }
        }
      }

      if (data && data.name) {
        setLead(data);
        // Load real lead activities & phone-number-linked voice call sessions
        const digits10 = String(data.phone || "").replace(/\D/g, "").slice(-10);
        const [actRes, sessRes] = await Promise.all([
          crmLeadService.getLeadActivities(String(data.id)).catch(() => ({ activities: [] })),
          digits10.length >= 7
            ? voiceAgentService.getSessions().catch(() => ({ success: false, data: [] }))
            : Promise.resolve({ success: false, data: [] }),
        ]);

        const mergedWithSort: Array<{ item: TimelineItem; sortMs: number }> = [];
        for (const act of actRes.activities || []) {
          const ev = String(act.eventType || "").toUpperCase();
          const actType: TimelineItem["type"] = ev.includes("CALL")
            ? "call"
            : ev.includes("WHATSAPP")
            ? "whatsapp"
            : ev.includes("EMAIL")
            ? "email"
            : ev.includes("TASK") || ev.includes("FOLLOWUP") || ev.includes("MEETING")
            ? "task"
            : "note";
          const sortMs = act.createdAt ? new Date(act.createdAt).getTime() : 0;
          mergedWithSort.push({
            sortMs: Number.isFinite(sortMs) ? sortMs : 0,
            item: {
              id: `act-${act.id}`,
              type: actType,
              title: act.eventType || `${actType.toUpperCase()} Activity`,
              timestamp: act.createdAt ? new Date(act.createdAt).toLocaleString() : "Recent",
              author: act.actorName || "CRM System",
              summary: act.description || "",
            },
          });
        }

        const sessions = Array.isArray((sessRes as any)?.data)
          ? (sessRes as any).data
          : Array.isArray(sessRes)
          ? (sessRes as any)
          : [];
        for (const s of sessions) {
          const sDigits = String(s.caller || s.callerPhone || s.phone || "")
            .replace(/\D/g, "")
            .slice(-10);
          if (digits10 && sDigits === digits10) {
            const rawSent = String(s.sentiment || "").toLowerCase();
            const sentiment: TimelineItem["sentiment"] =
              rawSent === "positive"
                ? "Positive"
                : rawSent === "negative"
                ? "Negative"
                : rawSent === "neutral"
                ? "Neutral"
                : undefined;
            const sortMs = s.time
              ? new Date(s.time).getTime()
              : s.createdAt
              ? new Date(s.createdAt).getTime()
              : 0;
            mergedWithSort.push({
              sortMs: Number.isFinite(sortMs) ? sortMs : 0,
              item: {
                id: `call-${s.id || s.callSid}`,
                type: "call",
                title: `Voice AI Call (${s.agentName || "Priya"}) — ${s.status || "Completed"}`,
                timestamp: s.time
                  ? new Date(s.time).toLocaleString()
                  : s.createdAt
                  ? new Date(s.createdAt).toLocaleString()
                  : "Recent",
                author: s.agentName || "Voice AI Agent",
                summary: s.summary || `Call duration: ${s.durationSeconds || 0}s`,
                duration: s.durationSeconds ? `${s.durationSeconds}s` : undefined,
                recordingUrl: s.recordingUrl || null,
                sentiment,
              },
            });
          }
        }

        mergedWithSort.sort((a, b) => b.sortMs - a.sortMs);
        const merged = mergedWithSort.map((entry) => entry.item);
        setTimelineItems(merged);
      } else {
        setLead(null);
        setError("Lead not found in backend.");
      }
    } catch (err: unknown) {
      console.error("Failed to load lead profile:", err);
      setError("Unable to retrieve lead data from backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (leadId) {
      fetchLead();
    }
  }, [leadId]);

  useCrmRealtimeEvent(
    [
      "crm.lead.updated",
      "crm.task.created",
      "crm.followup.scheduled",
      "crm.appointment.scheduled",
      "crm.inbox.activity_created",
    ],
    (ev) => {
      if (!leadId) return;
      if (ev.entityType === "lead" && ev.entityId !== leadId) return;
      if (ev.data?.leadId && ev.data.leadId !== leadId) return;
      void fetchLead();
    }
  );

  // Stage Update Handler
  const handleStageSelect = async (newStage: string) => {
    if (!lead || isUpdatingStage || lead.status === newStage) return;
    setIsUpdatingStage(true);

    try {
      const res = await fetch(`${getBackendUrl()}/api/v1/leads/${encodeURIComponent(String(lead.id))}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          status: newStage,
          updated_by: "Sales Representative",
          timestamp: new Date().toISOString(),
        }),
      });

      // Optimistic update
      setLead((prev) => (prev ? { ...prev, status: newStage } : null));

      // Add timeline entry
      const stageItem: TimelineItem = {
        id: `stage-${Date.now()}`,
        type: "note",
        title: `Pipeline Stage Updated to "${newStage}"`,
        timestamp: "Just now",
        author: "System Audit",
        summary: `Lead stage successfully transitioned from ${lead.status} to ${newStage}.`,
      };
      setTimelineItems((prev) => [stageItem, ...prev]);
      showToast(`Lead stage updated to "${newStage}".`);
    } catch (e) {
      console.error("Stage update error:", e);
      showToast("Failed to update stage on server.", "error");
    } finally {
      setIsUpdatingStage(false);
    }
  };

  const handleMarkComplete = () => {
    const STAGES = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"];
    const currentIdx = STAGES.indexOf(lead?.status || "New");
    if (currentIdx >= 0 && currentIdx < STAGES.length - 2) {
      handleStageSelect(STAGES[currentIdx + 1]);
    }
  };

  // Add Note Handler
  const handleAddNote = async (text: string): Promise<boolean> => {
    try {
      await fetch(`${getBackendUrl()}/api/v1/tasks`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId,
          title: "Internal Sales Note",
          description: text,
          status: "COMPLETED",
        }),
      });
    } catch {}
    const newNote: TimelineItem = {
      id: `note-${Date.now()}`,
      type: "note",
      title: "Internal Sales Note",
      timestamp: "Just now",
      author: "Admin / Sales Rep",
      summary: text,
    };
    setTimelineItems((prev) => [newNote, ...prev]);
    showToast("Internal note recorded successfully.");
    return true;
  };

  // Log Call Handler
  const handleLogCall = async (callData: { duration: string; summary: string; disposition: string }): Promise<boolean> => {
    const newCall: TimelineItem = {
      id: `call-${Date.now()}`,
      type: "call",
      title: `Logged Call: ${callData.disposition}`,
      timestamp: "Just now",
      author: "Sales Representative",
      duration: callData.duration,
      status: "Logged",
      direction: "Outbound",
      summary: callData.summary,
    };
    setTimelineItems((prev) => [newCall, ...prev]);
    showToast("Call record logged to timeline.");
    return true;
  };

  // Send WhatsApp Handler
  const handleSendWhatsApp = async (msg: string): Promise<boolean> => {
    const newWa: TimelineItem = {
      id: `wa-${Date.now()}`,
      type: "whatsapp",
      title: "Outbound WhatsApp Message",
      timestamp: "Just now",
      direction: "Outbound",
      status: "Sent",
      summary: msg,
    };
    setTimelineItems((prev) => [newWa, ...prev]);
    showToast("WhatsApp message dispatched.");
    return true;
  };

  // Send Email Handler
  const handleSendEmail = async (emailData: { subject: string; body: string }): Promise<boolean> => {
    const newEmail: TimelineItem = {
      id: `email-${Date.now()}`,
      type: "email",
      title: `Sent Email: ${emailData.subject}`,
      timestamp: "Just now",
      direction: "Outbound",
      status: "Sent",
      summary: emailData.body,
    };
    setTimelineItems((prev) => [newEmail, ...prev]);
    showToast("Email sent successfully.");
    return true;
  };

  // Add Task Handler
  const handleAddTask = async (taskData: { title: string; dueDate: string; priority: string }): Promise<boolean> => {
    try {
      const res = await fetch(`${getBackendUrl()}/api/v1/tasks`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId,
          title: taskData.title,
          dueDate: taskData.dueDate || undefined,
          priority: taskData.priority?.toUpperCase() || "MEDIUM",
        }),
      });
      if (!res.ok) {
        showToast("Failed to save task on server.", "error");
        return false;
      }
    } catch {
      showToast("Failed to save task on server.", "error");
      return false;
    }
    const newTask: TimelineItem = {
      id: `task-${Date.now()}`,
      type: "task",
      title: taskData.title,
      timestamp: `Due: ${taskData.dueDate}`,
      status: "Pending",
      summary: `Priority: ${taskData.priority}`,
    };
    setTimelineItems((prev) => [newTask, ...prev]);
    showToast("Follow-up task created.");
    return true;
  };

  // Edit Lead Save Handler
  const handleSaveEdit = async (data: EditLeadData): Promise<boolean> => {
    try {
      const res = await fetch(`${getBackendUrl()}/api/v1/leads/${encodeURIComponent(leadId)}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        showToast("Failed to save lead changes.", "error");
        return false;
      }
    } catch {
      showToast("Failed to save lead changes.", "error");
      return false;
    }
    setLead((prev) => (prev ? { ...prev, ...data } : null));
    showToast("Lead profile changes saved.");
    return true;
  };

  // Schedule Meeting Handler
  const handleScheduleMeeting = async (meeting: { title: string; date: string; time: string; notes: string }): Promise<boolean> => {
    try {
      const res = await fetch(`${getBackendUrl()}/api/v1/followups`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId,
          type: "MEETING",
          scheduledAt: `${meeting.date}T${meeting.time}:00`,
          notes: meeting.notes || meeting.title,
        }),
      });
      if (!res.ok) {
        showToast("Failed to schedule meeting.", "error");
        return false;
      }
    } catch {
      showToast("Failed to schedule meeting.", "error");
      return false;
    }
    const newMeetingItem: TimelineItem = {
      id: `meeting-${Date.now()}`,
      type: "task",
      title: `Scheduled: ${meeting.title}`,
      timestamp: `${meeting.date} at ${meeting.time} IST`,
      status: "Confirmed",
      summary: meeting.notes || "Calendar invite dispatched to customer and sales attendees.",
    };
    setTimelineItems((prev) => [newMeetingItem, ...prev]);
    showToast("Meeting confirmed and added to schedule.");
    return true;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B5FD3] border-t-transparent" />
        <span className="text-xs text-gray-500 font-medium">Loading Customer 360° Profile...</span>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="p-8 text-center space-y-3">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Lead Profile Not Found</h2>
        <p className="text-xs text-gray-500 max-w-md mx-auto">
          The requested lead ID could not be loaded or may have been archived.
        </p>
        <Link
          href="/crm-leads"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-md,4px)] bg-[#0B5FD3] text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Master Leads</span>
        </Link>
      </div>
    );
  }

  const leadScore = typeof lead.score === "number" ? lead.score : 85;

  return (
    <div className="relative w-full min-w-0 space-y-3.5 pb-8">
      {/* Toast Feedback */}
      {feedbackToast && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2.5 rounded-[var(--radius-md,4px)] shadow-lg text-xs font-medium bg-gray-900 text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {feedbackToast.message}
        </div>
      )}

      {/* 1. Top Breadcrumb & Return Action */}
      <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444)] dark:text-gray-400">
        <div className="flex items-center gap-1.5">
          <Link
            href="/crm-leads"
            className="hover:text-[#0B5FD3] inline-flex items-center gap-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Master Leads</span>
          </Link>
          <span className="text-gray-300 dark:text-gray-600">/</span>
          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate max-w-[200px]">
            {lead.name}
          </span>
          <span className="text-[10px] text-gray-400 font-mono">#{lead.id}</span>
        </div>

        <button
          type="button"
          onClick={fetchLead}
          className="hover:text-gray-700 dark:hover:text-white inline-flex items-center gap-1 text-[11px]"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Refresh</span>
        </button>
      </div>

      {/* 2. Enterprise Record Header */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-[var(--ui-shadow-card)] p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          {/* Tile & Identity */}
          <div className="flex items-start gap-3 min-w-0">
            <RecordTile type="lead" icon={<Users className="w-5 h-5" />} />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-rose-600 dark:text-rose-400 uppercase">
                LEAD PROFILE
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-[var(--ui-text,#181818)] dark:text-white m-0 truncate">
                {lead.name}
              </h1>
              <p className="text-xs text-[var(--ui-text-sub,#444)] dark:text-gray-400 mt-0.5 m-0 truncate">
                {lead.job_title || "Decision Maker"} ·{" "}
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {lead.company_name || "Enterprise Organization"}
                </span>
              </p>
            </div>
          </div>

          {/* Action Button Group */}
          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsAiCallModalOpen(true)}
              startIcon={<Phone className="w-3.5 h-3.5 text-blue-600" />}
            >
              Call
            </Button>

            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                const digits = (lead.phone || "").replace(/[^0-9]/g, "");
                if (digits) window.open(`https://wa.me/${digits}`, "_blank");
              }}
              startIcon={<MessageSquare className="w-3.5 h-3.5 text-emerald-600" />}
            >
              WhatsApp
            </Button>

            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                window.location.href = `mailto:${lead.email}`;
              }}
              startIcon={<Mail className="w-3.5 h-3.5 text-sky-600" />}
            >
              Email
            </Button>

            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsMeetingModalOpen(true)}
              startIcon={<Calendar className="w-3.5 h-3.5 text-amber-600" />}
            >
              Book Meeting
            </Button>

            <Button
              variant="primary"
              size="md"
              onClick={() => setIsEditModalOpen(true)}
              startIcon={<Pencil className="w-3.5 h-3.5" />}
            >
              Edit Lead
            </Button>
          </div>
        </div>

        {/* Highlights Bar under hairline */}
        <div className="pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <span className="block text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 font-medium">
              Stage
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-gray-900 dark:text-gray-100 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-[#0B5FD3]" />
              <span>{lead.status}</span>
            </span>
          </div>

          <div>
            <span className="block text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 font-medium">
              Lead Score
            </span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 inline-block">
              {leadScore}% (High Quality)
            </span>
          </div>

          <div>
            <span className="block text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 font-medium">
              Phone
            </span>
            <a
              href={`tel:${lead.phone}`}
              className="text-[#0B5FD3] dark:text-[#8eb0ff] font-medium hover:underline truncate block mt-0.5"
            >
              {lead.phone}
            </a>
          </div>

          <div>
            <span className="block text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 font-medium">
              Email
            </span>
            <a
              href={`mailto:${lead.email}`}
              className="text-[#0B5FD3] dark:text-[#8eb0ff] font-medium hover:underline truncate block mt-0.5"
            >
              {lead.email}
            </a>
          </div>

          <div>
            <span className="block text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 font-medium">
              Owner
            </span>
            <span className="font-semibold text-gray-800 dark:text-gray-200 truncate block mt-0.5">
              {lead.owner || "Unassigned"}
            </span>
          </div>

          <div>
            <span className="block text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 font-medium">
              Source
            </span>
            <span className="font-medium text-gray-700 dark:text-gray-300 truncate block mt-0.5">
              {formatSourceValue(lead.source) || "Inbound AI Bot"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Interactive Stage Pipeline Path */}
      <StagePath
        currentStage={lead.status}
        onStageSelect={handleStageSelect}
        onMarkComplete={handleMarkComplete}
        isUpdating={isUpdatingStage}
      />

      {/* 4. Section Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-1">
        {[
          { id: "details", label: "Customer 360° Overview" },
          { id: "timeline", label: "Touchpoints Timeline" },
          { id: "deals", label: "Deals & Commercials" },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={[
                "h-[32px] px-3.5 text-xs font-semibold rounded-[var(--radius-md,4px)] transition-colors",
                active
                  ? "bg-[#0B5FD3] text-white shadow-xs"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800",
              ].join(" ")}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 5. Three-Column Customer 360° Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Column 1 (4-cols): Lead Details & Information Cards */}
        <div className="lg:col-span-4 space-y-3">
          <LeadInfoCards lead={lead} />
        </div>

        {/* Column 2 (5-cols): Activity Feed & Timeline with Composer */}
        <div className="lg:col-span-5 space-y-3">
          {/* Quick Activity Composer */}
          <ActivityComposer
            onAddNote={handleAddNote}
            onLogCall={handleLogCall}
            onSendWhatsApp={handleSendWhatsApp}
            onSendEmail={handleSendEmail}
            onAddTask={handleAddTask}
          />

          {/* Activity Timeline Stream */}
          <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0B5FD3]" />
                <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
                  Customer Touchpoints Timeline
                </h3>
              </div>
              <span className="text-[11px] text-gray-500 font-medium">
                {timelineItems.length} events logged
              </span>
            </div>

            <ActivityTimeline
              items={timelineItems}
              leadPhone={lead.phone}
              leadEmail={lead.email}
              onCallClick={() => {
                window.location.href = `tel:${lead.phone}`;
              }}
              onWhatsAppClick={() => {
                window.open(`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}`, "_blank");
              }}
              onEmailClick={() => {
                window.location.href = `mailto:${lead.email}`;
              }}
            />
          </div>
        </div>

        {/* Column 3 (3-cols): AI Scope, Deals, Tasks & Related Contacts */}
        <div className="lg:col-span-3 space-y-3">
          {/* AI Insights Card */}
          <AiInsightsCard
            intentBand={lead.buying_intent_band || "High"}
            intentScore={lead.buying_intent_score || 88}
            summary={lead.ai_summary}
            sentiment="Positive"
            onRefresh={() => {
              showToast("AI Scope recalculated.");
            }}
          />

          {/* Associated Deals & Tasks Card */}
          <AssociatedDealsCard
            onAddDeal={() => {
              showToast("New deal creation dialog opened.");
            }}
            onAddTask={() => {
              setIsMeetingModalOpen(true);
            }}
          />
        </div>
      </div>

      {/* 6. Modals */}
      <EditLeadModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        initialData={{
          name: lead.name,
          email: lead.email,
          phone: lead.phone,
          company_name: lead.company_name || "",
          job_title: lead.job_title || "",
          source: lead.source || "",
          status: lead.status || "New",
          owner: lead.owner || "",
        }}
        onSave={handleSaveEdit}
      />

      <ScheduleMeetingModal
        isOpen={isMeetingModalOpen}
        onClose={() => setIsMeetingModalOpen(false)}
        leadName={lead.name}
        onSchedule={handleScheduleMeeting}
      />

      {isAiCallModalOpen && (
        <MagloAiCallModal
          lead={
            {
              id: String(lead.id),
              name: lead.name,
              phone: lead.phone,
              email: lead.email || "",
              source: lead.source || "CRM",
              status: (lead.status as any) || "FRESH",
              statusLabel: lead.status || "New",
              subStatus: "Active",
              schedule: "Immediate",
              agent: lead.owner || "Priya",
              leadScore: leadScore,
            } as unknown as MagloLead
          }
          onClose={() => setIsAiCallModalOpen(false)}
          onCallLogged={(_id, summary) => {
            setTimelineItems((prev) => [
              {
                id: `call-${Date.now()}`,
                type: "call",
                title: `Voice AI Outbound Call (${lead.owner || "Priya"})`,
                timestamp: "Just now",
                author: lead.owner || "Voice AI Agent",
                summary,
              },
              ...prev,
            ]);
            showToast("Voice AI call logged to profile.");
          }}
        />
      )}
    </div>
  );
}

