"use client";

import React, { useState, useMemo } from "react";
import { Smartphone, Monitor } from "lucide-react";
import {
  PlaceholderMapping,
  ENTITY_SCHEMA,
} from "../../email-configuration/data/templatesData";

interface EmailPreviewPanelProps {
  htmlCode: string;
  placeholders?: PlaceholderMapping[];
}

export default function EmailPreviewPanel({
  htmlCode,
  placeholders = [],
}: EmailPreviewPanelProps) {
  const [deviceMode, setDeviceMode] = useState<"desktop" | "mobile">("desktop");

  // Compile and resolve placeholders for live preview
  const resolvedHtml = useMemo(() => {
    let result = htmlCode;

    // Resolve mapped placeholders like {{1}}
    placeholders.forEach((ph) => {
      const entityConfig = ENTITY_SCHEMA[ph.entityType] || ENTITY_SCHEMA.Lead;
      const sec = entityConfig.sections.find((s) => s.name === ph.section);
      const f = sec?.fields.find((field) => field.key === ph.field);
      const val = f?.previewValue || `{{${ph.field}}}`;

      // Replace {{1}} or other codes
      const regex = new RegExp(
        ph.code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "g"
      );
      result = result.replace(regex, val);
    });

    return result;
  }, [htmlCode, placeholders]);

  return (
    <div className="flex flex-col bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] overflow-hidden shadow-2xs h-full min-h-[540px]">
      {/* Blue Header Bar matching Screenshot 1 & 2 */}
      <div className="bg-[#137BFF] text-white px-4 py-2.5 flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide">Preview</span>
        <button
          type="button"
          onClick={() =>
            setDeviceMode((prev) => (prev === "desktop" ? "mobile" : "desktop"))
          }
          className="text-white hover:text-white/80 transition-colors p-1 rounded hover:bg-white/10"
          title={`Switch to ${deviceMode === "desktop" ? "Mobile" : "Desktop"} View`}
        >
          {deviceMode === "desktop" ? (
            <Smartphone className="w-4 h-4 stroke-[2]" />
          ) : (
            <Monitor className="w-4 h-4 stroke-[2]" />
          )}
        </button>
      </div>

      {/* Preview Body Container */}
      <div className="flex-1 bg-[#F8FAFC] dark:bg-[#0A1222] p-6 flex items-start justify-center overflow-auto">
        <div
          className={`transition-all duration-300 w-full flex justify-center ${
            deviceMode === "mobile"
              ? "max-w-[375px] bg-white dark:bg-[#0E1C33] rounded-[18px] border-4 border-gray-300 dark:border-gray-700 shadow-xl overflow-hidden p-2 my-2"
              : "max-w-[620px] bg-white dark:bg-[#0E1C33] rounded-[6px] shadow-sm border border-gray-100 dark:border-gray-800 p-4"
          }`}
        >
          <iframe
            title="Email Live Preview"
            srcDoc={resolvedHtml}
            sandbox="allow-same-origin"
            className="w-full min-h-[460px] border-none bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
