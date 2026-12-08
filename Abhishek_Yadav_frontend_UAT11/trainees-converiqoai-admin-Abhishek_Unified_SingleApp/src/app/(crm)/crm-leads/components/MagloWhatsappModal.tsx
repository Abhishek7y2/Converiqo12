"use client";

import React, { useState } from "react";
import { X, MessageSquare, ChevronDown, Check } from "lucide-react";
import type { MagloLead } from "../data/leadsData";

interface MagloWhatsappModalProps {
  lead: MagloLead | null;
  onClose: () => void;
  onSuccess?: () => void;
}

const WA_TEMPLATES = [
  { id: "welcome", title: "Career Consultation Welcome", body: "Hello {{name}}, thank you for reaching out to Maglo Career Counselling Cell. When would be a good time for a brief 10-minute discovery call?" },
  { id: "application", title: "Application Status Update", body: "Dear {{name}}, your application #{{id}} has been received and verified by our admissions committee. Please check your email for the next steps." },
  { id: "reminder", title: "Consultation Appointment Reminder", body: "Hi {{name}}, this is a friendly reminder for your scheduled career guidance session today. Please let us know if you need to reschedule." }
];

export default function MagloWhatsappModal({
  lead,
  onClose,
  onSuccess,
}: MagloWhatsappModalProps) {
  const [selectedNumType, setSelectedNumType] = useState<"primary" | "alternate" | "whatsapp">("primary");
  const [selectedTemplateId, setSelectedTemplateId] = useState("welcome");
  const [senderNumber, setSenderNumber] = useState("+918448333765");
  const [isSending, setIsSending] = useState(false);

  if (!lead) return null;

  const currentTmpl = WA_TEMPLATES.find((t) => t.id === selectedTemplateId) || WA_TEMPLATES[0];
  const renderedMessage = currentTmpl.body
    .replace("{{name}}", lead.name)
    .replace("{{id}}", lead.leadRequestId || lead.id);

  const handleSend = () => {
    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      alert(`WhatsApp message dispatched to ${lead.phone} via ${senderNumber}!`);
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
            <MessageSquare className="w-4 h-4 text-[#08A69E]" />
            <span className="font-bold text-sm text-gray-800 dark:text-white">Whatsapp Chats</span>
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
          {/* Left Column */}
          <div className="space-y-4">
            <div>
              <span className="text-gray-500 font-semibold block mb-1">Selected Lead:</span>
              <span className="inline-block font-bold text-[#137BFF] bg-[#EBF3FE] dark:bg-blue-950/60 px-2.5 py-1 rounded-[4px]">
                {lead.name}
              </span>
            </div>

            {/* Selected Number Checkbox Group */}
            <div>
              <span className="text-gray-500 font-semibold block mb-1.5">Selected Number</span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="numType"
                    checked={selectedNumType === "primary"}
                    onChange={() => setSelectedNumType("primary")}
                    className="accent-[#137BFF]"
                  />
                  <span>Primary</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-gray-500">
                  <input
                    type="radio"
                    name="numType"
                    checked={selectedNumType === "alternate"}
                    onChange={() => setSelectedNumType("alternate")}
                    className="accent-[#137BFF]"
                  />
                  <span>Alternate</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-gray-500">
                  <input
                    type="radio"
                    name="numType"
                    checked={selectedNumType === "whatsapp"}
                    onChange={() => setSelectedNumType("whatsapp")}
                    className="accent-[#137BFF]"
                  />
                  <span>Whatsapp</span>
                </label>
              </div>
              <p className="text-[11px] text-gray-400 mt-1">Recipient: {lead.phone}</p>
            </div>

            {/* Selected Template */}
            <div>
              <span className="text-gray-500 font-semibold block mb-1.5">Selected Template</span>
              <div className="border border-gray-200 dark:border-gray-700 rounded-[4px] divide-y divide-gray-100 dark:divide-gray-800">
                {WA_TEMPLATES.map((tmpl) => {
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
            </div>
          </div>

          {/* Right Column: Smartphone Frame Preview matching screenshot */}
          <div className="flex flex-col items-center justify-between space-y-4">
            <div className="w-56 h-80 rounded-2xl border-4 border-gray-800 dark:border-gray-700 bg-[#EFEAE2] relative overflow-hidden flex flex-col shadow-lg">
              {/* Phone Status bar */}
              <div className="h-6 bg-[#075E54] text-white text-[10px] px-3 flex items-center justify-between">
                <span>9:41</span>
                <span>📶 🔋</span>
              </div>
              {/* WhatsApp App Bar */}
              <div className="h-9 bg-[#075E54] text-white text-[11px] font-bold px-3 flex items-center justify-between">
                <span>{lead.name}</span>
                <span className="text-[10px] opacity-75">online</span>
              </div>
              {/* Chat Bubble container */}
              <div className="flex-1 p-2.5 overflow-y-auto space-y-2">
                <div className="bg-white rounded-[6px] p-2 text-[10px] text-gray-800 shadow-2xs leading-relaxed max-w-[90%]">
                  {renderedMessage}
                  <span className="text-[8px] text-gray-400 block text-right mt-1">9:42 AM ✓✓</span>
                </div>
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="w-full space-y-2">
              <div>
                <label className="text-gray-500 font-semibold block text-[11px] mb-1">
                  Select Sender Number
                </label>
                <div className="relative">
                  <select
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-xs appearance-none"
                  >
                    <option value="+918448333765">+918448333765 (Official WABA)</option>
                    <option value="+919888886554">+919888886554 (Support Trunk)</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2 pointer-events-none" />
                </div>
              </div>

              <button
                type="button"
                onClick={handleSend}
                disabled={isSending}
                className="w-full py-2.5 px-4 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSending ? "Sending..." : `Send from ${senderNumber}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
