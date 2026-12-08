"use client";

import React from "react";
import { AlertTriangle, X } from "lucide-react";
import { ChannelItem } from "../data/channelData";

interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  channel: ChannelItem | null;
}

export default function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  channel,
}: DeleteConfirmModalProps) {
  if (!isOpen || !channel) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in duration-150 select-none font-sans"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#0E1C33] rounded-[8px] border border-gray-200 dark:border-gray-800 shadow-2xl p-6 text-xs animate-in zoom-in-95 duration-150 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center text-red-600 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              Delete Channel
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
              Are you sure you want to delete <span className="font-semibold text-gray-800 dark:text-gray-200">&quot;{channel.channelName}&quot;</span>? This will unbind all associated service boards and deactivate the channel key.
            </p>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 rounded-[4px] bg-[#BA0517] hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Delete Channel
          </button>
        </div>
      </div>
    </div>
  );
}
