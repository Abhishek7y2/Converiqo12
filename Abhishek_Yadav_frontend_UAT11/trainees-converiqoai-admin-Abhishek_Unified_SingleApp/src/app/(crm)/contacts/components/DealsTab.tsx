"use client";

import React, { useState, useEffect, useCallback } from "react";
import apiClient from "@/services/api/api-client";
import { CrmContactRecord } from "@/types/contact";
import { Plus, X } from "lucide-react";

export interface DealItem {
  id: string;
  name: string;
  priority: string;
  status: string;
  validTill: string;
  amount: number;
  assignee: string;
}

interface DealsTabProps {
  contactId: string;
  contact: CrmContactRecord;
  onNotify?: (msg: string) => void;
}

export default function DealsTab({ contactId, contact, onNotify }: DealsTabProps) {
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNewDealModalOpen, setIsNewDealModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newDealForm, setNewDealForm] = useState({
    name: "",
    priority: "Medium" as "Low" | "Medium" | "High",
    amount: 0,
    validTill: "",
  });

  const fetchDeals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(
        `/api/v1/deals?contactId=${encodeURIComponent(contactId)}`
      );
      const raw = res.data?.deals || res.data?.data || res.data?.items || [];
      const mapped: DealItem[] = (Array.isArray(raw) ? raw : []).map((d: any) => ({
        id: String(d.id),
        name: d.title || d.name || "Untitled Deal",
        priority: d.priority || "Medium",
        status: d.stage?.name || d.status || "OPEN",
        validTill: d.expectedCloseDate
          ? new Date(d.expectedCloseDate).toLocaleDateString()
          : "—",
        amount: Number(d.value ?? d.amount ?? 0),
        assignee: d.assignedUser?.name || d.assignee || contact.assignee || "Unassigned",
      }));
      setDeals(mapped);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load deals");
    } finally {
      setLoading(false);
    }
  }, [contactId, contact.assignee]);

  useEffect(() => {
    void fetchDeals();
  }, [fetchDeals]);

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDealForm.name.trim()) return;
    setSaving(true);
    try {
      await apiClient.post("/api/v1/deals", {
        title: newDealForm.name.trim(),
        value: Number(newDealForm.amount) || 0,
        priority: newDealForm.priority.toUpperCase(),
        contactId,
        organizationId: contact.accountId || undefined,
        expectedCloseDate: newDealForm.validTill || undefined,
      });
      setIsNewDealModalOpen(false);
      setNewDealForm({ name: "", priority: "Medium", amount: 0, validTill: "" });
      onNotify?.("Deal created.");
      await fetchDeals();
    } catch (err: any) {
      onNotify?.(err?.response?.data?.message || err?.message || "Failed to create deal");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full pt-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-gray-800 dark:text-gray-200">
          Deals ({deals.length})
        </h3>
        <button
          type="button"
          onClick={() => setIsNewDealModalOpen(true)}
          className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Deal</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void fetchDeals()} className="underline font-semibold">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">Loading deals...</div>
      ) : deals.length === 0 ? (
        <div className="py-12 text-center text-xs text-gray-500 border border-dashed border-gray-200 rounded-lg">
          No deals linked to this contact yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {deals.map((deal) => (
            <div
              key={deal.id}
              className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between text-xs"
            >
              <div>
                <div className="font-semibold text-gray-800 dark:text-gray-100">{deal.name}</div>
                <div className="text-gray-500">
                  {deal.status} • Priority: {deal.priority} • Close: {deal.validTill}
                </div>
              </div>
              <div className="font-bold text-gray-900 dark:text-gray-100">
                ₹{deal.amount.toLocaleString("en-IN")}
              </div>
            </div>
          ))}
        </div>
      )}

      {isNewDealModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateDeal(e)}
            className="w-full max-w-md bg-white dark:bg-gray-900 rounded-lg p-5 space-y-3 shadow-xl border border-gray-200 dark:border-gray-700"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">Create Deal</h4>
              <button type="button" onClick={() => setIsNewDealModalOpen(false)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Deal Title *"
              value={newDealForm.name}
              onChange={(e) => setNewDealForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Amount (₹)"
                value={newDealForm.amount}
                onChange={(e) => setNewDealForm((p) => ({ ...p, amount: Number(e.target.value) }))}
                className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
              />
              <select
                value={newDealForm.priority}
                onChange={(e) =>
                  setNewDealForm((p) => ({
                    ...p,
                    priority: e.target.value as "Low" | "Medium" | "High",
                  }))
                }
                className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
            <input
              type="date"
              value={newDealForm.validTill}
              onChange={(e) => setNewDealForm((p) => ({ ...p, validTill: e.target.value }))}
              className="w-full h-9 px-3 rounded border border-gray-200 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsNewDealModalOpen(false)}
                className="px-3 py-1.5 rounded border text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-1.5 rounded bg-[#137BFF] text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Deal"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
