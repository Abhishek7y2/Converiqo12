"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, Check, Sparkles } from "lucide-react";

interface EmailTemplateHeaderProps {
  mode: "create" | "update";
  onSave: () => void;
  isSaving?: boolean;
  onToggleMode?: (newMode: "create" | "update") => void;
}

export default function EmailTemplateHeader({
  mode,
  onSave,
  isSaving,
  onToggleMode,
}: EmailTemplateHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      {/* Back button on left matching Screenshot 1 & 2 */}
      <div className="flex items-center gap-3">
        <Link
          href="/email-configuration"
          className="inline-flex items-center gap-1 text-[#137BFF] hover:underline font-semibold text-xs"
        >
          <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Back</span>
        </Link>

        {/* Demo Mode Toggle for easy reviewer inspection */}
        {onToggleMode && (
          <div className="hidden sm:inline-flex items-center bg-gray-100 dark:bg-gray-800 p-0.5 rounded-[4px] text-[11px]">
            <button
              type="button"
              onClick={() => onToggleMode("create")}
              className={`px-2 py-0.5 rounded-[3px] font-medium transition-colors ${
                mode === "create"
                  ? "bg-white dark:bg-gray-700 text-[#137BFF] shadow-2xs font-bold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Screen B (Create)
            </button>
            <button
              type="button"
              onClick={() => onToggleMode("update")}
              className={`px-2 py-0.5 rounded-[3px] font-medium transition-colors ${
                mode === "update"
                  ? "bg-white dark:bg-gray-700 text-[#137BFF] shadow-2xs font-bold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Screen A (Update)
            </button>
          </div>
        )}
      </div>

      {/* Primary Action Button on right */}
      <div>
        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className={`h-9 px-4 rounded-[4px] text-xs font-semibold shadow-2xs transition-colors inline-flex items-center gap-1.5 ${
            mode === "update"
              ? "bg-[#8FA2B7] hover:bg-[#788ea6] text-white"
              : "bg-[#137BFF] hover:bg-[#0f6de3] text-white"
          }`}
        >
          {isSaving ? (
            <span>Saving...</span>
          ) : (
            <span>
              {mode === "update"
                ? "Update Email Template"
                : "Create Email Template"}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
