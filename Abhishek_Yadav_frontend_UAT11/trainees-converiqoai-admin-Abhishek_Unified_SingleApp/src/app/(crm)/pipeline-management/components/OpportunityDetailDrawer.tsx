"use client";

import React, { useState } from "react";
import {
  X,
  Briefcase,
  Trash2,
  Save,
} from "lucide-react";
import { OpportunityItem, PipelineStageId } from "./OpportunityCard";

export interface OpportunityDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  opportunity: OpportunityItem | null;
  onSave: (updated: OpportunityItem) => void;
  onDelete?: (id: string) => void;
}

export default function OpportunityDetailDrawer({
  isOpen,
  onClose,
  opportunity,
  onSave,
  onDelete,
}: OpportunityDetailDrawerProps) {
  const [formData, setFormData] = useState<OpportunityItem>(
    opportunity || {
      id: "",
      title: "",
      companyName: "",
      leadName: "",
      amount: 0,
      currency: "$",
      stage: "new_leads",
      closeDate: "",
      ownerName: "",
      priority: "Normal",
      probability: 50,
    }
  );

  React.useEffect(() => {
    if (opportunity) {
      setFormData(opportunity);
    }
  }, [opportunity]);

  if (!isOpen || !opportunity) return null;

  const handleStageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData({ ...formData, stage: e.target.value as PipelineStageId });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  const stagesList: Array<{ id: PipelineStageId; label: string }> = [
    { id: "new_leads", label: "New Leads" },
    { id: "contacted", label: "Contacted" },
    { id: "meeting_scheduled", label: "Meeting Scheduled" },
    { id: "proposal_sent", label: "Proposal Sent" },
    { id: "negotiation", label: "Negotiation" },
    { id: "closed_won", label: "Closed Won" },
  ];

  return (
    <div
      className="fixed inset-0 z-[10000] flex justify-end"
      style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.42))" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="h-full w-full max-w-[500px] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] border-l border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex shrink-0 items-center justify-between p-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-[var(--radius-md,4px)] bg-blue-100 dark:bg-blue-900/40 text-[#0B5FD3] flex items-center justify-center font-bold">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400 block">
                Opportunity Details
              </span>
              <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white m-0 truncate max-w-[340px]">
                {formData.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Deal Title */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Opportunity Name *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
          </div>

          {/* Deal Value & Probability */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Deal Amount ($) *
              </label>
              <input
                type="number"
                required
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Win Probability ({formData.probability}%)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={formData.probability}
                onChange={(e) => setFormData({ ...formData, probability: Number(e.target.value) })}
                className="w-full mt-2"
              />
            </div>
          </div>

          {/* Pipeline Stage */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Pipeline Stage
            </label>
            <select
              value={formData.stage}
              onChange={handleStageChange}
              className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 capitalize font-medium"
            >
              {stagesList.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          {/* Associated Company & Lead */}
          <div className="p-3 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-gray-200 dark:border-gray-700 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 block">
              Associated Customer
            </span>
            <div className="flex items-center justify-between">
              <span className="text-gray-600 dark:text-gray-400">Company:</span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {formData.companyName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600 dark:text-gray-400">Primary Contact:</span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {formData.leadName}
              </span>
            </div>
          </div>

          {/* Close Date & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Expected Close Date
              </label>
              <input
                type="text"
                value={formData.closeDate}
                onChange={(e) => setFormData({ ...formData, closeDate: e.target.value })}
                placeholder="e.g. 15 Nov 2026"
                className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) =>
                  setFormData({ ...formData, priority: e.target.value as OpportunityItem["priority"] })
                }
                className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              >
                <option>Urgent</option>
                <option>High</option>
                <option>Normal</option>
                <option>Low</option>
              </select>
            </div>
          </div>

          {/* Owner */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Opportunity Owner
            </label>
            <input
              type="text"
              value={formData.ownerName}
              onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
              className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Internal Deal Notes
            </label>
            <textarea
              rows={3}
              value={formData.notes || ""}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Commercial terms, competitor analysis, discount authorizations..."
              className="w-full text-xs p-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 resize-none"
            />
          </div>

          {/* Footer Save & Delete */}
          <div className="flex items-center justify-between pt-4 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            {onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(formData.id);
                  onClose();
                }}
                className="text-xs text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-[32px] px-3.5 text-xs rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-[32px] px-4 text-xs font-semibold rounded-[var(--radius-md,4px)] bg-[#0B5FD3] text-white hover:bg-[#094cb0] inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Deal</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
