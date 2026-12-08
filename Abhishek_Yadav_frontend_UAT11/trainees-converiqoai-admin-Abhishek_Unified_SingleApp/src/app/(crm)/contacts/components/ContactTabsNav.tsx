"use client";

import React, { useState } from "react";
import { Filter, ChevronDown, Plus } from "lucide-react";

export type ContactTabKey =
  | "details"
  | "addresses"
  | "orders"
  | "deals"
  | "documents"
  | "followups"
  | "history";

interface ContactTabsNavProps {
  activeTab: ContactTabKey;
  onTabChange: (tab: ContactTabKey) => void;
  onCreateOrderClick?: () => void;
  onHistoryFilterChange?: (filter: string) => void;
}

export default function ContactTabsNav({
  activeTab,
  onTabChange,
  onCreateOrderClick,
  onHistoryFilterChange,
}: ContactTabsNavProps) {
  const [historyFilter, setHistoryFilter] = useState("All history");
  const [showHistoryDropdown, setShowHistoryDropdown] = useState(false);

  const tabs: { key: ContactTabKey; label: string }[] = [
    { key: "details", label: "Contact Details" },
    { key: "addresses", label: "Addresses" },
    { key: "orders", label: "Orders" },
    { key: "deals", label: "Deals" },
    { key: "documents", label: "Documents" },
    { key: "followups", label: "Follow Ups" },
    { key: "history", label: "Contact History" },
  ];

  const handleSelectHistoryFilter = (filter: string) => {
    setHistoryFilter(filter);
    setShowHistoryDropdown(false);
    onHistoryFilterChange?.(filter);
  };

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#137BFF] pb-1">
        {/* Left Tabs List */}
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onTabChange(tab.key)}
                className={`text-xs font-semibold px-4 py-2 transition-all rounded-[4px] ${
                  isActive
                    ? "bg-[#137BFF] text-white shadow-2xs"
                    : "text-gray-600 dark:text-gray-300 hover:text-[#137BFF] hover:bg-blue-50/60 dark:hover:bg-gray-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right Side Controls depending on active tab */}
        {activeTab === "orders" && (
          <button
            type="button"
            onClick={onCreateOrderClick}
            className="h-8 px-3 rounded-[4px] border border-[#137BFF] text-[#137BFF] hover:bg-blue-50 dark:hover:bg-blue-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Order</span>
          </button>
        )}

        {activeTab === "history" && (
          <div className="flex items-center gap-3">
            {/* Filter button */}
            <button
              type="button"
              className="text-xs font-medium text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:text-[#137BFF]"
            >
              <span>Filter</span>
              <Filter className="w-3.5 h-3.5 text-gray-500" />
            </button>

            {/* All history dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowHistoryDropdown((p) => !p)}
                className="text-xs font-medium text-gray-800 dark:text-gray-200 inline-flex items-center gap-1.5 hover:text-[#137BFF]"
              >
                <span>{historyFilter}</span>
                <span className="w-5 h-5 rounded-full bg-[#137BFF] text-white flex items-center justify-center">
                  <ChevronDown className="w-3.5 h-3.5" />
                </span>
              </button>
              {showHistoryDropdown && (
                <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                  {["All history", "Status Changes", "Field Updates", "Follow Ups"].map(
                    (opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectHistoryFilter(opt)}
                        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                      >
                        {opt}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
