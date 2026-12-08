"use client";

import React, { useState } from "react";
import { X, UserPlus } from "lucide-react";
import type { MagloLead } from "../data/leadsData";
import { crmLeadService, mapBackendLeadToMagloLead } from "@/services/crm/leadService";

interface MagloCreateLeadModalProps {
  onClose: () => void;
  onSave: (newLead: MagloLead) => void;
}

export default function MagloCreateLeadModal({
  onClose,
  onSave,
}: MagloCreateLeadModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [email, setEmail] = useState("");
  const [sourceName, setSourceName] = useState("Website");
  const [agent, setAgent] = useState("Charles Hamilton");
  const [city] = useState("Gurgaon");
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || (!trimmedPhone && !trimmedEmail)) {
      setSubmitError("Name and at least one contact method (phone or email) are required.");
      return;
    }

    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0] || trimmedName;
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

    setIsSubmitting(true);
    try {
      const res = await crmLeadService.createLead({
        firstName,
        lastName,
        name: trimmedName,
        phone: trimmedPhone || null,
        email: trimmedEmail || null,
        source: sourceName,
        sourceType: "Inbound",
        metadata: {
          agentName: agent,
          location: city,
          remarks: remarks.trim() || "New lead added through Maglo Portal.",
        },
      });
      const created = mapBackendLeadToMagloLead(res.lead);
      onSave(created);
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to create lead. Please verify your permissions and input.";
      setSubmitError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 select-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#0E1C33] w-full max-w-lg rounded-[8px] shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#FAFBFD] dark:bg-[#13243F]/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm text-gray-800 dark:text-white">
            <UserPlus className="w-4 h-4 text-[#137BFF]" />
            <span>Create New Lead</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {submitError && (
            <div className="p-2.5 rounded-[4px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
              {submitError}
            </div>
          )}
          <div>
            <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ramesh Sharma"
              className="w-full px-3 py-2 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full px-3 py-2 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
              />
            </div>
            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ramesh@example.com"
                className="w-full px-3 py-2 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                Source
              </label>
              <select
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
              >
                <option value="Website">Website</option>
                <option value="Justdial">Justdial</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Facebook">Facebook</option>
                <option value="Google Ads">Google Ads</option>
                <option value="Inbound Call">Inbound Call</option>
              </select>
            </div>
            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                Assigned Agent
              </label>
              <select
                value={agent}
                onChange={(e) => setAgent(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
              >
                <option value="Charles Hamilton">Charles Hamilton</option>
                <option value="Aastha Goyal">Aastha Goyal</option>
                <option value="Abhishek Gupta">Abhishek Gupta</option>
                <option value="Arya Jha">Arya Jha</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
              Initial Remarks
            </label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={2}
              placeholder="Enter any initial notes or consultation requirements..."
              className="w-full p-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[4px] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-semibold hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] disabled:opacity-50 text-white font-bold shadow-xs transition-colors"
            >
              {isSubmitting ? "Creating..." : "Create Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
