"use client";

import React, { useState, useEffect, useCallback } from "react";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord } from "@/types/contact";
import { Plus, Calendar, X } from "lucide-react";

export type FollowUpFilter =
  | "PENDING"
  | "MISSED"
  | "PLANNED"
  | "DONE"
  | "CANCELLED"
  | "RESCHEDULED";

export interface FollowUpItem {
  id: string;
  status: string;
  title: string;
  scheduledAt: string;
  assignedTo: string;
  notes?: string;
}

interface FollowUpsTabProps {
  contactId: string;
  contact: CrmContactRecord;
  onNotify?: (msg: string) => void;
}

export default function FollowUpsTab({
  contactId,
  contact,
  onNotify,
}: FollowUpsTabProps) {
  const [activeFilter, setActiveFilter] = useState<FollowUpFilter>("PLANNED");
  const [followups, setFollowups] = useState<FollowUpItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    scheduledAt: "",
    notes: "",
  });

  const fetchFollowUps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(
        `/api/v1/followups?contactId=${encodeURIComponent(contactId)}&limit=50`
      );
      const raw = res.data?.followUps || res.data?.data || res.data?.items || [];
      const mapped: FollowUpItem[] = (Array.isArray(raw) ? raw : []).map((f: any) => ({
        id: String(f.id),
        status: String(f.status || "PLANNED").toUpperCase(),
        title: f.title || f.reason || "Follow-up Call",
        scheduledAt: f.scheduledAt ? new Date(f.scheduledAt).toLocaleString() : "—",
        assignedTo: f.agent || f.assignedUser?.name || contact.assignee || "Unassigned",
        notes: f.notes || "",
      }));
      setFollowups(mapped);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load follow-ups");
    } finally {
      setLoading(false);
    }
  }, [contactId, contact.assignee]);

  useEffect(() => {
    void fetchFollowUps();
  }, [fetchFollowUps]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.scheduledAt) return;
    setSaving(true);
    try {
      await apiClient.post("/api/v1/followups", {
        title: form.title.trim(),
        type: "CALL",
        status: "PLANNED",
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        notes: form.notes || undefined,
        contactId,
        contactName: contact.name,
        contactPhone: contact.phone || undefined,
        contactEmail: contact.email || undefined,
        linkedRecordType: "contact",
        linkedRecordId: contactId,
      });
      setIsScheduleModalOpen(false);
      setForm({ title: "", scheduledAt: "", notes: "" });
      onNotify?.("Follow-up scheduled.");
      await fetchFollowUps();
    } catch (err: any) {
      onNotify?.(err?.response?.data?.message || err?.message || "Failed to schedule follow-up");
    } finally {
      setSaving(false);
    }
  };

  const filterTabs: FollowUpFilter[] = [
    "PLANNED",
    "PENDING",
    "MISSED",
    "DONE",
    "CANCELLED",
    "RESCHEDULED",
  ];

  const filteredItems = followups.filter((item) => item.status === activeFilter);

  return (
    <div className="w-full pt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-gray-100 dark:border-gray-800">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveFilter(tab)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                activeFilter === tab
                  ? "bg-[#137BFF] text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setIsScheduleModalOpen(true)}
          className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Schedule Follow-Up</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchFollowUps()}
            className="underline font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">Loading follow-ups...</div>
      ) : filteredItems.length === 0 ? (
        <div className="py-12 text-center text-xs text-gray-500 border border-dashed border-gray-200 rounded-lg">
          No {activeFilter.toLowerCase()} follow-ups for this contact.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-3">
                <Calendar className="w-4 h-4 text-[#137BFF]" />
                <div>
                  <div className="font-semibold text-gray-800 dark:text-gray-100">{item.title}</div>
                  <div className="text-gray-500">
                    {item.scheduledAt} • {item.assignedTo}
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSchedule(e)}
            className="w-full max-w-md bg-white dark:bg-gray-900 rounded-lg p-5 space-y-3 shadow-xl border border-gray-200 dark:border-gray-700"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">Schedule Follow-Up</h4>
              <button type="button" onClick={() => setIsScheduleModalOpen(false)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Follow-up Title *"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
            />
            <input
              type="datetime-local"
              required
              value={form.scheduledAt}
              onChange={(e) => setForm((p) => ({ ...p, scheduledAt: e.target.value }))}
              className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
            />
            <textarea
              placeholder="Notes (optional)"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full h-20 p-2.5 rounded border border-gray-200 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="px-3 py-1.5 rounded border text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-1.5 rounded bg-[#137BFF] text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? "Scheduling..." : "Schedule"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
