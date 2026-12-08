"use client";

import React from "react";
import { X, Check } from "lucide-react";

export interface ChannelColumnConfig {
  id: string;
  label: string;
  visible: boolean;
}

interface ChannelViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  columns: ChannelColumnConfig[];
  onToggleColumn: (id: string) => void;
  onResetColumns: () => void;
}

export default function ChannelViewModal({
  isOpen,
  onClose,
  columns,
  onToggleColumn,
  onResetColumns,
}: ChannelViewModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in duration-150 select-none font-sans"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm bg-white dark:bg-[#0E1C33] rounded-[6px] border border-gray-200 dark:border-gray-800 shadow-2xl p-4 text-xs animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
          <span className="font-bold text-gray-900 dark:text-white text-xs">
            Table View & Column Settings
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-3 space-y-1 max-h-[260px] overflow-y-auto">
          {columns.map((col) => (
            <label
              key={col.id}
              className="flex items-center justify-between p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer select-none"
            >
              <span className="text-[12px] text-gray-700 dark:text-gray-300 font-medium">
                {col.label}
              </span>
              <button
                type="button"
                onClick={() => onToggleColumn(col.id)}
                className={`w-4 h-4 rounded-[2px] border flex items-center justify-center transition-colors ${
                  col.visible
                    ? "bg-[#137BFF] border-[#137BFF] text-white"
                    : "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                }`}
              >
                {col.visible && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
            </label>
          ))}
        </div>

        <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <button
            type="button"
            onClick={onResetColumns}
            className="text-[11px] text-[#137BFF] hover:underline font-medium cursor-pointer"
          >
            Reset default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#137BFF] text-white text-xs font-semibold hover:bg-[#0B5FD3] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
