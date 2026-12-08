"use client";

import React, { useState } from "react";
import { Apple, Smartphone, Monitor, CheckCheck, ChevronLeft, Video, Phone, Send, Paperclip, Smile } from "lucide-react";

export interface PhoneMockupProps {
  headerType?: "None" | "Text" | "Image" | "Video" | "Document";
  headerContent?: string;
  bodyText?: string;
  footerText?: string;
  buttons?: {
    type?: string;
    text: string;
    url?: string;
    phoneNumber?: string;
  }[];
  businessName?: string;
  timestamp?: string;
}

export const WhatsAppPhoneMockup: React.FC<PhoneMockupProps> = ({
  headerType = "None",
  headerContent,
  bodyText = "Enter your message content here...",
  footerText,
  buttons = [],
  businessName = "ORBIT WhatsApp Business",
  timestamp = "Today",
}) => {
  const [deviceMode, setDeviceMode] = useState<"apple" | "android" | "desktop">("apple");

  // Render variables in bodyText
  const formattedBody = bodyText
    .replace(/\{\{1\}\}/g, "Charles")
    .replace(/\{\{2\}\}/g, "Special Opportunity")
    .replace(/\{\{3\}\}/g, "Oct 28");

  return (
    <div className="flex flex-col items-center select-none">
      {/* Device Switcher (4px Radius & WhatsApp Emerald) */}
      <div className="flex items-center gap-1.5 bg-white dark:bg-[#0E1C33] p-1 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] shadow-2xs mb-3">
        <button
          onClick={() => setDeviceMode("apple")}
          className={`h-7 px-2.5 rounded-[4px] transition-all flex items-center gap-1 text-xs font-semibold ${
            deviceMode === "apple"
              ? "bg-[#008069] text-white shadow-2xs"
              : "text-[#6B6B6B] hover:text-[#181818] dark:text-[#ACB9C8] dark:hover:text-white"
          }`}
          title="Apple iOS Preview"
        >
          <Apple className="w-3.5 h-3.5" />
          <span>iOS</span>
        </button>
        <button
          onClick={() => setDeviceMode("android")}
          className={`h-7 px-2.5 rounded-[4px] transition-all flex items-center gap-1 text-xs font-semibold ${
            deviceMode === "android"
              ? "bg-[#008069] text-white shadow-2xs"
              : "text-[#6B6B6B] hover:text-[#181818] dark:text-[#ACB9C8] dark:hover:text-white"
          }`}
          title="Android Preview"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Android</span>
        </button>
        <button
          onClick={() => setDeviceMode("desktop")}
          className={`h-7 px-2.5 rounded-[4px] transition-all flex items-center gap-1 text-xs font-semibold ${
            deviceMode === "desktop"
              ? "bg-[#008069] text-white shadow-2xs"
              : "text-[#6B6B6B] hover:text-[#181818] dark:text-[#ACB9C8] dark:hover:text-white"
          }`}
          title="Desktop Web Preview"
        >
          <Monitor className="w-3.5 h-3.5" />
          <span>Web</span>
        </button>
      </div>

      {/* Frame Container */}
      <div
        className={`transition-all duration-300 relative bg-[#0B141A] shadow-xl overflow-hidden border-4 border-gray-800 ${
          deviceMode === "desktop"
            ? "w-[440px] h-[600px] rounded-[4px]"
            : deviceMode === "apple"
            ? "w-[300px] h-[580px] rounded-[36px] ring-4 ring-gray-900"
            : "w-[300px] h-[580px] rounded-[24px] ring-2 ring-gray-700"
        }`}
      >
        {/* Dynamic Island for iOS */}
        {deviceMode === "apple" && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-4 bg-black rounded-full z-30 flex items-center justify-end px-2">
            <div className="w-2 h-2 rounded-full bg-[#111] ring-1 ring-gray-800" />
          </div>
        )}

        {/* WhatsApp App Interface */}
        <div className="w-full h-full flex flex-col bg-[#ECE5DD] dark:bg-[#0B141A] font-sans text-xs">
          {/* Status Bar */}
          <div className="h-6 bg-[#075E54] dark:bg-[#1F2C34] text-white flex items-center justify-between px-5 pt-0.5 text-[9px]">
            <span>9:41</span>
            <div className="flex items-center gap-1">
              <span>5G</span>
              <div className="w-3.5 h-1.5 border border-white rounded-[1px] flex items-center p-0.5">
                <div className="w-full h-full bg-white" />
              </div>
            </div>
          </div>

          {/* Chat Header in WhatsApp Teal (#075E54) */}
          <div className="h-11 bg-[#075E54] dark:bg-[#1F2C34] text-white flex items-center justify-between px-3 shadow-xs z-10">
            <div className="flex items-center gap-1.5">
              <ChevronLeft className="w-4 h-4 cursor-pointer" />
              <div className="w-7 h-7 rounded-full bg-white/20 border border-[#25D366] flex items-center justify-center font-bold text-xs text-white">
                M
              </div>
              <div className="flex flex-col truncate max-w-[130px]">
                <span className="font-semibold text-xs leading-tight truncate">{businessName}</span>
                <span className="text-[9px] text-green-200">Official Business</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 text-white/90">
              <Video className="w-3.5 h-3.5" />
              <Phone className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Wallpaper / Chat Area */}
          <div className="flex-1 p-3 overflow-y-auto space-y-2.5 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:12px_12px] dark:bg-none">
            {/* Date Chip */}
            <div className="flex justify-center">
              <span className="bg-white/90 dark:bg-gray-800/90 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-[4px] text-[9px] font-semibold shadow-2xs">
                {timestamp}
              </span>
            </div>

            {/* Inbound Message Bubble (4px Radius) */}
            <div className="flex flex-col max-w-[90%] bg-white dark:bg-[#1F2C34] text-gray-800 dark:text-gray-100 rounded-[4px] p-2.5 shadow-2xs border border-black/5 dark:border-white/5">
              {/* Media Header */}
              {headerType !== "None" && (
                <div className="mb-2 rounded-[2px] overflow-hidden">
                  {headerType === "Image" && (
                    <img
                      src={headerContent || "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=60"}
                      alt="Template Media"
                      className="w-full h-28 object-cover rounded-[2px]"
                    />
                  )}
                  {headerType === "Video" && (
                    <div className="w-full h-24 bg-gray-900 flex items-center justify-center text-white rounded-[2px] text-[10px]">
                      ▶ Video Header Preview
                    </div>
                  )}
                  {headerType === "Document" && (
                    <div className="p-2 bg-gray-100 dark:bg-gray-700/50 rounded-[2px] flex items-center gap-2">
                      <div className="w-6 h-6 bg-red-100 text-red-600 rounded-[2px] flex items-center justify-center font-bold text-[9px]">
                        PDF
                      </div>
                      <span className="text-[10px] truncate font-medium">
                        {headerContent || "invoice_document.pdf"}
                      </span>
                    </div>
                  )}
                  {headerType === "Text" && headerContent && (
                    <div className="font-bold text-xs text-gray-900 dark:text-white pb-1">
                      {headerContent}
                    </div>
                  )}
                </div>
              )}

              {/* Message Body */}
              <div className="whitespace-pre-line text-[11px] leading-relaxed text-gray-800 dark:text-gray-200">
                {formattedBody}
              </div>

              {/* Footer text */}
              {footerText && (
                <div className="mt-1 text-[9px] text-gray-500 dark:text-gray-400 italic">
                  {footerText}
                </div>
              )}

              {/* Timestamp & double tick */}
              <div className="flex items-center justify-end gap-1 mt-1 text-[9px] text-gray-400">
                <span>08:25 AM</span>
                <CheckCheck className="w-3 h-3 text-[#3B82F6]" />
              </div>

              {/* Interactive Action Buttons */}
              {buttons && buttons.length > 0 && (
                <div className="mt-2 pt-1 border-t border-gray-100 dark:border-gray-700/60 flex flex-col divide-y divide-gray-100 dark:divide-gray-700/60">
                  {buttons.map((btn, idx) => (
                    <button
                      key={idx}
                      className="py-1 px-2 text-[#008069] dark:text-[#00A884] font-semibold text-[11px] text-center hover:bg-emerald-50 dark:hover:bg-emerald-950/20 transition-colors flex items-center justify-center gap-1 rounded-[2px]"
                    >
                      {btn.text}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Mock Compose Bar */}
          <div className="h-10 bg-[#F0F2F5] dark:bg-[#1F2C34] flex items-center gap-2 px-2 border-t border-black/5">
            <Smile className="w-3.5 h-3.5 text-gray-500" />
            <Paperclip className="w-3.5 h-3.5 text-gray-500" />
            <div className="flex-1 bg-white dark:bg-[#2A3942] rounded-[4px] h-7 px-2.5 flex items-center text-gray-400 text-[10px]">
              Type a message
            </div>
            <div className="w-7 h-7 rounded-[4px] bg-[#008069] flex items-center justify-center text-white">
              <Send className="w-3 h-3" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
