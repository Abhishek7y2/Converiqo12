"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Settings,
  User,
  Bell,
  Globe,
  Sliders,
  Shield,
  Key,
  Check,
  Moon,
  Sun,
  Monitor,
  Users,
  PhoneCall,
  Radio,
  Share2,
  Compass,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import { useTheme } from "@/providers/ThemeProvider";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [activeCategory, setActiveCategory] = useState("Appearance");
  const [density, setDensity] = useState<"Compact" | "Comfortable">("Compact");
  const [textSize, setTextSize] = useState("Medium");
  const [soundEnabled, setSoundEnabled] = useState(true);

  return (
    <div className="w-full text-[#1e293b] space-y-3 select-none">
      <CrmSectionTabs activeTab="Settings" />

      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-2xs overflow-hidden flex flex-col md:flex-row min-h-[560px]">
        {/* Left Category Nav (240px wide as specified in PDF Page 26) */}
        <div className="w-full md:w-[240px] border-r border-[#e2e8f0] dark:border-[#22365A] p-3 space-y-4 bg-[#f8fafc] dark:bg-[#13243F]/40 shrink-0">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2 px-2">
              Preferences
            </div>
            <div className="space-y-0.5">
              {[
                { id: "Appearance", icon: Sliders },
                { id: "Notifications", icon: Bell },
                { id: "Language & Region", icon: Globe },
              ].map((cat) => {
                const Icon = cat.icon;
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-[#ECEBEA] dark:bg-[#182A47] text-[#181818] dark:text-white font-semibold"
                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-gray-500" />
                    <span>{cat.id}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2 px-2">
              Organization & Access
            </div>
            <div className="space-y-0.5">
              {[
                { id: "Team & User Access", icon: Users },
                { id: "Telephony & DIDs", icon: PhoneCall },
                { id: "Channels & Webhooks", icon: Radio },
                { id: "Publishers & Partners", icon: Share2 },
                { id: "Lifecycle Journey", icon: Compass },
                { id: "API Keys & Integrations", icon: Key },
              ].map((cat) => {
                const Icon = cat.icon;
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-[#ECEBEA] dark:bg-[#182A47] text-[#181818] dark:text-white font-semibold"
                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-gray-500" />
                    <span>{cat.id}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Content Area (stops at 760px wide as specified in PDF Page 26) */}
        <div className="flex-1 p-6 max-w-[760px] space-y-6">
          {/* Appearance Section */}
          {activeCategory === "Appearance" && (
            <>
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Appearance</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Applies to you on every device. Changes take effect straight away.
                </p>
              </div>

              <div className="divide-y divide-gray-100 dark:divide-gray-800 border-t border-b border-gray-100 dark:border-gray-800 text-xs">
                {/* Theme Row */}
                <div className="py-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-white">Theme</span>
                    <p className="text-[11px] text-gray-500">Match system, Light, or Dark interface</p>
                  </div>
                  <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-[4px] p-0.5 bg-gray-50 dark:bg-gray-800">
                    <button
                      type="button"
                      onClick={() => setTheme("system")}
                      className={`p-1.5 rounded-[2px] transition-colors ${
                        theme === "system" ? "bg-white dark:bg-gray-700 shadow-xs text-blue-600" : "text-gray-400"
                      }`}
                      title="Match system"
                    >
                      <Monitor className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme("light")}
                      className={`p-1.5 rounded-[2px] transition-colors ${
                        theme === "light" ? "bg-white dark:bg-gray-700 shadow-xs text-amber-500" : "text-gray-400"
                      }`}
                      title="Light"
                    >
                      <Sun className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme("dark")}
                      className={`p-1.5 rounded-[2px] transition-colors ${
                        theme === "dark" ? "bg-white dark:bg-gray-700 shadow-xs text-blue-400" : "text-gray-400"
                      }`}
                      title="Dark"
                    >
                      <Moon className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Density Row */}
                <div className="py-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-white">Density</span>
                    <p className="text-[11px] text-gray-500">Compact (32px controls) vs Comfortable (40px rows)</p>
                  </div>
                  <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-[4px] p-0.5 bg-gray-50 dark:bg-gray-800">
                    {(["Compact", "Comfortable"] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDensity(d)}
                        className={`px-3 py-1 rounded-[2px] font-semibold text-xs transition-colors ${
                          density === d ? "bg-white dark:bg-gray-700 shadow-xs text-blue-600" : "text-gray-500"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text Size Row */}
                <div className="py-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-white">Text Size</span>
                    <p className="text-[11px] text-gray-500">Base body text size</p>
                  </div>
                  <select
                    value={textSize}
                    onChange={(e) => setTextSize(e.target.value)}
                    className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-xs font-semibold"
                  >
                    <option value="Small">Small (12px)</option>
                    <option value="Medium">Medium (13px, default)</option>
                    <option value="Large">Large (15px)</option>
                  </select>
                </div>

                {/* Play Sound for Notifications */}
                <div className="py-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-white">Call & Message Audio</span>
                    <p className="text-[11px] text-gray-500">Play tone for inbound calls and WhatsApp alerts</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((p) => !p)}
                    className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                      soundEnabled ? "bg-[#137BFF]" : "bg-gray-300 dark:bg-gray-700"
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        soundEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Team & User Access Section */}
          {activeCategory === "Team & User Access" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Team & User Access
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Manage departments, user accounts, and role-based permissions (RBAC).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Link
                  href="/team-management"
                  className="p-4 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-[#f8fafc] dark:bg-[#13243F] hover:border-[#137BFF] transition-all flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white mb-1">
                      Team Management
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Organize sales & telephony personnel into functional squads.
                    </p>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-[#137BFF] flex items-center gap-1">
                    <span>Manage Teams</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </Link>

                <Link
                  href="/user-management"
                  className="p-4 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-[#f8fafc] dark:bg-[#13243F] hover:border-[#137BFF] transition-all flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white mb-1">
                      User Management
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Invite users, toggle active status, and assign phone extensions.
                    </p>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-[#137BFF] flex items-center gap-1">
                    <span>Manage Users</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </Link>

                <Link
                  href="/role-management"
                  className="p-4 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-[#f8fafc] dark:bg-[#13243F] hover:border-[#137BFF] transition-all flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white mb-1">
                      Role Management
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Configure granular module view, edit, and export privileges.
                    </p>
                  </div>
                  <div className="mt-3 text-xs font-semibold text-[#137BFF] flex items-center gap-1">
                    <span>Manage Roles</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              </div>
            </div>
          )}

          {/* Telephony & DIDs Section */}
          {activeCategory === "Telephony & DIDs" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Telephony & Cloud DID
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Tata Teleservices Smartflo virtual numbers, call recordings, and forwarding.
                </p>
              </div>

              <div className="p-4 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-blue-50/50 dark:bg-blue-950/30 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-gray-900 dark:text-white">
                    Virtual DID Numbers & Audio Recording Sync
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    View and allocate 10-digit virtual DID numbers across team members.
                  </p>
                </div>
                <Link
                  href="/did-management"
                  className="h-8 px-4 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Open DID Manager</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Channels & Webhooks Section */}
          {activeCategory === "Channels & Webhooks" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Omnichannel Gateways
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Configure WhatsApp Cloud API, Live Website Chat Widget, and Email SMTP.
                </p>
              </div>

              <div className="p-4 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-emerald-50/50 dark:bg-emerald-950/30 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-gray-900 dark:text-white">
                    Channel Integrations & Status
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Meta WABA credentials, WebRTC dialer, and live chat widget code.
                  </p>
                </div>
                <Link
                  href="/channel-management"
                  className="h-8 px-4 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Open Channels</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Publishers Section */}
          {activeCategory === "Publishers & Partners" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Publishers & Affiliate Partners
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Partner tracking keys, CPL payout rates, and multi-touch lead attribution.
                </p>
              </div>

              <div className="p-4 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-purple-50/50 dark:bg-purple-950/30 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-gray-900 dark:text-white">
                    Publishers Directory & Onboarding
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Manage affiliate ad networks, conversion percentages, and postbacks.
                  </p>
                </div>
                <Link
                  href="/publishers"
                  className="h-8 px-4 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Open Publishers</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Lifecycle Journey Section */}
          {activeCategory === "Lifecycle Journey" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Entity Journey Mapping
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Configure visual lifecycle stages, automated triggers, and SLAs.
                </p>
              </div>

              <div className="p-4 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-blue-50/50 dark:bg-blue-950/30 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-gray-900 dark:text-white">
                    Service Boards & Journey Stages
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Map out customer transitions from discovery to invoice settlement.
                  </p>
                </div>
                <Link
                  href="/entity-journey"
                  className="h-8 px-4 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Open Journey</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* API Keys Section */}
          {activeCategory === "API Keys & Integrations" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Developer API Keys & Webhooks
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  REST API access tokens, event webhooks, and third-party integrations.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Production API Secret Key
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      readOnly
                      value="cnvrqo_live_sec_9918237461928374"
                      className="w-full px-3 py-1.5 border border-[#cbd5e1] dark:border-[#22365A] rounded-[4px] bg-gray-50 dark:bg-[#13243F] font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-[4px] border border-[#cbd5e1] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-xs font-semibold"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Event Webhook Secret
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      readOnly
                      value="whsec_meta_whatsapp_events_2026_xyz"
                      className="w-full px-3 py-1.5 border border-[#cbd5e1] dark:border-[#22365A] rounded-[4px] bg-gray-50 dark:bg-[#13243F] font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-[4px] border border-[#cbd5e1] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-xs font-semibold"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="text-center text-[12px] text-[#94a3b8] py-4">
        © 2026 Converiqo. Powered by ORBIT Enterprise Technologies. All Rights Reserved
      </div>
    </div>
  );
}
