"use client";

import React, { useState } from "react";
import { X, Calendar, Clock, Loader2, Check } from "lucide-react";

export interface ScheduleMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  leadName: string;
  onSchedule: (meetingData: {
    title: string;
    date: string;
    time: string;
    notes: string;
  }) => Promise<boolean>;
}

export default function ScheduleMeetingModal({
  isOpen,
  onClose,
  leadName,
  onSchedule,
}: ScheduleMeetingModalProps) {
  const [title, setTitle] = useState(`Discovery & Demo Call with ${leadName}`);
  const [date, setDate] = useState(
    new Date(Date.now() + 86400000).toISOString().split("T")[0]
  );
  const [time, setTime] = useState("14:30");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await onSchedule({ title, date, time, notes });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.42))" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[480px] flex-col overflow-hidden rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] shadow-[var(--ui-shadow-4)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] px-4 py-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0B5FD3]" />
            <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white m-0">
              Schedule Meeting
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Meeting Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Time (IST)
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Agenda & Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Meeting agenda, topics to cover, attendees..."
              className="w-full text-xs p-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-[32px] px-3 text-xs rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-[32px] px-4 text-xs font-semibold rounded-[var(--radius-md,4px)] bg-[#0B5FD3] text-white hover:bg-[#094cb0] inline-flex items-center gap-1.5"
            >
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
              <span>Schedule Meeting</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

