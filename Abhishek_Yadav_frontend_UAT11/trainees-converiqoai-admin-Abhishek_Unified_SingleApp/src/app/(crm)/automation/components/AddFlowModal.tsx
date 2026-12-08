"use client";

import React, { useState } from "react";
import { X, RotateCw, ChevronDown } from "lucide-react";
import { AutomationFlow } from "../data/automationData";

interface AddFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (flow: Omit<AutomationFlow, "id" | "createdAt" | "updatedAt">) => void;
}

export default function AddFlowModal({
  isOpen,
  onClose,
  onSave,
}: AddFlowModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [event, setEvent] = useState("");
  const [activateWorkflow, setActivateWorkflow] = useState(true);
  const [bulkWorkflow, setBulkWorkflow] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onSave({
      name: name.trim(),
      description: description.trim() || "-",
      event: event || "LEAD_REQUEST_STATUS_CHANGE",
      status: activateWorkflow ? "Active" : "Inactive",
      bulkWorkflow,
    });

    setName("");
    setDescription("");
    setEvent("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[500px] bg-white rounded-xl border border-gray-100 shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#EBF3FE] flex items-center justify-center text-[#137BFF]">
              <RotateCw className="w-4 h-4 animate-spin-slow" />
            </div>
            <h3 className="font-semibold text-gray-800 text-[16px]">
              Add New Flow
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[#137BFF] text-white hover:bg-[#0f6de3] flex items-center justify-center transition shadow-2xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Flow Name */}
          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
              Flow Name<span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Enter Flow name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] transition"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Describe the purpose of this flow..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] resize-none transition"
            />
          </div>

          {/* Event */}
          <div>
            <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
              Event<span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                required
                value={event}
                onChange={(e) => setEvent(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-700 outline-none focus:border-[#137BFF] appearance-none cursor-pointer"
              >
                <option value="">Select Event</option>
                <option value="LEAD_REQUEST_STATUS_CHANGE">
                  LEAD_REQUEST_STATUS_CHANGE
                </option>
                <option value="ON_LEAD_CREATION">ON_LEAD_CREATION</option>
                <option value="ON_MISSED_FOLLOWUP">ON_MISSED_FOLLOWUP</option>
                <option value="ON_CALL_LOGGED">ON_CALL_LOGGED</option>
                <option value="ON_APPOINTMENT_SCHEDULED">
                  ON_APPOINTMENT_SCHEDULED
                </option>
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>

          {/* Activate Workflow Toggle */}
          <div className="flex items-center justify-between py-1">
            <span className="text-[13px] font-medium text-gray-700">
              Activate Workflow
            </span>
            <button
              type="button"
              onClick={() => setActivateWorkflow(!activateWorkflow)}
              className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                activateWorkflow ? "bg-[#137BFF]" : "bg-gray-200"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  activateWorkflow ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Bulk Workflow Toggle */}
          <div className="flex items-center justify-between py-1">
            <span className="text-[13px] font-medium text-gray-700">
              Bulk Workflow
            </span>
            <button
              type="button"
              onClick={() => setBulkWorkflow(!bulkWorkflow)}
              className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                bulkWorkflow ? "bg-[#137BFF]" : "bg-gray-200"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  bulkWorkflow ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg text-[13px] font-medium hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium shadow-sm transition"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
