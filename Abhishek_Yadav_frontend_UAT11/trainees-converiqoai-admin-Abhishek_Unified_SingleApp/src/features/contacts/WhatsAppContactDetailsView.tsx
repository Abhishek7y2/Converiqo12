"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  User,
  Phone,
  Mail,
  Users,
  Plus,
  Edit2,
  RotateCcw,
  RefreshCw,
  Clock,
  ShieldCheck,
  Check,
} from "lucide-react";
import apiClient from "@/services/api/api-client";

export const WhatsAppContactDetailsView: React.FC<{ contactId?: string }> = ({
  contactId = "",
}) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState("Whatsapp");
  const [assignee, setAssignee] = useState("");
  const [chatInitiated, setChatInitiated] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [historyFilter, setHistoryFilter] = useState("All");

  const [showAddCustomField, setShowAddCustomField] = useState(false);
  const [customFields, setCustomFields] = useState<{ key: string; val: string }[]>([]);

  const loadContact = useCallback(async () => {
    if (!contactId) {
      setLoading(false);
      setError("No contact ID specified.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get(`/api/v1/contacts/${encodeURIComponent(contactId)}`);
      const c = data.contact || data;
      setName(c.name || "");
      setPhoneNumber(c.phone || "");
      setEmail(c.email || "");
      setAssignee(c.accountName || c.role || "");
      setRemarks(c.notes || "");
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load contact details.");
    } finally {
      setLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    loadContact();
  }, [loadContact]);

  const handleUpdate = async () => {
    if (!contactId) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.patch(`/api/v1/contacts/${encodeURIComponent(contactId)}`, {
        name: name.trim(),
        phone: phoneNumber.trim(),
        email: email.trim() || undefined,
      });
      router.push("/whatsapp/contacts");
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to update contact.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading contact details...</div>;
  }

  if (error && !name) {
    return (
      <div className="p-8 bg-white dark:bg-[#071A3B] rounded-[4px] border border-red-200 text-center space-y-2">
        <p className="text-xs text-red-600">{error}</p>
        <button
          type="button"
          onClick={loadContact}
          className="px-3.5 py-1.5 rounded-[4px] bg-[#008069] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/contacts"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Contacts</span>
        </Link>
      </div>

      <div className="max-w-4xl space-y-5">
        {/* Accordion 1: Basic Information */}
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
            <div className="flex items-center gap-2 font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              <User className="w-4 h-4 text-[#008069]" />
              <span>Basic Information</span>
            </div>
            <ChevronUp className="w-4 h-4 text-gray-400" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Phone Number *
              </label>
              <div className="flex items-center border border-gray-300 dark:border-gray-700 rounded-[4px] overflow-hidden bg-white dark:bg-gray-800 h-8">
                <span className="px-2.5 h-full text-xs font-semibold bg-gray-50 dark:bg-gray-700/50 border-r border-gray-300 dark:border-gray-700 flex items-center gap-1">
                  <span>🇮🇳</span>
                </span>
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full h-full px-2.5 text-xs font-mono text-gray-800 dark:text-white bg-transparent focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Email
              </label>
              <input
                type="email"
                placeholder="Enter email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>
          </div>
        </div>

        {/* Accordion 2: Assignment & Source */}
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
            <span className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              Assignment & Source
            </span>
            <ChevronUp className="w-4 h-4 text-gray-400" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Source *
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              >
                <option>Whatsapp</option>
                <option>manual</option>
                <option>import</option>
                <option>website</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Assignee
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
                />
              </div>
            </div>

            <div className="md:col-span-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={chatInitiated}
                  onChange={(e) => setChatInitiated(e.target.checked)}
                  className="rounded-[2px] text-[#008069] focus:ring-[#008069]"
                />
                <span>Chat Initiated</span>
              </label>
            </div>
          </div>
        </div>

        {/* Accordion 3: Audiences */}
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
            <span className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              Audiences
            </span>
            <ChevronUp className="w-4 h-4 text-gray-400" />
          </div>

          <div className="space-y-3">
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block">
              Select Audiences
            </label>
            <select className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]">
              <option>Select Audiences</option>
              <option>Babbler1</option>
              <option>Premium</option>
              <option>international_</option>
            </select>

            <div className="pt-2">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Already Mapped Audiences
                </span>
                <span className="px-2 py-0.5 rounded-[4px] bg-gray-100 text-gray-500 font-semibold text-[10px]">
                  0 audiences
                </span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-[4px] text-center border border-gray-200 dark:border-gray-700">
                <span className="text-[11px] text-gray-400">
                  No audiences mapped to this contact yet.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Accordion 4: Custom Fields */}
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              Custom Fields
            </span>
            <button
              onClick={() => setShowAddCustomField(true)}
              className="h-7 w-7 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white flex items-center justify-center transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {customFields.length === 0 ? (
            <div className="text-center py-4 text-xs text-gray-400">
              No custom fields assigned
            </div>
          ) : (
            <div className="space-y-2">
              {customFields.map((cf, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 text-xs bg-gray-50 dark:bg-gray-800 rounded-[4px] border border-gray-200 dark:border-gray-700">
                  <span className="font-semibold text-gray-600 dark:text-gray-300">{cf.key}</span>
                  <span className="text-gray-800 dark:text-white">{cf.val}</span>
                </div>
              ))}
            </div>
          )}

          {showAddCustomField && (
            <div className="p-3 bg-[#E7F7EF] dark:bg-[#008069]/10 border border-[#A7F3D0] dark:border-[#008069]/30 rounded-[4px] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Add Custom Field</span>
                <button onClick={() => setShowAddCustomField(false)} className="text-xs text-gray-400 hover:text-gray-600">×</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Field Name"
                  id="new_cf_key"
                  className="h-8 px-2 text-xs border border-gray-300 rounded-[4px] bg-white dark:bg-gray-800"
                />
                <input
                  type="text"
                  placeholder="Value"
                  id="new_cf_val"
                  className="h-8 px-2 text-xs border border-gray-300 rounded-[4px] bg-white dark:bg-gray-800"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const keyEl = document.getElementById("new_cf_key") as HTMLInputElement;
                  const valEl = document.getElementById("new_cf_val") as HTMLInputElement;
                  if (keyEl?.value) {
                    setCustomFields([...customFields, { key: keyEl.value, val: valEl?.value || "" }]);
                    setShowAddCustomField(false);
                  }
                }}
                className="h-7 px-3 bg-[#008069] text-white text-xs font-semibold rounded-[4px] hover:bg-[#075E54]"
              >
                Add Field
              </button>
            </div>
          )}
        </div>

        {/* Accordion 5: Contact Remarks */}
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              Contact Remarks
            </span>
            <button className="h-7 w-7 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white flex items-center justify-center transition-colors">
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="No remarks added yet."
            className="w-full p-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
          />
        </div>

        {/* Accordion 6: Contact Details History */}
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              <Clock className="w-4 h-4 text-[#008069]" />
              <span>Contact Details History</span>
            </div>
            <button className="p-1 rounded-[4px] text-gray-400 hover:text-gray-600">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              "All",
              "Contact Details",
              "Labels",
              "Custom Fields",
              "Disposition",
              "Assignee",
              "WhatsApp Opted",
            ].map((f) => (
              <button
                key={f}
                onClick={() => setHistoryFilter(f)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                  historyFilter === f
                    ? "bg-[#008069] text-white shadow-2xs"
                    : "bg-[#F1F4FA] dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200"
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* History Empty State */}
          <div className="p-4 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/40 text-center text-xs text-gray-400">
            No change history recorded for this contact yet.
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={() => router.push("/whatsapp/contacts")}
            className="h-8 px-5 rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 text-xs font-semibold hover:bg-gray-50 transition-colors"
          >
            Reset
          </button>
          <button
            onClick={handleUpdate}
            className="h-8 px-5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs transition-colors"
          >
            Update Contact
          </button>
        </div>
      </div>
    </div>
  );
};
