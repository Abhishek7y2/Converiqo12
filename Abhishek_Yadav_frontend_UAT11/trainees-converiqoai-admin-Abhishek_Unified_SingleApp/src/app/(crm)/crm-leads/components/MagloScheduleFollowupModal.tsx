"use client";

import React, { useState } from "react";
import { X, Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import type { MagloLead } from "../data/leadsData";
import { crmOperationsService } from "@/services/crmOperationsService";

interface MagloScheduleFollowupModalProps {
  lead: MagloLead | null;
  onClose: () => void;
  onSuccess?: (details: { type: string; reason: string; date: string; time: string }) => void;
}

export default function MagloScheduleFollowupModal({
  lead,
  onClose,
  onSuccess,
}: MagloScheduleFollowupModalProps) {
  const now = new Date();
  const [type, setType] = useState<"Call" | "Meeting">("Call");
  const [reason, setReason] = useState("");
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [selectedHour, setSelectedHour] = useState("11");
  const [selectedMinute, setSelectedMinute] = useState("00");
  const [selectedPeriod, setSelectedPeriod] = useState<"AM" | "PM">("AM");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!lead) return null;

  const numDaysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    if (selectedDay > maxDay) setSelectedDay(maxDay);
  };

  const handleSchedule = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      let hour24 = Number(selectedHour) % 12;
      if (selectedPeriod === "PM") hour24 += 12;
      const scheduledDate = new Date(
        viewYear,
        viewMonth,
        selectedDay,
        hour24,
        Number(selectedMinute),
        0,
        0
      );
      const formattedDate = `${String(selectedDay).padStart(2, "0")}/${String(viewMonth + 1).padStart(2, "0")}/${viewYear}`;
      const formattedTime = `${selectedHour}:${selectedMinute} ${selectedPeriod}`;

      await crmOperationsService.createFollowUp({
        title: `${type} Follow-up: ${lead.name}`,
        type: type.toUpperCase() as any,
        status: "PLANNED" as any,
        scheduledAt: scheduledDate.toISOString(),
        reason: reason.trim() || `Scheduled ${type} follow-up`,
        notes: reason.trim() || undefined,
        agent: lead.agent || undefined,
        contactName: lead.name,
        contactPhone: lead.phone,
        contactEmail: lead.email,
        linkedRecordType: "lead",
        linkedRecordId: lead.id,
        leadId: lead.id,
      } as any);

      onSuccess?.({
        type,
        reason,
        date: formattedDate,
        time: formattedTime,
      });
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || "Failed to save follow-up");
    } finally {
      setIsSubmitting(false);
    }
  };

  const daysInMonth = Array.from({ length: numDaysInMonth }, (_, i) => i + 1);
  const leadingBlanks = Array.from({ length: firstDayOffset }, (_, i) => i);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 select-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#0E1C33] w-full max-w-2xl rounded-[8px] shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col overflow-hidden">
        {/* Header matching screenshot */}
        <div className="px-5 py-3.5 bg-[#FAFBFD] dark:bg-[#13243F]/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-gray-800 dark:text-white font-bold text-sm">
            <CalendarIcon className="w-4 h-4 text-[#137BFF]" />
            <span>Schedule Follow-up</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSchedule}
              className="px-4 py-1.5 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? "Saving..." : "Schedule"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mx-5 mt-3 px-3 py-2 rounded bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {errorMessage}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          {/* Left Column: Form Controls */}
          <div className="space-y-4">
            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                Select Type <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as "Call" | "Meeting")}
                  className="w-full px-3 py-2 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 appearance-none focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
                >
                  <option value="Call">Call</option>
                  <option value="Meeting">Meeting</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                placeholder="Add your remarks here..."
                rows={7}
                className="w-full p-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#137BFF]"
              />
              <span className="text-[10px] text-gray-400 block text-right mt-1">
                {300 - reason.length} characters remaining
              </span>
            </div>
          </div>

          {/* Right Column: Calendar & Time Picker matching screenshot */}
          <div className="border-l border-gray-100 dark:border-gray-800 pl-0 md:pl-5 space-y-3">
            {/* Calendar Month Header */}
            <div className="flex items-center justify-between font-semibold text-xs text-gray-800 dark:text-gray-200 pb-1">
              <span className="flex items-center gap-1">
                {monthLabel} <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  <ChevronLeft className="w-3.5 h-3.5 text-gray-500" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                </button>
              </div>
            </div>

            {/* Days of week */}
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-gray-400">
              <span>S</span>
              <span>M</span>
              <span>T</span>
              <span>W</span>
              <span>T</span>
              <span>F</span>
              <span>S</span>
            </div>

            {/* Calendar Dates Grid */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {leadingBlanks.map((blank) => (
                <span key={`blank-${blank}`} />
              ))}
              {daysInMonth.map((day) => {
                const isSelected = day === selectedDay;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`h-7 w-7 mx-auto rounded-full flex items-center justify-center transition-colors cursor-pointer text-xs ${
                      isSelected
                        ? "bg-[#137BFF] text-white font-bold shadow-2xs"
                        : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Time Slots Picker matching screenshot right edge */}
            <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="text-gray-400 font-medium">Time:</span>
                <select
                  value={selectedHour}
                  onChange={(e) => setSelectedHour(e.target.value)}
                  className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                >
                  {["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <span>:</span>
                <select
                  value={selectedMinute}
                  onChange={(e) => setSelectedMinute(e.target.value)}
                  className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                >
                  {["00", "15", "30", "45"].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* AM / PM selector matching blue button */}
              <div className="flex rounded-[4px] border border-gray-200 dark:border-gray-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSelectedPeriod("AM")}
                  className={`px-3 py-1 font-bold text-xs ${
                    selectedPeriod === "AM" ? "bg-[#137BFF] text-white" : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                  }`}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPeriod("PM")}
                  className={`px-3 py-1 font-bold text-xs ${
                    selectedPeriod === "PM" ? "bg-[#137BFF] text-white" : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                  }`}
                >
                  PM
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
