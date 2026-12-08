"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Upload,
  Info,
  CheckCircle2,
  X,
  FileSpreadsheet,
} from "lucide-react";
import { whatsappService, type WhatsAppTemplateItem } from "@/services/whatsapp/whatsappService";
import { WhatsAppPhoneMockup } from "@/components/whatsapp/WhatsAppPhoneMockup";

export const WhatsAppCampaignCreateView: React.FC = () => {
  const router = useRouter();

  const [templates, setTemplates] = useState<WhatsAppTemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Campaign Setup
  const [campaignName, setCampaignName] = useState("");
  const [targetAudience, setTargetAudience] = useState("CSV Upload (Validate after draft)");
  const [timingMode, setTimingMode] = useState<"now" | "later">("now");
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("22 Oct 2026");
  const [scheduledTime, setScheduledTime] = useState("05:30 PM");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [variableMap, setVariableMap] = useState<{ [key: string]: string }>({
    name: "Name",
  });

  // Schedule modal state
  const [calendarMonth, setCalendarMonth] = useState("October 2026");
  const [selectedDay, setSelectedDay] = useState(22);
  const [hour, setHour] = useState("05");
  const [minute, setMinute] = useState("30");
  const [ampm, setAmpm] = useState<"AM" | "PM">("PM");

  useEffect(() => {
    (async () => {
      setLoadingTemplates(true);
      try {
        const res = await whatsappService.listTemplates({ limit: 50 });
        const items = Array.isArray(res.items) ? res.items : [];
        setTemplates(items);
        if (items.length > 0) setSelectedTemplateId(items[0].id);
      } catch (err: any) {
        setError(err?.response?.data?.message || err?.message || "Failed to load templates.");
      } finally {
        setLoadingTemplates(false);
      }
    })();
  }, []);

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) || templates[0];

  const handleCreate = async () => {
    setError(null);
    if (!campaignName.trim() || !selectedTemplateId) {
      setError("Campaign name and template are required.");
      return;
    }
    setSubmitting(true);
    try {
      await whatsappService.createCampaignDraft({
        name: campaignName.trim(),
        templateId: selectedTemplateId,
      });
      router.push("/whatsapp/campaign");
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to create campaign draft.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSchedule = () => {
    setScheduledDate(`${selectedDay} Oct 2026`);
    setScheduledTime(`${hour}:${minute} ${ampm}`);
    setShowScheduleModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/campaign"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Campaigns</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Config Column (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card 1: Campaign Details */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-gray-800">
              <div>
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Campaign Details
                </h3>
                <p className="text-[11px] text-gray-400">
                  Configure broadcast parameters and target audience tier
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="h-7 px-2.5 rounded-[4px] bg-gray-100 dark:bg-gray-800 text-[11px] font-semibold text-gray-600 dark:text-gray-300 flex items-center">
                  Daily Limit: 100,000 / day
                </span>
                <span className="h-7 px-2.5 rounded-[4px] bg-[#E7F7EF] text-[#008069] dark:bg-[#008069]/20 dark:text-emerald-300 text-[11px] font-semibold flex items-center border border-[#A7F3D0]">
                  Est. Cost: ₹0.00
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Campaign Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Q4_Executive_Outreach"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Target Audience
                </label>
                <input
                  type="text"
                  value={targetAudience}
                  disabled
                  className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-gray-50 dark:bg-gray-800 text-gray-500"
                />
              </div>

              {/* Timing Toggle */}
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1.5">
                  Campaign Timing
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTimingMode("now")}
                    className={`h-8 px-4 rounded-[4px] text-xs font-semibold border transition-all ${
                      timingMode === "now"
                        ? "bg-[#071A3B] text-white border-[#071A3B]"
                        : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    Send Now
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTimingMode("later");
                      setShowScheduleModal(true);
                    }}
                    className={`h-8 px-4 rounded-[4px] text-xs font-semibold border flex items-center gap-1.5 transition-all ${
                      timingMode === "later"
                        ? "bg-[#008069] text-white border-[#008069]"
                        : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {timingMode === "later"
                        ? `Scheduled: ${scheduledDate}, ${scheduledTime}`
                        : "Schedule Later"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Select Template */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              Select WhatsApp Template
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Template
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  disabled={loadingTemplates || templates.length === 0}
                  className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
                >
                  {templates.length === 0 ? (
                    <option value="">{loadingTemplates ? "Loading templates..." : "No templates available"}</option>
                  ) : (
                    templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.category})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Language
                </label>
                <input
                  type="text"
                  disabled
                  value={selectedTemplate.language}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-gray-50 dark:bg-gray-800/50 text-gray-500 font-mono"
                />
              </div>
            </div>

            {/* Template Variables Mapping */}
            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-2">
              <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Map Template Variables
              </h4>
              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-[4px] space-y-2 border border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#008069] font-semibold">{`{{1}}`} (Customer Name)</span>
                  <select
                    value={variableMap.name || "Name"}
                    onChange={(e) => setVariableMap({ ...variableMap, name: e.target.value })}
                    className="h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                  >
                    <option value="Name">Contact Name</option>
                    <option value="Phone">Phone Number</option>
                    <option value="Email">Email</option>
                    <option value="Custom">Custom Text</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={() => router.push("/whatsapp/campaign")}
              className="h-8 px-5 rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 text-xs font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              className="h-8 px-5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs transition-colors"
            >
              {timingMode === "later" ? "Schedule Campaign" : "Create Campaign"}
            </button>
          </div>
        </div>

        {/* Right Phone Mockup (5 cols) */}
        <div className="lg:col-span-5 sticky top-6">
          {error && (
            <div className="mb-3 p-2.5 rounded-[4px] bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          <WhatsAppPhoneMockup
            headerType={(selectedTemplate?.headerType as any) || "NONE"}
            headerContent={selectedTemplate?.headerText || undefined}
            bodyText={selectedTemplate?.bodyText || "Select a template to preview message content."}
            footerText={selectedTemplate?.footerText || undefined}
            buttons={selectedTemplate?.buttons || []}
          />
        </div>
      </div>

      {/* Schedule Later Modal (4px radius, #008069) */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl bg-white dark:bg-[#071A3B] rounded-[4px] shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
              <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                Select Schedule Date &amp; Time
              </h3>
              <button
                onClick={() => setShowScheduleModal(false)}
                className="p-1 rounded-[4px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Calendar Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-gray-800 dark:text-gray-200">
                  <button className="p-1 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800">
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span>{calendarMonth}</span>
                  <button className="p-1 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-gray-400">
                  <span>Su</span>
                  <span>Mo</span>
                  <span>Tu</span>
                  <span>We</span>
                  <span>Th</span>
                  <span>Fr</span>
                  <span>Sa</span>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {/* Empty offset for October 2026 */}
                  <span className="p-1 text-gray-300">27</span>
                  <span className="p-1 text-gray-300">28</span>
                  <span className="p-1 text-gray-300">29</span>
                  <span className="p-1 text-gray-300">30</span>
                  {[...Array(31)].map((_, i) => {
                    const d = i + 1;
                    const isSelected = d === selectedDay;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelectedDay(d)}
                        className={`p-1 rounded-[4px] text-xs font-semibold transition-all ${
                          isSelected
                            ? "bg-[#008069] text-white shadow-2xs"
                            : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time Picker Section */}
              <div className="space-y-4 border-l border-gray-100 dark:border-gray-800 pl-4">
                <div className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Set Time
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <label className="text-[10px] text-gray-400 block mb-1">Hour</label>
                    <select
                      value={hour}
                      onChange={(e) => setHour(e.target.value)}
                      className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                    >
                      {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")).map(
                        (h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <span className="text-gray-400 font-bold pt-4">:</span>

                  <div className="flex-1">
                    <label className="text-[10px] text-gray-400 block mb-1">Minute</label>
                    <select
                      value={minute}
                      onChange={(e) => setMinute(e.target.value)}
                      className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                    >
                      {["00", "15", "30", "45"].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex-1">
                    <label className="text-[10px] text-gray-400 block mb-1">Period</label>
                    <div className="flex rounded-[4px] overflow-hidden border border-gray-300 dark:border-gray-700 h-8">
                      <button
                        type="button"
                        onClick={() => setAmpm("AM")}
                        className={`flex-1 text-xs font-semibold ${
                          ampm === "AM"
                            ? "bg-[#071A3B] text-white"
                            : "bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                        }`}
                      >
                        AM
                      </button>
                      <button
                        type="button"
                        onClick={() => setAmpm("PM")}
                        className={`flex-1 text-xs font-semibold ${
                          ampm === "PM"
                            ? "bg-[#071A3B] text-white"
                            : "bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                        }`}
                      >
                        PM
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 rounded-[4px] text-[11px] text-[#008069] dark:text-emerald-300">
                  Timezone: <span className="font-semibold">Asia/Kolkata (IST +05:30)</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 dark:bg-gray-800/40 border-t border-gray-200 dark:border-gray-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="h-8 px-4 rounded-[4px] border border-gray-300 dark:border-gray-600 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSchedule}
                className="h-8 px-4 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs"
              >
                Confirm Schedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
