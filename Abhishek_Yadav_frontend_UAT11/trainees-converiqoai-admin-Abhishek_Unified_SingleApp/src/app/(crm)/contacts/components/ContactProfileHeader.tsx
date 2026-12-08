"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  Mail,
  Phone,
  Pencil,
  ChevronDown,
  Calendar,
  MessageSquare,
  CalendarPlus,
  Send,
} from "lucide-react";
import { CrmContactRecord } from "@/types/contact";

interface ContactProfileHeaderProps {
  contact: CrmContactRecord;
  activeTab: string;
  onUpdateStatus?: (status: string, subStatus: string) => void;
  onUpdateAssignee?: (assignee: string) => void;
  onActionClick?: (action: string) => void;
}

export default function ContactProfileHeader({
  contact,
  activeTab,
  onUpdateStatus,
  onUpdateAssignee,
  onActionClick,
}: ContactProfileHeaderProps) {
  const [status, setStatus] = useState<string>(contact.status || "Application Status");
  const [subStatus, setSubStatus] = useState(contact.subStatus || "Follow-Up Needed");
  const [assignee, setAssignee] = useState(contact.assignee || "Abh");
  const [isEditingAssignee, setIsEditingAssignee] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [subStatusDropdownOpen, setSubStatusDropdownOpen] = useState(false);

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus);
    setStatusDropdownOpen(false);
    onUpdateStatus?.(newStatus, subStatus);
  };

  const handleSubStatusChange = (newSubStatus: string) => {
    setSubStatus(newSubStatus);
    setSubStatusDropdownOpen(false);
    onUpdateStatus?.(status, newSubStatus);
  };

  const handleAssigneeSave = (newAssignee: string) => {
    setAssignee(newAssignee);
    setIsEditingAssignee(false);
    onUpdateAssignee?.(newAssignee);
  };

  return (
    <div className="w-full space-y-3">
      {/* Back button */}
      <div>
        <Link
          href="/contacts"
          className="inline-flex items-center gap-1 text-[#137BFF] hover:underline text-xs font-semibold"
        >
          <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Back</span>
        </Link>
      </div>

      {/* Main Profile Header Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Card: Contact Information & Controls (approx 6 cols) */}
        <div className="lg:col-span-6 bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-gray-100 tracking-tight">
                {contact.name || "Harshita Agarwal"}
              </h1>
              <p className="text-[11px] text-[#64748B] dark:text-gray-400 mt-0.5">
                Created On : {contact.createdOn || "14/10/2026, 07:20 PM"}
              </p>

              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-[#64748B] dark:text-gray-300">
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span>{contact.email || "raja@gmail.com"}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span>{contact.phone || "8096523147"}</span>
                </div>
              </div>
            </div>

            {/* Status Dropdowns Stack */}
            <div className="flex flex-col gap-1.5 min-w-[150px]">
              {/* Primary Status */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setStatusDropdownOpen((p) => !p)}
                  className="w-full bg-[#EBF3FE] dark:bg-[#13243F] border border-blue-200 dark:border-blue-900/50 rounded-[4px] px-2.5 py-1 text-left text-xs font-semibold text-[#137BFF] flex items-center justify-between shadow-2xs hover:bg-[#dbeafe] transition-colors"
                >
                  <span className="truncate">{status}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#137BFF] shrink-0 ml-1" />
                </button>
                {statusDropdownOpen && (
                  <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                    {["Application Started", "Interested", "Closed", "New", "Untouched"].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(st)}
                        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Sub Status */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSubStatusDropdownOpen((p) => !p)}
                  className="w-full bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] px-2.5 py-1 text-left text-xs text-gray-700 dark:text-gray-300 flex items-center justify-between shadow-2xs hover:bg-gray-50 transition-colors"
                >
                  <span className="truncate">{subStatus}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-1" />
                </button>
                {subStatusDropdownOpen && (
                  <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                    {["Follow-Up Needed", "Date fixed", "Untouched", "Converted"].map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleSubStatusChange(sub)}
                        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200"
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom row: Assignee box + Action button group */}
          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
            {/* Assignee Box */}
            <div className="relative border border-gray-300 dark:border-gray-700 rounded-[4px] px-3 py-1 min-w-[140px] flex items-center justify-between bg-white dark:bg-[#0E1C33]">
              <span className="absolute -top-2 left-2 px-1 text-[10px] bg-white dark:bg-[#0E1C33] text-gray-500 font-medium">
                Assignee
              </span>
              <span className="text-xs text-gray-800 dark:text-gray-200 font-medium mt-0.5">
                {assignee}
              </span>
              <button
                type="button"
                onClick={() => setIsEditingAssignee((p) => !p)}
                className="text-[#137BFF] hover:text-blue-700 p-0.5 ml-2"
                title="Edit Assignee"
              >
                <Pencil className="w-3 h-3 text-[#137BFF]" />
              </button>
              {isEditingAssignee && (
                <div className="absolute left-0 top-full mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-md p-1 z-20">
                  {["Abh", "Charles Hamilton", "Aastha Goyal", "Arya Jha"].map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => handleAssigneeSave(u)}
                      className="w-full text-left px-2 py-1 text-xs hover:bg-gray-50 dark:hover:bg-gray-800 rounded"
                    >
                      {u}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Action buttons (Phone, Chat, Calendar+, WhatsApp, Gmail) */}
            <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-[4px] overflow-hidden bg-white dark:bg-[#0E1C33] shadow-2xs">
              {/* Phone */}
              <button
                type="button"
                onClick={() => onActionClick?.("phone")}
                className="w-9 h-8 flex items-center justify-center text-[#137BFF] hover:bg-blue-50 border-r border-gray-200 dark:border-gray-700 transition-colors"
                title="Call Contact"
              >
                <Phone className="w-3.5 h-3.5 fill-[#137BFF]" />
              </button>
              {/* Message */}
              <button
                type="button"
                onClick={() => onActionClick?.("message")}
                className="w-9 h-8 flex items-center justify-center text-[#137BFF] hover:bg-blue-50 border-r border-gray-200 dark:border-gray-700 transition-colors"
                title="Send Message"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#137BFF]" />
              </button>
              {/* Calendar+ */}
              <button
                type="button"
                onClick={() => onActionClick?.("calendar")}
                className="w-9 h-8 flex items-center justify-center text-[#137BFF] hover:bg-blue-50 border-r border-gray-200 dark:border-gray-700 transition-colors"
                title="Schedule Meeting"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-[#137BFF]" />
              </button>
              {/* WhatsApp */}
              <button
                type="button"
                onClick={() => onActionClick?.("whatsapp")}
                className="w-9 h-8 flex items-center justify-center text-[#25D366] hover:bg-green-50 border-r border-gray-200 dark:border-gray-700 transition-colors"
                title="WhatsApp"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.664-.698c.97.529 1.776.817 2.796.817 3.18 0 5.767-2.587 5.767-5.766.001-3.182-2.585-5.804-5.767-5.804zm8.687 5.766c-.001 4.793-3.9 8.688-8.687 8.688-1.509 0-2.924-.388-4.161-1.066l-4.87 1.277 1.3-4.743c-.767-1.309-1.256-2.825-1.256-4.156 0-4.794 3.901-8.689 8.687-8.689 4.792.001 8.687 3.896 8.687 8.689z" />
                </svg>
              </button>
              {/* Gmail */}
              <button
                type="button"
                onClick={() => onActionClick?.("gmail")}
                className="w-9 h-8 flex items-center justify-center text-red-500 hover:bg-red-50 transition-colors"
                title="Send Email"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Right Section: Context-sensitive Cards */}
        <div className="lg:col-span-6 flex items-stretch">
          {activeTab === "deals" ? (
            /* 3 Deals Metric Cards */
            <div className="w-full grid grid-cols-3 gap-3">
              {/* Card 1: Total Deals */}
              <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between shadow-2xs">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Total Deals</span>
                <div className="w-12 h-10 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white my-auto shadow-2xs">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="4" y="10" width="4" height="10" rx="1" />
                    <rect x="10" y="4" width="4" height="16" rx="1" />
                    <rect x="16" y="8" width="4" height="12" rx="1" />
                  </svg>
                </div>
                <span className="text-lg font-bold text-gray-800 dark:text-gray-100">1</span>
              </div>

              {/* Card 2: New Deals */}
              <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between shadow-2xs">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">New Deals</span>
                <div className="w-12 h-10 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white my-auto shadow-2xs">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="4" y="10" width="4" height="10" rx="1" />
                    <rect x="10" y="4" width="4" height="16" rx="1" />
                    <rect x="16" y="8" width="4" height="12" rx="1" />
                  </svg>
                </div>
                <span className="text-lg font-bold text-gray-800 dark:text-gray-100">0</span>
              </div>

              {/* Card 3: Closed Won */}
              <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between shadow-2xs">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Closed Won</span>
                <div className="w-12 h-10 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white my-auto shadow-2xs">
                  <div className="w-5 h-2.5 border-t-2 border-b-2 border-white" />
                </div>
                <span className="text-lg font-bold text-gray-800 dark:text-gray-100">0</span>
              </div>
            </div>
          ) : activeTab === "documents" ? (
            /* 2 Documents Metric Cards */
            <div className="w-full grid grid-cols-2 gap-3">
              {/* Total Documents */}
              <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between shadow-2xs">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Total Documents</span>
                <div className="w-12 h-10 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white my-auto shadow-2xs">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="4" y="10" width="4" height="10" rx="1" />
                    <rect x="10" y="4" width="4" height="16" rx="1" />
                    <rect x="16" y="8" width="4" height="12" rx="1" />
                  </svg>
                </div>
                <span className="text-lg font-bold text-gray-800 dark:text-gray-100">0</span>
              </div>

              {/* New Documents (Last 7 Days) */}
              <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between shadow-2xs">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                  New Documents (Last 7 Days)
                </span>
                <div className="w-12 h-10 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white my-auto shadow-2xs">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="4" y="10" width="4" height="10" rx="1" />
                    <rect x="10" y="4" width="4" height="16" rx="1" />
                    <rect x="16" y="8" width="4" height="12" rx="1" />
                  </svg>
                </div>
                <span className="text-lg font-bold text-gray-800 dark:text-gray-100">0</span>
              </div>
            </div>
          ) : (
            /* Default: Next Follow-up Card (approx half of the right container) */
            <div className="w-1/2 min-w-[200px] bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between shadow-2xs">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Next Follow-up</span>
              <div className="w-12 h-10 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white my-auto shadow-2xs">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="4" y="10" width="4" height="10" rx="1" />
                  <rect x="10" y="4" width="4" height="16" rx="1" />
                  <rect x="16" y="8" width="4" height="12" rx="1" />
                </svg>
              </div>
              <span className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                {contact.nextFollowUp || "16 October, 2026"}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
