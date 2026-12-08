"use client";

import React, { useState } from "react";
import { X, Mail, Paperclip, ChevronLeft, ChevronRight } from "lucide-react";
import type { MagloLead } from "../data/leadsData";

interface MagloSendEmailModalProps {
  lead: MagloLead | null;
  onClose: () => void;
  onSuccess?: () => void;
}

const TEMPLATES = [
  { id: "interested", title: "Intrested Lead", subject: "Thank you for connecting with Career Counselling Cell" },
  { id: "counsellor", title: "Lead template with counseller name", subject: "Your assigned Career Counsellor details" },
  { id: "welcome", title: "Welcome to Maglo", subject: "Welcome to Maglo Career Network" },
  { id: "temp", title: "Temp", subject: "Follow-up update from our team" },
  { id: "offer", title: "Janam Asthami Special Offer", subject: "Special festive scholarship & enrollment benefits" },
  { id: "real_estate", title: "Arya Real Estate", subject: "Property & portfolio assessment details" },
  { id: "lead_age", title: "Lead age", subject: "Re-activating your consultation appointment" }
];

export default function MagloSendEmailModal({
  lead,
  onClose,
  onSuccess,
}: MagloSendEmailModalProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState("interested");
  const [isSending, setIsSending] = useState(false);

  if (!lead) return null;

  const handleSend = () => {
    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      alert(`Email sent successfully to ${lead.email || lead.name}!`);
      onSuccess?.();
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 select-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#0E1C33] w-full max-w-3xl rounded-[8px] shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col overflow-hidden">
        {/* Header matching screenshot */}
        <div className="px-5 py-3.5 bg-[#FAFBFD] dark:bg-[#13243F]/60 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-[#EA4335]">M</span>
            <span className="font-bold text-sm text-gray-800 dark:text-white">Email</span>
          </div>
          <div className="flex items-center gap-6">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">Preview Screen</span>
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

        {/* Modal Body */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          {/* Left Column: Template Selection */}
          <div className="space-y-4">
            <div>
              <span className="text-gray-500 font-semibold block mb-1">Selected Lead:</span>
              <span className="inline-block font-bold text-[#137BFF] bg-[#EBF3FE] dark:bg-blue-950/60 px-2.5 py-1 rounded-[4px]">
                {lead.name}
              </span>
            </div>

            <div>
              <span className="text-gray-500 font-semibold block mb-1.5">Selected Template</span>
              <div className="border border-gray-200 dark:border-gray-700 rounded-[4px] divide-y divide-gray-100 dark:divide-gray-800 max-h-64 overflow-y-auto">
                {TEMPLATES.map((tmpl) => {
                  const isSelected = tmpl.id === selectedTemplateId;
                  return (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(tmpl.id)}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer text-xs ${
                        isSelected
                          ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                          : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                      }`}
                    >
                      {tmpl.title}
                    </button>
                  );
                })}
              </div>

              {/* Template pagination */}
              <div className="flex items-center justify-center gap-2 mt-3 text-gray-400">
                <button type="button" className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 py-0.5 rounded border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-semibold text-[11px]">
                  1
                </span>
                <button type="button" className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Email Live Preview matching screenshot */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="p-5 rounded-[8px] bg-[#FAFBFD] dark:bg-[#13243F]/30 border border-gray-200 dark:border-gray-700 space-y-3 font-sans text-xs">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Hello {lead.name},
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                Thank you for applying to the <span className="font-semibold text-gray-800 dark:text-gray-200">Career Counselling Cell</span>.
              </p>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                We have received your details and our team will get in touch with you shortly.
              </p>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                If you have any questions, feel free to reply to this email.
              </p>
              <div className="pt-2">
                <p className="text-gray-500">Regards,</p>
                <p className="font-semibold text-gray-800 dark:text-gray-200">Career Counselling Cell Team</p>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleSend}
                disabled={isSending}
                className="flex-1 py-2.5 px-4 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{isSending ? "Sending..." : "Send Email"}</span>
              </button>
              <button
                type="button"
                title="Add Attachment"
                className="p-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors"
              >
                <Paperclip className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
