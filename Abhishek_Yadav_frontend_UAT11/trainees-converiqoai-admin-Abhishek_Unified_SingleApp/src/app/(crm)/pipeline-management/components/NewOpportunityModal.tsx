"use client";

import React, { useState } from "react";
import { X, Briefcase, Plus } from "lucide-react";
import { OpportunityItem, PipelineStageId } from "./OpportunityCard";

export interface NewOpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultStage?: PipelineStageId;
  onCreate: (opp: OpportunityItem) => void;
}

export default function NewOpportunityModal({
  isOpen,
  onClose,
  defaultStage = "new_leads",
  onCreate,
}: NewOpportunityModalProps) {
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [leadName, setLeadName] = useState("");
  const [amount, setAmount] = useState<number>(25000);
  const [stage, setStage] = useState<PipelineStageId>(defaultStage);
  const [closeDate, setCloseDate] = useState("30 Nov 2026");
  const [priority, setPriority] = useState<OpportunityItem["priority"]>("High");
  const [ownerName, setOwnerName] = useState("Rahul Verma");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !companyName.trim()) return;

    const newDeal: OpportunityItem = {
      id: `deal-${Date.now()}`,
      title: title.trim(),
      companyName: companyName.trim(),
      leadName: leadName.trim() || "Decision Maker",
      amount: Number(amount) || 10000,
      currency: "$",
      stage,
      closeDate,
      priority,
      probability: stage === "closed_won" ? 100 : stage === "negotiation" ? 85 : 50,
      ownerName: ownerName.trim() || "Sales Rep",
    };

    onCreate(newDeal);
    onClose();
  };

  const stagesList: Array<{ id: PipelineStageId; label: string }> = [
    { id: "new_leads", label: "New Leads" },
    { id: "contacted", label: "Contacted" },
    { id: "meeting_scheduled", label: "Meeting Scheduled" },
    { id: "proposal_sent", label: "Proposal Sent" },
    { id: "negotiation", label: "Negotiation" },
    { id: "closed_won", label: "Closed Won" },
    { id: "closed_lost", label: "Closed Lost" },
  ];

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--ui-scrim, rgba(29,45,62,0.42))" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[500px] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between p-3.5 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[#0B5FD3]" />
            <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white m-0">
              Create New Opportunity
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

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Deal Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Enterprise Voice Bot Implementation"
              className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Global Freight Ltd"
                className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Primary Contact
              </label>
              <input
                type="text"
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="e.g. Ankit Sharma"
                className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Deal Amount ($) *
              </label>
              <input
                type="number"
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Pipeline Stage
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as PipelineStageId)}
                className="w-full h-8 text-xs px-2 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 capitalize"
              >
                {stagesList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Expected Close Date
              </label>
              <input
                type="text"
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
                className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as OpportunityItem["priority"])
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

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Deal Owner
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full h-8 text-xs px-2.5 rounded-[var(--radius-md,4px)] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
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
              <Plus className="w-3.5 h-3.5" />
              <span>Create Deal</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
