"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Smile,
  Bold,
  Italic,
  Plus,
  Trash2,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Video,
  FileCheck,
  Lock,
  RefreshCw,
  Info,
  Apple,
  Smartphone,
  Monitor,
  ExternalLink,
  Phone,
} from "lucide-react";

export const WhatsAppTemplateBuilder: React.FC<{ templateId?: string }> = ({
  templateId,
}) => {
  const router = useRouter();
  const isAbandonedCart = templateId === "abandoned_cart" || !templateId;

  // Basic Information
  const [templateName, setTemplateName] = useState(
    templateId || "abandoned_cart"
  );
  const [category, setCategory] = useState("MARKETING");
  const [language, setLanguage] = useState("English");
  const [addOns, setAddOns] = useState("None");
  const [inboxVisibility, setInboxVisibility] = useState(true);

  // Accordion open/close states
  const [headerOpen, setHeaderOpen] = useState(true);
  const [bodyOpen, setBodyOpen] = useState(true);
  const [mapOpen, setMapOpen] = useState(true);
  const [footerOpen, setFooterOpen] = useState(true);
  const [buttonsOpen, setButtonsOpen] = useState(true);

  // Header Config
  const [headerType, setHeaderType] = useState<"None" | "Text" | "Image" | "Video" | "Document">("Image");

  // Body Content
  const defaultBody =
    "Hi {{1}},\n\nYou left items in your cart. Your selected items are reserved and waiting for you. Complete your order now with code CT100 for a special enterprise discount.";
  const [bodyContent, setBodyContent] = useState(defaultBody);
  const [var1Example, setVar1Example] = useState("Name");
  const [var2Example, setVar2Example] = useState("Amount");

  // Variable Mapping
  const [var1Map, setVar1Map] = useState("Default");
  const [var2Map, setVar2Map] = useState("Default");

  // Footer Content
  const [footerText, setFooterText] = useState("");

  // Interactive Buttons
  const [btnWebsite, setBtnWebsite] = useState(true);
  const [btnPhone, setBtnPhone] = useState(false);
  const [btnQuickReply, setBtnQuickReply] = useState(false);
  const [btnFlow, setBtnFlow] = useState(false);

  const [urlType, setUrlType] = useState<"static" | "dynamic">("static");
  const [websiteUrl, setWebsiteUrl] = useState("https://converiqo.ai/checkout");
  const [buttonText, setButtonText] = useState("Complete Purchase");

  // Phone preview device mode
  const [deviceMode, setDeviceMode] = useState<"apple" | "android" | "desktop">("apple");

  const handleAddVariable = () => {
    const nextVarIndex = (bodyContent.match(/\{\{\d+\}\}/g) || []).length + 1;
    setBodyContent((prev) => prev + ` {{${nextVarIndex}}}`);
  };

  const handleSubmit = () => {
    alert(`Template "${templateName}" submitted successfully to Meta!`);
    router.push("/whatsapp/templates");
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/templates"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Templates</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Form Editor Column (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card 1: Identity & Meta Sync Status */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1 mb-1">
                  <span>Template Name</span>
                  <Lock className="w-3 h-3 text-gray-400" />
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-mono focus:outline-none"
                    readOnly={isAbandonedCart}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 block">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[#008069]"
                >
                  <option value="MARKETING">Marketing</option>
                  <option value="UTILITY">Utility</option>
                  <option value="AUTHENTICATION">Authentication</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 block">
                  Language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[#008069]"
                >
                  <option value="English">English (US)</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Spanish">Spanish</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 block">
                  Add-ons
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={addOns}
                    onChange={(e) => setAddOns(e.target.value)}
                    className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 focus:outline-none focus:border-[#008069]"
                  >
                    <option value="None">None</option>
                    <option value="Catalog">Catalog</option>
                  </select>
                  <button className="h-8 w-8 shrink-0 rounded-[4px] border border-gray-300 dark:border-gray-700 hover:bg-gray-50 flex items-center justify-center text-gray-500">
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                  Allow in Team Inbox
                </h4>
                <p className="text-[11px] text-gray-500">
                  Agents can search and send this template directly from Inbox quick actions.
                </p>
              </div>
              <button
                onClick={() => setInboxVisibility(!inboxVisibility)}
                className={`w-9 h-5 rounded-full transition-colors relative p-0.5 inline-block ${
                  inboxVisibility ? "bg-[#008069]" : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    inboxVisibility ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Accordion 1: Header */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setHeaderOpen(!headerOpen)}
            >
              <div>
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Header (Optional)
                </h3>
                <p className="text-[11px] text-gray-500">
                  Add a title, image, video, or document to the top of your message.
                </p>
              </div>
              {headerOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </div>

            {headerOpen && (
              <div className="space-y-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                <div className="flex flex-wrap gap-2">
                  {(["None", "Text", "Image", "Video", "Document"] as const).map(
                    (type) => (
                      <button
                        key={type}
                        onClick={() => setHeaderType(type)}
                        className={`h-8 px-4 rounded-[4px] text-xs font-semibold border transition-all ${
                          headerType === type
                            ? "bg-[#008069] text-white border-[#008069] shadow-2xs"
                            : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {type}
                      </button>
                    )
                  )}
                </div>

                {headerType === "Image" && (
                  <div className="p-3 border border-gray-200 dark:border-gray-700 rounded-[4px] bg-gray-50 dark:bg-gray-800/40 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-700 dark:text-gray-300">
                        Header Sample Image
                      </span>
                      <span className="text-[11px] text-gray-400">JPG, PNG up to 5MB</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-12 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-[4px] flex items-center justify-center text-gray-400">
                        <ImageIcon className="w-5 h-5 text-[#008069]" />
                      </div>
                      <button className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-600 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 dark:text-gray-300">
                        Choose Sample File
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Accordion 2: Body */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setBodyOpen(!bodyOpen)}
            >
              <div>
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Body (Required)
                </h3>
                <p className="text-[11px] text-gray-500">
                  Enter the text for your message in the language you selected.
                </p>
              </div>
              {bodyOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </div>

            {bodyOpen && (
              <div className="space-y-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-2">
                    <button className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300">
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    onClick={handleAddVariable}
                    className="h-7 px-2.5 text-xs font-semibold text-[#008069] bg-[#E7F7EF] hover:bg-[#d5f3e4] rounded-[4px] flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Variable</span>
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={bodyContent}
                  onChange={(e) => setBodyContent(e.target.value)}
                  className="w-full p-3 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#008069] font-sans leading-relaxed"
                />

                <div className="flex items-center justify-between text-[11px] text-gray-400">
                  <span>Variables like &#123;&#123;1&#125;&#125; will be replaced with customer fields.</span>
                  <span>{bodyContent.length} / 1024</span>
                </div>

                {/* Example Values for Variables */}
                <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-[4px] border border-gray-200 dark:border-gray-700 space-y-2">
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 block">
                    Variable Sample Values (Required by Meta)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-gray-500 mb-0.5 block">&#123;&#123;1&#125;&#125;</label>
                      <input
                        type="text"
                        value={var1Example}
                        onChange={(e) => setVar1Example(e.target.value)}
                        placeholder="e.g. John Doe"
                        className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 focus:outline-none focus:border-[#008069]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-gray-500 mb-0.5 block">&#123;&#123;2&#125;&#125;</label>
                      <input
                        type="text"
                        value={var2Example}
                        onChange={(e) => setVar2Example(e.target.value)}
                        placeholder="e.g. 100.00"
                        className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 focus:outline-none focus:border-[#008069]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Accordion 3: Variable Mapping */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setMapOpen(!mapOpen)}
            >
              <div>
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Variable Mapping (Optional)
                </h3>
                <p className="text-[11px] text-gray-500">
                  Map template variables to your ORBIT CRM contact properties.
                </p>
              </div>
              {mapOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </div>

            {mapOpen && (
              <div className="space-y-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-[4px] flex items-center gap-2 text-xs text-[#008069] dark:text-emerald-300">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>Mapped variables populate automatically when triggering via automated flows.</span>
                </div>

                <div className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-[4px]">
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">&#123;&#123;1&#125;&#125;</span>
                  <select
                    value={var1Map}
                    onChange={(e) => setVar1Map(e.target.value)}
                    className="h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800"
                  >
                    <option value="Default">Contact: First Name</option>
                    <option value="Full">Contact: Full Name</option>
                    <option value="Company">Account: Company Name</option>
                  </select>
                </div>

                <div className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-[4px]">
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">&#123;&#123;2&#125;&#125;</span>
                  <select
                    value={var2Map}
                    onChange={(e) => setVar2Map(e.target.value)}
                    className="h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800"
                  >
                    <option value="Default">Order: Total Amount</option>
                    <option value="Discount">Order: Discount Code</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Accordion 4: Footer */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setFooterOpen(!footerOpen)}
            >
              <div>
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Footer (Optional)
                </h3>
                <p className="text-[11px] text-gray-500">
                  Add a short line of text to the bottom of your message.
                </p>
              </div>
              {footerOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </div>

            {footerOpen && (
              <div className="space-y-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                <input
                  type="text"
                  placeholder="e.g. Reply STOP to unsubscribe"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 focus:outline-none focus:border-[#008069]"
                />
              </div>
            )}
          </div>

          {/* Accordion 5: Interactive Buttons */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setButtonsOpen(!buttonsOpen)}
            >
              <div>
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Buttons (Optional)
                </h3>
                <p className="text-[11px] text-gray-500">
                  Add call-to-action buttons or quick replies to trigger flows.
                </p>
              </div>
              {buttonsOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </div>

            {buttonsOpen && (
              <div className="space-y-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="p-2.5 border border-gray-200 dark:border-gray-700 rounded-[4px] flex items-center gap-2 cursor-pointer hover:border-[#008069] transition-colors">
                    <input
                      type="checkbox"
                      checked={btnWebsite}
                      onChange={(e) => setBtnWebsite(e.target.checked)}
                      className="rounded-[2px] text-[#008069] focus:ring-[#008069]"
                    />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Website URL</span>
                  </label>

                  <label className="p-2.5 border border-gray-200 dark:border-gray-700 rounded-[4px] flex items-center gap-2 cursor-pointer hover:border-[#008069] transition-colors">
                    <input
                      type="checkbox"
                      checked={btnPhone}
                      onChange={(e) => setBtnPhone(e.target.checked)}
                      className="rounded-[2px] text-[#008069] focus:ring-[#008069]"
                    />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Phone Number</span>
                  </label>

                  <label className="p-2.5 border border-gray-200 dark:border-gray-700 rounded-[4px] flex items-center gap-2 cursor-pointer hover:border-[#008069] transition-colors">
                    <input
                      type="checkbox"
                      checked={btnQuickReply}
                      onChange={(e) => setBtnQuickReply(e.target.checked)}
                      className="rounded-[2px] text-[#008069] focus:ring-[#008069]"
                    />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Quick Reply</span>
                  </label>

                  <label className="p-2.5 border border-gray-200 dark:border-gray-700 rounded-[4px] flex items-center gap-2 cursor-pointer hover:border-[#008069] transition-colors">
                    <input
                      type="checkbox"
                      checked={btnFlow}
                      onChange={(e) => setBtnFlow(e.target.checked)}
                      className="rounded-[2px] text-[#008069] focus:ring-[#008069]"
                    />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">WhatsApp Flow</span>
                  </label>
                </div>

                {btnWebsite && (
                  <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-[4px] space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#008069]">URLs (1)</span>
                      <button className="text-xs font-semibold text-gray-700 dark:text-gray-300 hover:text-[#008069] flex items-center gap-1">
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Button</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="radio"
                          name="urlType"
                          checked={urlType === "static"}
                          onChange={() => setUrlType("static")}
                          className="text-[#008069] focus:ring-[#008069]"
                        />
                        <span className="text-gray-700 dark:text-gray-300">Static URL</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="radio"
                          name="urlType"
                          checked={urlType === "dynamic"}
                          onChange={() => setUrlType("dynamic")}
                          className="text-[#008069] focus:ring-[#008069]"
                        />
                        <span className="text-gray-700 dark:text-gray-300">Dynamic URL</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[11px] text-gray-500 mb-0.5 block">Button Label</label>
                        <input
                          type="text"
                          value={buttonText}
                          onChange={(e) => setButtonText(e.target.value)}
                          className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 focus:outline-none focus:border-[#008069]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-gray-500 mb-0.5 block">Website URL</label>
                        <input
                          type="text"
                          value={websiteUrl}
                          onChange={(e) => setWebsiteUrl(e.target.value)}
                          className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 focus:outline-none focus:border-[#008069]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-end gap-3 pt-4">
            <button
              onClick={() => router.push("/whatsapp/templates")}
              className="h-8 px-5 rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-semibold text-xs hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="h-8 px-6 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white font-semibold text-xs shadow-2xs transition-colors"
            >
              Save Template
            </button>
          </div>
        </div>

        {/* Right Phone Mockup Column (5 cols) */}
        <div className="lg:col-span-5 sticky top-6 flex flex-col items-center">
          {/* Device Switcher (4px Radius) */}
          <div className="flex items-center gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-[4px] mb-4">
            <button
              onClick={() => setDeviceMode("apple")}
              className={`p-1.5 rounded-[4px] transition-all ${
                deviceMode === "apple" ? "bg-[#071A3B] text-white shadow-2xs" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Apple className="w-4 h-4" />
            </button>
            <button
              onClick={() => setDeviceMode("android")}
              className={`p-1.5 rounded-[4px] transition-all ${
                deviceMode === "android" ? "bg-[#071A3B] text-white shadow-2xs" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Smartphone className="w-4 h-4" />
            </button>
            <button
              onClick={() => setDeviceMode("desktop")}
              className={`p-1.5 rounded-[4px] transition-all ${
                deviceMode === "desktop" ? "bg-[#071A3B] text-white shadow-2xs" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Monitor className="w-4 h-4" />
            </button>
          </div>

          {/* WhatsApp Phone Mockup Frame */}
          <div className="w-72 h-[520px] rounded-[36px] border-[8px] border-gray-900 bg-[#ECE5DD] overflow-hidden flex flex-col shadow-xl relative">
            {/* Dynamic island / speaker */}
            <div className="h-6 bg-black flex items-center justify-between px-6 text-[10px] text-white font-medium">
              <span>9:41</span>
              <div className="w-16 h-3 bg-black rounded-full" />
              <span>5G</span>
            </div>

            {/* WhatsApp Contact Header */}
            <div className="bg-[#075E54] text-white px-3 py-2 flex items-center justify-between text-xs shadow-xs">
              <div className="flex items-center gap-2 truncate">
                <ChevronLeft className="w-4 h-4" />
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center font-bold text-[10px]">
                  C
                </div>
                <span className="font-semibold truncate text-[11px]">ORBIT Enterprise</span>
              </div>
              <div className="flex items-center gap-2">
                <Video className="w-3.5 h-3.5" />
                <Phone className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Chat Conversation area */}
            <div className="flex-1 p-3 overflow-y-auto space-y-2 bg-[radial-gradient(#CBD5E1_0.8px,transparent_0.8px)] [background-size:12px_12px]">
              <div className="flex justify-center">
                <span className="px-2 py-0.5 rounded-[4px] bg-white/80 text-[9px] font-medium text-gray-500 shadow-2xs">
                  Today
                </span>
              </div>

              {/* Template Bubble (4px Radius) */}
              <div className="bg-white rounded-[4px] p-2.5 shadow-2xs space-y-2 max-w-[240px]">
                {/* Header Image */}
                {headerType === "Image" && (
                  <div className="w-full h-28 bg-[#E7F7EF] rounded-[4px] overflow-hidden border border-[#A7F3D0] flex flex-col items-center justify-center text-center p-2">
                    <span className="text-[11px] font-bold text-[#008069] tracking-wider">CONVERIQO ENTERPRISE</span>
                    <span className="text-[9px] text-[#0B5C55]">Official WhatsApp Solution</span>
                  </div>
                )}

                {/* Body Text */}
                <div className="text-[11px] text-gray-800 whitespace-pre-line leading-relaxed px-0.5">
                  {bodyContent.replace("{{1}}", var1Example || "Name")}
                </div>

                {/* Footer */}
                {footerText && (
                  <div className="text-[9px] text-gray-400 px-0.5">{footerText}</div>
                )}

                {/* Interactive CTA button */}
                {btnWebsite && (
                  <div className="pt-1.5 border-t border-gray-100">
                    <button className="w-full h-7 px-3 rounded-[4px] text-[#008069] bg-[#E7F7EF] hover:bg-[#d4f2e3] font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors">
                      <span>{buttonText}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Input bar */}
            <div className="p-2 bg-white/95 border-t border-gray-200 flex items-center justify-between text-gray-400 text-xs">
              <span className="font-bold">+</span>
              <div className="w-40 h-6 bg-gray-100 rounded-[4px]" />
              <span className="text-[10px]">Send</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
