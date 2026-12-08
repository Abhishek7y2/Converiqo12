"use client";

import React from "react";
import { X, FileText, Download, CheckCircle2, Calendar, User, Phone } from "lucide-react";
import { ActivityLogItem } from "../data/activityData";

interface AttachmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: ActivityLogItem | null;
}

export default function AttachmentModal({
  isOpen,
  onClose,
  item,
}: AttachmentModalProps) {
  if (!isOpen || !item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="attachment-modal-title"
    >
      <div
        className="w-full max-w-[480px] bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] flex items-center justify-between bg-[var(--ui-surface-sub,#F3F3F3)]/60 dark:bg-[#13243F]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-[#0B5CAB]">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 id="attachment-modal-title" className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Attachment & Call Documentation
              </h2>
              <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)]">
                Lead ID: {item.leadId} · {item.leadName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded bg-[#f8fafc] dark:bg-[#13243F]/40 border border-[#e2e8f0] dark:border-[#22365A]">
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-gray-500">Agent:</span>
              <span className="font-semibold text-gray-800 dark:text-gray-200">{item.performedBy}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-gray-500">Date:</span>
              <span className="font-semibold text-gray-800 dark:text-gray-200">{item.createdDate} {item.createdTime}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-gray-500">Call Type:</span>
              <span className="font-semibold text-gray-800 dark:text-gray-200">{item.callType} ({item.callStatus})</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-gray-500">Method:</span>
              <span className="font-semibold text-gray-800 dark:text-gray-200">{item.method}</span>
            </div>
          </div>

          {/* Attachment Card */}
          {item.attachment ? (
            <div className="p-3.5 rounded border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <FileText className="w-5 h-5 text-blue-600 mt-0.5" />
                <div>
                  <div className="font-semibold text-gray-900 dark:text-white text-xs">
                    {item.attachment.name}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                    {item.attachment.fileSize || "1.2 MB"} · PDF Document
                  </div>
                  {item.attachment.content && (
                    <p className="mt-2 text-[12px] text-gray-600 dark:text-gray-300 leading-relaxed bg-white dark:bg-[#0E1C33] p-2 rounded border border-gray-100 dark:border-gray-800">
                      {item.attachment.content}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  alert(`Downloading ${item.attachment?.name}...`);
                }}
                className="shrink-0 p-1.5 rounded bg-white dark:bg-[#0E1C33] border border-blue-200 dark:border-blue-800 text-blue-600 hover:bg-blue-100 transition-colors"
                title="Download Attachment"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="text-center py-6 text-gray-500">
              No files or attachments recorded for this interaction.
            </div>
          )}

          {/* Call Telemetry / SIP Info */}
          {item.didNumber && (
            <div className="text-[11px] text-gray-500 dark:text-gray-400 space-y-1 border-t border-gray-100 dark:border-gray-800 pt-2">
              <div className="flex justify-between">
                <span>DID Trunk Line:</span>
                <span className="font-mono">{item.didNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Agent Extension:</span>
                <span className="font-mono">{item.agentNumber}</span>
              </div>
              {item.hangupCause && (
                <div className="flex justify-between">
                  <span>Hangup Cause:</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{item.hangupCause}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-[4px] bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white text-xs font-semibold shadow-xs transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

