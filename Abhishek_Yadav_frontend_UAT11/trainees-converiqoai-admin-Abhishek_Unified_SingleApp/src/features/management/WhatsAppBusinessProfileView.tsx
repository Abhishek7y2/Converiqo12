"use client";

import React, { useState } from "react";
import {
  Phone,
  Trash2,
  Edit2,
  CheckCircle2,
  Upload,
  Globe,
  MapPin,
  Mail,
  Plus,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Code2,
} from "lucide-react";

export const WhatsAppBusinessProfileView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"profile" | "widget" | "crm" | "opted">("profile");
  const [selectedPhone, setSelectedPhone] = useState("+917303393703");
  const [displayName, setDisplayName] = useState("ORBIT Enterprise Account");
  const [username, setUsername] = useState("ORBIT");
  const [email, setEmail] = useState("sales@converiqo.ai");
  const [address, setAddress] = useState("301 B (3rd Floor), World Trade Tower, Sector 16, Noida, Uttar Pradesh");
  const [website, setWebsite] = useState("https://converiqo.ai/");
  const [description, setDescription] = useState(
    "ORBIT Enterprise WhatsApp Cloud API platform: omnichannel customer messaging, automated broadcasts, conversational AI chatbots, and deep CRM lead synchronization."
  );
  const [vertical, setVertical] = useState("Professional Services");

  // Widget State (17_56_03.png)
  const [widgetFramework, setWidgetFramework] = useState<"HTML5" | "React" | "Vue" | "Angular" | "Next">("HTML5");
  const [widgetColor, setWidgetColor] = useState("#00a884");
  const [widgetShape, setWidgetShape] = useState<"pill" | "round">("pill");
  const [widgetGreeting, setWidgetGreeting] = useState("Hi! I would like to learn more about your services.");
  const [widgetCopied, setWidgetCopied] = useState(false);

  // CRM State (17_56_15.png)
  const [magloConnected, setMagloConnected] = useState(true);
  const [pushToMaglo, setPushToMaglo] = useState(true);
  const [magloApiKey, setMagloApiKey] = useState("");

  // Opted Keywords State (17_56_32.png)
  const [optKeywords, setOptKeywords] = useState(["stop", "unsubscribe", "block", "cancel"]);
  const [newKeyword, setNewKeyword] = useState("");

  const handleAddKeyword = () => {
    if (newKeyword.trim() && !optKeywords.includes(newKeyword.trim().toLowerCase())) {
      setOptKeywords([...optKeywords, newKeyword.trim().toLowerCase()]);
      setNewKeyword("");
    }
  };

  const getWidgetCode = () => {
    if (widgetFramework === "React" || widgetFramework === "Next") {
      return `import Script from 'next/script';\n\nexport function WhatsAppChatWidget() {\n  return (\n    <Script\n      src="https://cdn.converiqo.ai/widget.js"\n      data-phone="${selectedPhone}"\n      data-color="${widgetColor}"\n      data-shape="${widgetShape}"\n      data-greeting="${widgetGreeting}"\n      strategy="lazyOnload"\n    />\n  );\n}`;
    }
    return `<!-- ORBIT WhatsApp Website Widget -->\n<script\n  src="https://cdn.converiqo.ai/widget.js"\n  data-phone="${selectedPhone}"\n  data-color="${widgetColor}"\n  data-shape="${widgetShape}"\n  data-greeting="${widgetGreeting}">\n</script>`;
  };

  const handleCopyWidget = () => {
    navigator.clipboard.writeText(getWidgetCode());
    setWidgetCopied(true);
    setTimeout(() => setWidgetCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#071A3B] dark:text-white">
            Business Profile
          </h2>
          <p className="text-xs text-gray-500">
            Official Meta WhatsApp Business Account (WABA) profile attributes and verified identity.
          </p>
        </div>

        <button
          onClick={() => alert("Synchronized verified profile data with Meta Graph API")}
          className="px-4 py-2 bg-[#393E79] hover:bg-[#2C3160] text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Sync with Meta</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Phone Numbers List (3 cols) */}
        <div className="lg:col-span-3 bg-white dark:bg-[#071A3B] rounded-[4px] p-5 border border-gray-100 dark:border-gray-800 shadow-xs space-y-4">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-400">
            Phone Numbers
          </h3>
          <input
            type="text"
            placeholder="Search name or number"
            className="w-full p-2 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-white"
          />

          <div className="space-y-2 pt-1">
            <span className="text-[10px] uppercase font-bold text-gray-400 block">
              Active Numbers
            </span>

            {/* Number 1 */}
            <div
              onClick={() => setSelectedPhone("+917303393703")}
              className={`p-3 rounded-[4px] border flex items-center justify-between cursor-pointer transition-all ${
                selectedPhone === "+917303393703"
                  ? "bg-[#E7F7EF] dark:bg-[#008069]/20 border-[#008069]"
                  : "border-gray-100 dark:border-gray-800 hover:bg-gray-50"
              }`}
            >
              <div>
                <span className="font-mono font-bold text-xs text-gray-800 dark:text-gray-200 block">
                  +917303393703
                </span>
                <span className="text-[10px] text-gray-400 truncate max-w-[130px] block">
                  Makunai Global De...
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  High
                </span>
                <Trash2 className="w-3.5 h-3.5 text-red-400 hover:text-red-600" />
              </div>
            </div>

            {/* Number 2 */}
            <div
              onClick={() => setSelectedPhone("+15553094012")}
              className={`p-3 rounded-[4px] border flex items-center justify-between cursor-pointer transition-all ${
                selectedPhone === "+15553094012"
                  ? "bg-[#E7F7EF] dark:bg-[#008069]/20 border-[#008069]"
                  : "border-gray-100 dark:border-gray-800 hover:bg-gray-50"
              }`}
            >
              <div>
                <span className="font-mono font-bold text-xs text-gray-800 dark:text-gray-200 block">
                  +15553094012
                </span>
                <span className="text-[10px] text-gray-400 truncate max-w-[130px] block">
                  Kanishk Infotech
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-gray-100 text-gray-500">
                  Unknown
                </span>
                <Trash2 className="w-3.5 h-3.5 text-red-400 hover:text-red-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Middle Column: Form Details (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-xs space-y-5">
          {/* Tabs matching 17_55_51.png, 17_56_03.png, 17_56_15.png, 17_56_32.png */}
          <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-3 overflow-x-auto">
            {[
              { id: "profile", label: "Profile Details" },
              { id: "widget", label: "Website Widget" },
              { id: "crm", label: "CRM Integrations" },
              { id: "opted", label: "WhatsApp Opted" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ${
                  activeTab === t.id
                    ? "bg-[#393E79] text-white shadow-xs"
                    : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Connected Number Banner */}
          <div className="p-3 bg-gray-50/70 dark:bg-gray-800/40 rounded-[4px] flex items-center justify-between border border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#393E79]" />
              <div>
                <span className="font-mono font-bold text-xs text-gray-800 dark:text-gray-200 block">
                  {selectedPhone}
                </span>
                <span className="text-[10px] text-gray-400">
                  Makunai Global Demo Account
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
              CONNECTED
            </span>
          </div>

          {/* TAB 1: Profile Details (17_55_51.png) */}
          {activeTab === "profile" && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Profile picture
                </label>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-gray-400">
                    Only JPEG, JPG and PNG images allowed of max 5 MB
                  </span>
                  <button className="px-3 py-1.5 rounded-lg bg-[#393E79] text-white font-bold text-xs hover:bg-[#2C3160]">
                    Choose file
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Display name
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="flex-1 p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                  />
                  <span className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                    Approved
                  </span>
                  <Edit2 className="w-4 h-4 text-gray-400" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Username
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400 font-bold">@</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="flex-1 p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                  />
                  <Edit2 className="w-4 h-4 text-gray-400" />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  <span>Email</span>
                  <span className="text-gray-400">{email.length}/128</span>
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  <span>Address</span>
                  <span className="text-gray-400">{address.length}/256</span>
                </div>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  <span>Websites</span>
                  <span className="text-gray-400">{website.length}/256</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="flex-1 p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                  />
                  <Trash2 className="w-4 h-4 text-red-400" />
                </div>
                <button className="text-xs font-bold text-[#008069] hover:underline mt-2 block">
                  + Add Website
                </button>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  <span>Description</span>
                  <span className="text-gray-400">{description.length}/512</span>
                </div>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Vertical
                </label>
                <select
                  value={vertical}
                  onChange={(e) => setVertical(e.target.value)}
                  className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                >
                  <option>Professional Services</option>
                  <option>Retail &amp; eCommerce</option>
                  <option>Finance &amp; Banking</option>
                  <option>Education</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button className="py-2 px-5 rounded-lg border border-gray-300 text-xs font-bold text-gray-600 hover:bg-gray-50">
                  Reset
                </button>
                <button
                  onClick={() => alert("Business profile changes updated with Meta Cloud API!")}
                  className="py-2 px-5 rounded-lg bg-[#008069] hover:bg-[#075E54] text-white text-xs font-bold shadow-xs transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Website Widget (17_56_03.png) */}
          {activeTab === "widget" && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-2">
                  Select Framework / Platform
                </label>
                <div className="flex flex-wrap gap-2">
                  {(["HTML5", "React", "Vue", "Angular", "Next"] as const).map((fw) => (
                    <button
                      key={fw}
                      type="button"
                      onClick={() => setWidgetFramework(fw)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                        widgetFramework === fw
                          ? "bg-[#393E79] text-white border-[#393E79]"
                          : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {fw}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Widget Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={widgetColor}
                      onChange={(e) => setWidgetColor(e.target.value)}
                      className="w-8 h-8 rounded border border-gray-200 cursor-pointer p-0"
                    />
                    <input
                      type="text"
                      value={widgetColor}
                      onChange={(e) => setWidgetColor(e.target.value)}
                      className="flex-1 p-2 text-xs font-mono border border-gray-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                    Button Style
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setWidgetShape("pill")}
                      className={`flex-1 py-2 text-xs font-bold rounded-lg border ${
                        widgetShape === "pill"
                          ? "bg-[#008069] text-white border-[#008069]"
                          : "bg-white border-gray-200 text-gray-700"
                      }`}
                    >
                      Pill
                    </button>
                    <button
                      type="button"
                      onClick={() => setWidgetShape("round")}
                      className={`flex-1 py-2 text-xs font-bold rounded-lg border ${
                        widgetShape === "round"
                          ? "bg-[#008069] text-white border-[#008069]"
                          : "bg-white border-gray-200 text-gray-700"
                      }`}
                    >
                      Round
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Default Pre-filled Greeting
                </label>
                <input
                  type="text"
                  value={widgetGreeting}
                  onChange={(e) => setWidgetGreeting(e.target.value)}
                  className="w-full p-2.5 text-xs border border-gray-200 rounded-lg"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Embed Code Snippet
                </label>
                <div className="p-3 bg-slate-900 text-emerald-400 font-mono text-xs rounded-[4px] overflow-x-auto relative">
                  <pre>{getWidgetCode()}</pre>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleCopyWidget}
                  className="px-4 py-2 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{widgetCopied ? "Copied to Clipboard!" : "Copy Code"}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: CRM Integrations (17_56_15.png) */}
          {activeTab === "crm" && (
            <div className="space-y-4">
              <div className="p-5 rounded-[4px] border border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[4px] bg-[#008069]/10 text-[#008069] flex items-center justify-center font-black text-sm">
                      M
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                        Maglo CRM Integration
                      </h4>
                      <p className="text-[11px] text-gray-500">
                        Bi-directional sync of WhatsApp conversations &amp; leads
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                    CONNECTED
                  </span>
                </div>

                <div className="pt-2 border-t border-gray-200 dark:border-gray-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-gray-800 dark:text-white block">
                        Push to Maglo
                      </span>
                      <span className="text-[10px] text-gray-400">
                        Automatically export incoming WhatsApp chats as sales leads
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPushToMaglo(!pushToMaglo)}
                      className={`w-9 h-5 rounded-full transition-colors relative p-0.5 inline-block ${
                        pushToMaglo ? "bg-[#008069]" : "bg-gray-300"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          pushToMaglo ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 block mb-1">
                      Maglo API Key
                    </label>
                    <input
                      type="password"
                      value={magloApiKey}
                      onChange={(e) => setMagloApiKey(e.target.value)}
                      className="w-full p-2 text-xs border border-gray-200 rounded-lg bg-white dark:bg-gray-900 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => alert("Maglo CRM API connection verified successfully!")}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  Test Connection
                </button>
                <button
                  type="button"
                  onClick={() => alert("CRM integration settings saved!")}
                  className="px-4 py-2 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold shadow-xs"
                >
                  Save Settings
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: WhatsApp Opted (17_56_32.png) */}
          {activeTab === "opted" && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-xs text-gray-800 dark:text-white mb-1">
                  Opt-out Keywords
                </h4>
                <p className="text-[11px] text-gray-500">
                  When a customer texts any of these keywords, they will be automatically removed from broadcast audience lists.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Enter keyword (e.g., stop, end)"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  className="flex-1 p-2 text-xs border border-gray-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleAddKeyword}
                  className="px-3 py-2 bg-[#008069] hover:bg-[#075E54] text-white rounded-lg text-xs font-bold"
                >
                  + Add
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {optKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-full text-xs font-semibold flex items-center gap-1.5"
                  >
                    <span>{kw}</span>
                    <button
                      type="button"
                      onClick={() => setOptKeywords(optKeywords.filter((k) => k !== kw))}
                      className="text-gray-400 hover:text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-[4px] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                  Meta strictly enforces that user opt-out requests must be respected immediately without re-engagement.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Card Preview (4 cols) matching Screenshot 17_55_51.png */}
        <div className="lg:col-span-4 sticky top-6">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-100 dark:border-gray-800 shadow-md space-y-4">
            <h3 className="font-bold text-xs uppercase tracking-wider text-gray-400">
              Card Preview
            </h3>

            <div className="p-4 rounded-[4px] border border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#393E79] text-white font-bold text-xl flex items-center justify-center border-2 border-white shadow-xs">
                C
              </div>

              <div>
                <div className="flex items-center justify-center gap-1">
                  <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                    {displayName}
                  </h4>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 fill-emerald-500 text-white" />
                </div>
                <span className="text-xs text-gray-500 font-mono">{selectedPhone}</span>
              </div>

              <p className="text-[11px] text-gray-600 dark:text-gray-300 text-left leading-relaxed">
                {description}
              </p>

              <div className="text-left space-y-2 pt-2 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300">
                <div className="flex items-center gap-2">
                  <span className="font-bold">💼</span>
                  <span>{vertical}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                  <span className="text-[11px] leading-tight">{address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="text-[11px] text-[#008069] truncate font-semibold">{website}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
