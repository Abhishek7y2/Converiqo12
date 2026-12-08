"use client";

import React, { useState } from "react";
import {
  FileText,
  Phone,
  MessageSquare,
  Mail,
  CheckSquare,
  Send,
  Loader2,
  Calendar,
} from "lucide-react";

export type ComposerTab = "note" | "call" | "whatsapp" | "email" | "task";

export interface ActivityComposerProps {
  onAddNote: (content: string) => Promise<boolean>;
  onLogCall?: (callData: { duration: string; summary: string; disposition: string }) => Promise<boolean>;
  onSendWhatsApp?: (message: string) => Promise<boolean>;
  onSendEmail?: (emailData: { subject: string; body: string }) => Promise<boolean>;
  onAddTask?: (taskData: { title: string; dueDate: string; priority: string }) => Promise<boolean>;
  isSubmitting?: boolean;
}

export default function ActivityComposer({
  onAddNote,
  onLogCall,
  onSendWhatsApp,
  onSendEmail,
  onAddTask,
  isSubmitting = false,
}: ActivityComposerProps) {
  const [activeTab, setActiveTab] = useState<ComposerTab>("note");
  const [noteText, setNoteText] = useState("");
  const [callSummary, setCallSummary] = useState("");
  const [callDuration, setCallDuration] = useState("5m");
  const [callDisposition, setCallDisposition] = useState("Connected - Interested");
  const [waMessage, setWaMessage] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskPriority, setTaskPriority] = useState("Normal");
  const [busy, setBusy] = useState(false);

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim() || busy) return;
    setBusy(true);
    const ok = await onAddNote(noteText.trim());
    if (ok) setNoteText("");
    setBusy(false);
  };

  const handleCallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callSummary.trim() || busy || !onLogCall) return;
    setBusy(true);
    const ok = await onLogCall({
      duration: callDuration,
      summary: callSummary.trim(),
      disposition: callDisposition,
    });
    if (ok) setCallSummary("");
    setBusy(false);
  };

  const handleWaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waMessage.trim() || busy || !onSendWhatsApp) return;
    setBusy(true);
    const ok = await onSendWhatsApp(waMessage.trim());
    if (ok) setWaMessage("");
    setBusy(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailSubject.trim() || !emailBody.trim() || busy || !onSendEmail) return;
    setBusy(true);
    const ok = await onSendEmail({
      subject: emailSubject.trim(),
      body: emailBody.trim(),
    });
    if (ok) {
      setEmailSubject("");
      setEmailBody("");
    }
    setBusy(false);
  };

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || busy || !onAddTask) return;
    setBusy(true);
    const ok = await onAddTask({
      title: taskTitle.trim(),
      dueDate: taskDueDate || new Date(Date.now() + 86400000).toISOString().split("T")[0],
      priority: taskPriority,
    });
    if (ok) {
      setTaskTitle("");
      setTaskDueDate("");
    }
    setBusy(false);
  };

  const tabs: Array<{ id: ComposerTab; label: string; icon: React.ReactNode }> = [
    { id: "note", label: "Add Note", icon: <FileText className="w-3.5 h-3.5" /> },
    { id: "call", label: "Log Call", icon: <Phone className="w-3.5 h-3.5" /> },
    { id: "whatsapp", label: "WhatsApp", icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: "email", label: "Email", icon: <Mail className="w-3.5 h-3.5" /> },
    { id: "task", label: "Task", icon: <CheckSquare className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-[var(--ui-shadow-card)] overflow-hidden">
      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] px-2 pt-1.5 overflow-x-auto hide-scrollbar">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={[
                "h-[30px] px-3 text-xs font-medium rounded-t-[var(--radius-md,4px)] transition-colors shrink-0",
                "inline-flex items-center gap-1.5 focus:outline-none",
                active
                  ? "bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] text-[#0B5FD3] dark:text-[#8eb0ff] font-semibold border-t-2 border-t-[#0B5FD3]"
                  : "text-[var(--ui-text-sub,#444)] dark:text-gray-400 hover:text-[var(--ui-text,#181818)] dark:hover:text-white",
              ].join(" ")}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Composer Body */}
      <div className="p-3">
        {activeTab === "note" && (
          <form onSubmit={handleNoteSubmit} className="space-y-2.5">
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write an internal note about this lead (e.g. key requirements, customer objections, next steps)..."
              className="w-full text-xs p-2.5 rounded-[var(--radius-md,4px)] border border-[var(--ui-input-border,#747474)]/40 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B5FD3] resize-none"
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)]">
                Visible to all sales team members
              </span>
              <button
                type="submit"
                disabled={!noteText.trim() || busy || isSubmitting}
                className="h-[30px] px-3.5 text-xs font-medium rounded-[var(--radius-md,4px)] bg-[#0B5FD3] hover:bg-[#094cb0] text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {busy || isSubmitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                <span>Save Note</span>
              </button>
            </div>
          </form>
        )}

        {activeTab === "call" && (
          <form onSubmit={handleCallSubmit} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-gray-500 mb-1 font-medium">Duration</label>
                <input
                  type="text"
                  value={callDuration}
                  onChange={(e) => setCallDuration(e.target.value)}
                  placeholder="e.g. 5m 20s"
                  className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-500 mb-1 font-medium">Outcome</label>
                <select
                  value={callDisposition}
                  onChange={(e) => setCallDisposition(e.target.value)}
                  className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
                >
                  <option>Connected - Interested</option>
                  <option>Connected - Follow-up Needed</option>
                  <option>Left Voicemail</option>
                  <option>No Answer</option>
                  <option>Demo Scheduled</option>
                  <option>Disqualified</option>
                </select>
              </div>
            </div>
            <textarea
              rows={2}
              value={callSummary}
              onChange={(e) => setCallSummary(e.target.value)}
              placeholder="Call summary & key discussion points..."
              className="w-full text-xs p-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 resize-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!callSummary.trim() || busy}
                className="h-[30px] px-3.5 text-xs font-medium rounded-[var(--radius-md,4px)] bg-[#0B5FD3] text-white inline-flex items-center gap-1.5"
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Phone className="w-3 h-3" />}
                <span>Log Call</span>
              </button>
            </div>
          </form>
        )}

        {activeTab === "whatsapp" && (
          <form onSubmit={handleWaSubmit} className="space-y-2.5">
            <textarea
              rows={3}
              value={waMessage}
              onChange={(e) => setWaMessage(e.target.value)}
              placeholder="Type a WhatsApp message to the lead..."
              className="w-full text-xs p-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 resize-none"
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                Sent via WhatsApp Cloud API
              </span>
              <button
                type="submit"
                disabled={!waMessage.trim() || busy}
                className="h-[30px] px-3.5 text-xs font-medium rounded-[var(--radius-md,4px)] bg-[#17793F] hover:bg-[#126333] text-white inline-flex items-center gap-1.5"
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                <span>Send WhatsApp</span>
              </button>
            </div>
          </form>
        )}

        {activeTab === "email" && (
          <form onSubmit={handleEmailSubmit} className="space-y-2">
            <input
              type="text"
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="Email subject line..."
              className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
            <textarea
              rows={3}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              placeholder="Compose email message..."
              className="w-full text-xs p-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 resize-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!emailSubject.trim() || !emailBody.trim() || busy}
                className="h-[30px] px-3.5 text-xs font-medium rounded-[var(--radius-md,4px)] bg-[#0B5FD3] text-white inline-flex items-center gap-1.5"
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Mail className="w-3 h-3" />}
                <span>Send Email</span>
              </button>
            </div>
          </form>
        )}

        {activeTab === "task" && (
          <form onSubmit={handleTaskSubmit} className="space-y-2.5">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Task title (e.g. Schedule discovery call, Send NDA)..."
              className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-gray-500 mb-1 font-medium">Due Date</label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-500 mb-1 font-medium">Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value)}
                  className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
                >
                  <option>Urgent</option>
                  <option>High</option>
                  <option>Normal</option>
                  <option>Low</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!taskTitle.trim() || busy}
                className="h-[30px] px-3.5 text-xs font-medium rounded-[var(--radius-md,4px)] bg-[#0B5FD3] text-white inline-flex items-center gap-1.5"
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Calendar className="w-3 h-3" />}
                <span>Create Task</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

