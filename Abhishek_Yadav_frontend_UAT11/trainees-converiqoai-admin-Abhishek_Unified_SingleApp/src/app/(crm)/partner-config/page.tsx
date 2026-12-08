"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ArrowRight, Check } from "lucide-react";

export default function PartnerConfigPage() {
  const [serviceBoard, setServiceBoard] = useState("Career Counseling Cell");
  const [defaultSourceKey, setDefaultSourceKey] = useState("Justdial");
  const [ivrSourceKey, setIvrSourceKey] = useState("Affinity.Com");
  const [maxReenquired, setMaxReenquired] = useState("10");

  const [strictHierarchy, setStrictHierarchy] = useState(true);
  const [internationalTenant, setInternationalTenant] = useState(true);
  const [unifiedInbox, setUnifiedInbox] = useState(false);

  const [isSaved, setIsSaved] = useState(false);

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-100">
          <div className="flex-1 text-center">
            <h1 className="text-2xl font-bold text-[#137BFF] tracking-tight">
              Partner Configuration
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="px-4 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium transition shadow-sm"
            >
              Go To Dashboard
            </Link>
            <button
              onClick={handleSave}
              className="px-5 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium transition shadow-sm flex items-center gap-1.5"
            >
              {isSaved ? <Check className="w-4 h-4" /> : null}
              <span>{isSaved ? "Saved!" : "Save"}</span>
            </button>
          </div>
        </div>

        {/* Configuration Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start flex-1">
          {/* Left Column Controls */}
          <div className="flex flex-col gap-4">
            {/* Default Service Board */}
            <div className="bg-[#EBEEF2] rounded-xl p-4 transition-all">
              <label className="block text-[12px] font-medium text-gray-500 mb-1">
                Default Service Board
              </label>
              <div className="relative">
                <select
                  value={serviceBoard}
                  onChange={(e) => setServiceBoard(e.target.value)}
                  className="w-full bg-transparent text-[14px] font-medium text-gray-800 appearance-none cursor-pointer outline-none pr-8"
                >
                  <option value="Career Counseling Cell">
                    Career Counseling Cell
                  </option>
                  <option value="Digital Marketing 1">
                    Digital Marketing 1
                  </option>
                  <option value="Terra Verde Infra Holdings">
                    Terra Verde Infra Holdings
                  </option>
                  <option value="Manufacturing">Manufacturing</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-0 top-1 pointer-events-none" />
              </div>
            </div>

            {/* Default Source Key */}
            <div className="bg-[#EBEEF2] rounded-xl p-4 transition-all">
              <label className="block text-[12px] font-medium text-gray-500 mb-1">
                Default Source Key
              </label>
              <div className="relative">
                <select
                  value={defaultSourceKey}
                  onChange={(e) => setDefaultSourceKey(e.target.value)}
                  className="w-full bg-transparent text-[14px] font-medium text-gray-800 appearance-none cursor-pointer outline-none pr-8"
                >
                  <option value="Justdial">Justdial</option>
                  <option value="Affinity.Com">Affinity.Com</option>
                  <option value="Ola Cola">Ola Cola</option>
                  <option value="Makunai.Ai">Makunai.Ai</option>
                  <option value="Cambridge Heights-Cambridge Publisher">
                    Cambridge Heights-Cambridge Publisher
                  </option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-0 top-1 pointer-events-none" />
              </div>
            </div>

            {/* IVR Source Key */}
            <div className="bg-[#EBEEF2] rounded-xl p-4 transition-all">
              <label className="block text-[12px] font-medium text-gray-500 mb-1">
                IVR Source Key
              </label>
              <div className="relative">
                <select
                  value={ivrSourceKey}
                  onChange={(e) => setIvrSourceKey(e.target.value)}
                  className="w-full bg-transparent text-[14px] font-medium text-gray-800 appearance-none cursor-pointer outline-none pr-8"
                >
                  <option value="Affinity.Com">Affinity.Com</option>
                  <option value="Justdial">Justdial</option>
                  <option value="Meet">Meet</option>
                  <option value="Finance">Finance</option>
                  <option value="99 Acres">99 Acres</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-500 absolute right-0 top-1 pointer-events-none" />
              </div>
            </div>

            {/* Maximum Re-enquired count per source */}
            <div className="bg-[#EBEEF2] rounded-xl p-4 transition-all">
              <label className="block text-[12px] font-medium text-gray-500 mb-1">
                Maximum Re-enquired count per source
              </label>
              <input
                type="number"
                value={maxReenquired}
                onChange={(e) => setMaxReenquired(e.target.value)}
                className="w-full bg-transparent text-[14px] font-medium text-gray-800 outline-none"
              />
            </div>

            {/* DID Management Link */}
            <Link
              href="/did-management"
              className="bg-[#EBEEF2] hover:bg-[#e2e6eb] rounded-xl p-4 flex items-center justify-between transition cursor-pointer group"
            >
              <span className="text-[14px] font-medium text-gray-700 group-hover:text-gray-900">
                DID Management
              </span>
              <ArrowRight className="w-4 h-4 text-[#137BFF] group-hover:translate-x-0.5 transition-transform" />
            </Link>

            {/* Email Configuration Link */}
            <Link
              href="/email-configuration"
              className="bg-[#EBEEF2] hover:bg-[#e2e6eb] rounded-xl p-4 flex items-center justify-between transition cursor-pointer group"
            >
              <span className="text-[14px] font-medium text-gray-700 group-hover:text-gray-900">
                Email Configuration
              </span>
              <ChevronDown className="w-4 h-4 text-gray-500 group-hover:text-gray-700" />
            </Link>
          </div>

          {/* Right Column Toggles */}
          <div className="flex flex-col gap-4">
            {/* Strict Hierarchy Toggle */}
            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center justify-between">
              <span className="text-[14px] font-medium text-[#137BFF]">
                Is Strict Hierarchy Policy Required?
              </span>
              <button
                type="button"
                onClick={() => setStrictHierarchy(!strictHierarchy)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  strictHierarchy ? "bg-[#137BFF]" : "bg-gray-200"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    strictHierarchy ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* International Tenant Toggle */}
            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center justify-between">
              <span className="text-[14px] font-medium text-[#137BFF]">
                Is International Tenant?
              </span>
              <button
                type="button"
                onClick={() => setInternationalTenant(!internationalTenant)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  internationalTenant ? "bg-[#137BFF]" : "bg-gray-200"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    internationalTenant ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Unified Inbox Toggle */}
            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center justify-between">
              <span className="text-[14px] font-medium text-[#137BFF]">
                Unified Inbox
              </span>
              <button
                type="button"
                onClick={() => setUnifiedInbox(!unifiedInbox)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  unifiedInbox ? "bg-[#137BFF]" : "bg-gray-200"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    unifiedInbox ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Watermark */}
        <div className="mt-12 text-center text-xs text-gray-400">
          © 2026 <span className="text-[#137BFF] font-medium">Converiqo. Powered by ORBIT Enterprise Technologies.</span> All Rights Reserved
        </div>
      </div>
    </div>
  );
}
