"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronDown, ChevronUp, Users, Info } from "lucide-react";

export const WhatsAppAudienceCreateView: React.FC = () => {
  const router = useRouter();
  const [audienceName, setAudienceName] = useState("");
  const [parentAudience, setParentAudience] = useState("");
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null);

  const handleSubmit = () => {
    setUnavailableMsg(
      "Saved WhatsApp Audience CRUD (/api/v1/whatsapp/audiences) is not implemented in the backend. Use Campaign CSV validation (/api/v1/whatsapp/campaigns/:id/validate-audience-csv) instead."
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/audience"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Audiences</span>
        </Link>
      </div>

      <div className="max-w-3xl space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#071A3B] dark:text-white tracking-tight">
            Create New Audience
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Define the audience and optionally relate it to a broader parent audience.
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
              Audience Name *
            </label>
            <input
              type="text"
              placeholder="e.g., Enterprise_Clients, High_Value_Prospects"
              value={audienceName}
              onChange={(e) => setAudienceName(e.target.value)}
              className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
              Parent Audience
            </label>
            <select
              value={parentAudience}
              onChange={(e) => setParentAudience(e.target.value)}
              className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
            >
              <option value="">Saved audience endpoints not implemented in backend</option>
            </select>
            {unavailableMsg && (
              <div className="mt-2 p-2.5 rounded-[4px] bg-amber-50 border border-amber-200 text-xs text-amber-800">
                {unavailableMsg}
              </div>
            )}
            <span className="text-[11px] text-gray-400 mt-1 block">
              Choose a broader audience this belongs to.
            </span>
          </div>

          {/* Audience Hierarchy Guidelines Collapsible */}
          <div className="pt-3 border-t border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={() => setGuidelinesOpen(!guidelinesOpen)}
              className="w-full flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 py-1"
            >
              <div className="flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-[#008069]" />
                <span>Audience Hierarchy Guidelines</span>
              </div>
              <span className="text-xs text-gray-400 font-normal">
                {guidelinesOpen ? "Hide" : "Show"}
              </span>
            </button>

            {guidelinesOpen && (
              <div className="mt-3 p-3.5 bg-gray-50 dark:bg-gray-800/60 rounded-[4px] text-xs text-gray-600 dark:text-gray-300 leading-relaxed space-y-2 border border-gray-200 dark:border-gray-700">
                <p>
                  • Parent audiences aggregate all contacts contained in their child segments.
                </p>
                <p>
                  • When scheduling a WhatsApp campaign, targeting a parent audience automatically includes all sub-segments without duplicating messages.
                </p>
                <p>
                  • Duplicate phone numbers across multiple mapped audiences are automatically deduplicated at broadcast execution time.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={() => router.push("/whatsapp/audience")}
            className="h-8 px-5 rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 text-xs font-semibold hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="h-8 px-5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Create Audience</span>
          </button>
        </div>
      </div>
    </div>
  );
};
