"use client";

import React from "react";
import { X, Check } from "lucide-react";

export interface ColumnConfig {
  id: string;
  label: string;
  visible: boolean;
}

interface ColumnVisibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  columns: ColumnConfig[];
  onToggleColumn: (id: string) => void;
  onResetColumns: () => void;
}

export default function ColumnVisibilityModal({
  isOpen,
  onClose,
  columns,
  onToggleColumn,
  onResetColumns,
}: ColumnVisibilityModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-2xl p-4 text-xs animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
          <span className="font-bold text-gray-900 dark:text-white">Customize Table Columns</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-3 space-y-1.5 max-h-[300px] overflow-y-auto">
          {columns.map((col) => (
            <label
              key={col.id}
              className="flex items-center justify-between p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer select-none"
            >
              <span className="text-[12px] text-gray-700 dark:text-gray-300">{col.label}</span>
              <button
                type="button"
                onClick={() => onToggleColumn(col.id)}
                className={`w-4 h-4 rounded-[2px] border flex items-center justify-center transition-colors ${
                  col.visible
                    ? "bg-[#0B5FD3] border-[#0B5FD3] text-white"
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
            className="text-[11px] text-[#0B5CAB] hover:underline font-medium"
          >
            Reset to default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded bg-[#0B5FD3] text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

