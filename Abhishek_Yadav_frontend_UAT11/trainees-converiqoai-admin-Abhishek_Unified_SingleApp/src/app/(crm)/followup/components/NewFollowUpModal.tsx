"use client";

import React, { useState } from "react";
import { X, CalendarClock, Phone, Mail, User, Clock } from "lucide-react";
import { FollowUpRecord, FollowUpStatus } from "@/types/crmOperations";
import Button from "@/components/ui/button/Button";

export interface NewFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: FollowUpRecord) => void;
}

export default function NewFollowUpModal({
  isOpen,
  onClose,
  onSave,
}: NewFollowUpModalProps) {
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [type, setType] = useState<"Call" | "Email" | "Meeting" | "Walkin">("Call");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("10:00 AM");
  const [agent, setAgent] = useState("Charles Hamilton");
  const [subStatus, setSubStatus] = useState("Interested");
  const [reason, setReason] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;

    const newRecord: FollowUpRecord = {
      id: `flw-${Date.now()}`,
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim() || `${contactName.toLowerCase().replace(/\s+/g, "")}@example.com`,
      type,
      scheduledAt: `${scheduledDate || "24/10/2026"}, ${scheduledTime}`,
      scheduledTimestamp: Date.now() + 86400000,
      ageCountdown: "1d 0h : 00m : 00s",
      isOverdue: false,
      status: "Planned",
      subStatus,
      agent,
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      createdBy: agent,
      reason: reason.trim() || "Scheduled follow-up discussion.",
    };

    onSave(newRecord);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.45))" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-3.5 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-[var(--radius-sm,2px)] bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white m-0">
                Schedule New Follow-Up
              </h3>
              <p className="text-[11px] text-gray-500 m-0">
                Create a time-sensitive follow-up activity with automated countdown.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Contact Name *
              </label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Ramesh Kumar"
                className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contact@domain.com"
                className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Activity Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full h-8 px-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              >
                <option value="Call">Call</option>
                <option value="Email">Email</option>
                <option value="Meeting">Meeting</option>
                <option value="Walkin">Walk-in to office</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Scheduled Date *
              </label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Scheduled Time
              </label>
              <input
                type="text"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                placeholder="e.g. 02:30 PM"
                className="w-full h-8 px-2.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Assigned Agent
              </label>
              <select
                value={agent}
                onChange={(e) => setAgent(e.target.value)}
                className="w-full h-8 px-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              >
                <option value="Charles Hamilton">Charles Hamilton</option>
                <option value="Abhishek Gupta">Abhishek Gupta</option>
                <option value="Aastha Goyal">Aastha Goyal</option>
                <option value="Ajay Kumar">Ajay Kumar</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Sub-Status
              </label>
              <select
                value={subStatus}
                onChange={(e) => setSubStatus(e.target.value)}
                className="w-full h-8 px-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              >
                <option value="Interested">Interested</option>
                <option value="Payment Done">Payment Done</option>
                <option value="Walkin to office">Walkin to office</option>
                <option value="Profile Received">Profile Received</option>
                <option value="New Untouched">New Untouched</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Follow-up Reason & Details
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Follow-up regarding license renewal and seat expansion."
              className="w-full p-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
          </div>

          <div className="pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300"
            >
              Cancel
            </button>
            <Button variant="primary" size="md" type="submit">
              Schedule Follow-up
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
