"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Edit2,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Apple,
  Smartphone,
  X,
  Check,
} from "lucide-react";

export const WhatsAppFlowCreateView: React.FC = () => {
  const router = useRouter();
  const [flowTitle, setFlowTitle] = useState("Create WhatsApp Flow");
  const [screens, setScreens] = useState([
    { id: "s1", title: "New Form", buttonText: "Continue" },
    { id: "s2", title: "Confirmation Screen", buttonText: "Submit" },
  ]);
  const [activeScreenId, setActiveScreenId] = useState("s1");
  const [activeScreenTitle, setActiveScreenTitle] = useState("New Form");
  const [activeButtonText, setActiveButtonText] = useState("Continue");
  const [formFields, setFormFields] = useState([
    { id: "f1", label: "Full Legal Name", type: "text", required: true },
    { id: "f2", label: "Select Service Tier", type: "select", options: ["Enterprise AI", "Custom Integration", "Support SLA"] },
  ]);

  const [deviceMode, setDeviceMode] = useState<"apple" | "android">("apple");

  const handleCreateFlow = () => {
    alert("WhatsApp Interactive Flow compiled into JSON schema & submitted to Meta!");
    router.push("/whatsapp/flows");
  };

  const addField = () => {
    const nextId = `f_${Date.now()}`;
    setFormFields([...formFields, { id: nextId, label: "New Field", type: "text", required: false }]);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center gap-3 text-xs text-gray-500">
        <Link
          href="/whatsapp/flows"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Flows</span>
        </Link>
        <span className="text-gray-300">/</span>
        <span className="font-semibold text-gray-800 dark:text-gray-200 text-xs">
          {flowTitle}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Column 1: Screens List (3 cols) */}
        <div className="lg:col-span-3 bg-white dark:bg-[#071A3B] rounded-[4px] p-5 border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">Screens</h3>
            <button
              onClick={() => {
                const newId = `s_${Date.now()}`;
                setScreens([...screens, { id: newId, title: "Next Screen", buttonText: "Next" }]);
              }}
              className="h-7 w-7 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white flex items-center justify-center transition-colors shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {screens.map((s) => (
              <div
                key={s.id}
                onClick={() => {
                  setActiveScreenId(s.id);
                  setActiveScreenTitle(s.title);
                  setActiveButtonText(s.buttonText);
                }}
                className={`p-2.5 rounded-[4px] flex items-center justify-between cursor-pointer border transition-all ${
                  activeScreenId === s.id
                    ? "bg-[#E7F7EF] dark:bg-[#008069]/20 border-[#008069] font-semibold text-[#008069]"
                    : "border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                }`}
              >
                <div className="flex items-center gap-2 text-xs">
                  <GripVertical className="w-3.5 h-3.5 text-gray-400" />
                  <span>{s.title}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Column 2: Edit Content (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
            <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
              Edit Content
            </h3>

            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Screen Title *
              </label>
              <input
                type="text"
                value={activeScreenTitle}
                onChange={(e) => setActiveScreenTitle(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                Button Text *
              </label>
              <input
                type="text"
                value={activeButtonText}
                onChange={(e) => setActiveButtonText(e.target.value)}
                className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
              />
            </div>

            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Form Fields ({formFields.length})
                </span>
                <button
                  type="button"
                  onClick={addField}
                  className="h-7 px-2.5 rounded-[4px] bg-[#E7F7EF] dark:bg-[#008069]/20 text-[#008069] text-xs font-semibold flex items-center gap-1 hover:bg-[#d4f2e3] transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Field</span>
                </button>
              </div>

              <div className="space-y-2">
                {formFields.map((f, i) => (
                  <div key={f.id} className="p-3 bg-gray-50/70 dark:bg-gray-800/40 rounded-[4px] space-y-1.5 border border-gray-200 dark:border-gray-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">{f.label}</span>
                      <button
                        onClick={() => setFormFields(formFields.filter((item) => item.id !== f.id))}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-[10px] text-gray-400 block uppercase font-mono">{f.type} {f.required ? "• Required" : ""}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={() => router.push("/whatsapp/flows")}
              className="h-8 px-5 rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-xs font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateFlow}
              className="h-8 px-6 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs transition-colors"
            >
              Create Flow
            </button>
          </div>
        </div>

        {/* Column 3: Flow Phone Preview (4 cols) */}
        <div className="lg:col-span-4 sticky top-6">
          <div className="flex items-center justify-center gap-2 mb-3">
            <button
              type="button"
              onClick={() => setDeviceMode("apple")}
              className={`h-7 px-3 rounded-[4px] border text-xs font-semibold flex items-center gap-1 transition-colors ${
                deviceMode === "apple" ? "bg-[#071A3B] text-white border-[#071A3B]" : "bg-white text-gray-600 border-gray-300"
              }`}
            >
              <Apple className="w-3.5 h-3.5" />
              <span>iOS</span>
            </button>
            <button
              type="button"
              onClick={() => setDeviceMode("android")}
              className={`h-7 px-3 rounded-[4px] border text-xs font-semibold flex items-center gap-1 transition-colors ${
                deviceMode === "android" ? "bg-[#071A3B] text-white border-[#071A3B]" : "bg-white text-gray-600 border-gray-300"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android</span>
            </button>
          </div>

          {/* Device Mockup for WhatsApp Flows */}
          <div className="w-[310px] mx-auto rounded-[32px] p-3 bg-neutral-900 shadow-xl border-4 border-neutral-800">
            <div className="rounded-[20px] overflow-hidden bg-white dark:bg-[#071A3B] h-[520px] flex flex-col justify-between p-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                  <span className="font-semibold text-xs text-gray-800 dark:text-white">{activeScreenTitle}</span>
                  <X className="w-4 h-4 text-gray-400" />
                </div>

                <div className="space-y-3">
                  {formFields.map((f, idx) => (
                    <div key={idx} className="space-y-1">
                      <label className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 block">
                        {f.label} {f.required && <span className="text-red-500">*</span>}
                      </label>
                      {f.type === "select" ? (
                        <select className="w-full h-8 px-2 text-xs border border-gray-300 rounded-[4px] bg-gray-50 text-gray-700">
                          {f.options?.map((opt, oi) => <option key={oi}>{opt}</option>)}
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder={`Enter ${f.label.toLowerCase()}`}
                          className="w-full h-8 px-2 text-xs border border-gray-300 rounded-[4px] bg-gray-50 text-gray-700"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 dark:border-gray-800">
                <button className="w-full h-8 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs transition-colors">
                  {activeButtonText}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
