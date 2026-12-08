"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Edit2,
  Save,
  Code,
  Plus,
  MessageSquare,
  Zap,
  Clock,
  LayoutGrid,
  GitBranch,
  Globe,
  Bot,
  X,
  Check,
  ChevronUp,
  ChevronDown,
  Copy,
  Download,
} from "lucide-react";

export const WhatsAppChatbotBuilderView: React.FC<{ botId?: string }> = ({
  botId = "bot_3",
}) => {
  const router = useRouter();
  const [botName, setBotName] = useState("Demo Session Monday");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [operationsDockOpen, setOperationsDockOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  const sampleGraphJson = {
    chatbot_id: botId,
    name: botName,
    status: isActive ? "ACTIVE" : "INACTIVE",
    cost_per_trigger: 1.4,
    nodes: [
      {
        id: "node_trigger_1",
        type: "TRIGGER",
        title: "Trigger 2",
        condition: "keyword_match",
        pattern: "DEMO|HIRE|CATALOG",
        next: "node_template_1",
      },
      {
        id: "node_template_1",
        type: "SEND_TEMPLATE",
        template: "sample_carousal_temp",
        category: "MARKETING",
        cards: [
          { title: "Interested", action: "node_flow_1" },
          { title: "Want to buy", action: "node_flow_1" },
        ],
      },
      {
        id: "node_flow_1",
        type: "WHATSAPP_FLOW",
        flow_id: "1818211738853369",
        screen_id: "SCREEN_FORM_1",
        next: "node_message_1",
      },
      {
        id: "node_message_1",
        type: "SEND_MESSAGE",
        text: "Thanks!! Our team will reach out promptly.",
      },
    ],
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(sampleGraphJson, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] -m-6 relative overflow-hidden select-none bg-slate-50 dark:bg-[#08111F]">
      {/* Top Builder Header (50px height matching ORBIT Enterprise AppShell) */}
      <div className="h-[50px] px-6 bg-white dark:bg-[#071A3B] border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0 shadow-2xs z-20">
        <div className="flex items-center gap-3">
          <Link
            href="/whatsapp/automation"
            className="flex items-center gap-1 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:text-[#008069] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>

          <div className="h-4 w-px bg-gray-200 dark:bg-gray-700" />

          {isEditingTitle ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={botName}
                onChange={(e) => setBotName(e.target.value)}
                className="h-8 px-2.5 text-xs font-semibold border border-[#008069] rounded-[4px] bg-white dark:bg-gray-800 focus:outline-none"
              />
              <button
                onClick={() => setIsEditingTitle(false)}
                className="h-8 px-2 rounded-[4px] bg-[#008069] text-white hover:bg-[#075E54] flex items-center justify-center transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                {botName}
              </span>
              <button
                onClick={() => setIsEditingTitle(true)}
                className="text-gray-400 hover:text-[#008069] transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right Action Controls (Standard 32px height, 4px radius) */}
        <div className="flex items-center gap-3">
          <div className="h-8 px-3 rounded-[4px] bg-[#E7F7EF] dark:bg-[#008069]/20 text-[#008069] dark:text-emerald-300 text-xs font-semibold border border-[#A7F3D0] dark:border-[#008069]/40 flex items-center">
            Est. cost: ₹1.40 / trigger
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">Active</span>
            <button
              onClick={() => setIsActive(!isActive)}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 inline-block ${
                isActive ? "bg-[#008069]" : "bg-gray-300 dark:bg-gray-600"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  isActive ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Save Button (Secondary Enterprise 32px) */}
          <button
            onClick={() => alert("Workflow graph saved successfully!")}
            className="h-8 px-3.5 rounded-[4px] bg-white hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-semibold border border-gray-300 dark:border-gray-600 flex items-center gap-1.5 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>

          {/* View JSON Button (Primary Enterprise Emerald #008069) */}
          <button
            onClick={() => setShowJsonModal(true)}
            className="h-8 px-3.5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Code className="w-3.5 h-3.5" />
            <span>View JSON</span>
          </button>
        </div>
      </div>

      {/* Blueprint Grid Canvas Area with Nodes */}
      <div className="flex-1 relative overflow-auto p-12 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:20px_20px] dark:bg-[radial-gradient(#30363D_1px,transparent_1px)]">
        {/* SVG connection lines between nodes */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
          {/* Wire 1: Trigger -> Send Template */}
          <path
            d="M 330 240 C 370 240, 390 220, 430 220"
            fill="none"
            stroke="#008069"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          {/* Wire 2: Send Template Card 1 -> WhatsApp Flow */}
          <path
            d="M 670 330 C 720 330, 720 240, 770 240"
            fill="none"
            stroke="#071A3B"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          {/* Wire 3: WhatsApp Flow -> Send a Message */}
          <path
            d="M 970 240 C 1000 240, 1010 240, 1040 240"
            fill="none"
            stroke="#25D366"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        </svg>

        {/* NODE 1: Trigger Node (Universal 4px Radius) */}
        <div className="absolute left-28 top-44 w-52 bg-white dark:bg-[#071A3B] rounded-[4px] p-4 shadow-sm border border-emerald-300 dark:border-emerald-700 z-10">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#008069]" />
              <span className="font-semibold text-xs text-gray-900 dark:text-white">Trigger</span>
            </div>
            <span className="text-gray-400">⋮</span>
          </div>
          <div className="px-2.5 py-1 bg-[#E7F7EF] dark:bg-[#008069]/20 rounded-[4px] text-xs font-semibold text-[#008069] dark:text-emerald-300">
            Trigger 2
          </div>
          <div className="text-[10px] text-gray-400 mt-2 font-mono">
            DEMO | HIRE | CATALOG
          </div>
          {/* Connection Port */}
          <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#008069] ring-4 ring-[#E7F7EF] dark:ring-emerald-950" />
        </div>

        {/* NODE 2: Send Template Node */}
        <div className="absolute left-[430px] top-12 w-64 bg-white dark:bg-[#071A3B] rounded-[4px] p-4 shadow-sm border border-gray-300 dark:border-gray-700 z-10 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-[#071A3B] dark:text-[#75B5FF]" />
              <span className="font-semibold text-xs text-gray-900 dark:text-white">
                Send Template
              </span>
            </div>
            <span className="text-gray-400">⋮</span>
          </div>

          <div className="text-xs font-semibold text-gray-800 dark:text-gray-200">
            sample_carousal_temp
          </div>

          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold bg-emerald-50 text-[#008069] border border-emerald-200">
              MARKETING
            </span>
            <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              CAROUSEL
            </span>
          </div>

          <p className="text-[11px] text-gray-500">
            This is sample test var carousal template
          </p>

          {/* Sample Card Media Image */}
          <div className="w-full h-24 rounded-[4px] bg-gray-900 overflow-hidden relative">
            <img
              src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=400&auto=format&fit=crop&q=60"
              alt="Carousel Thumbnail"
              className="w-full h-full object-cover opacity-80"
            />
          </div>

          <p className="text-[11px] text-gray-500">
            This is card 1 for sample you show your product details to.
          </p>

          <span className="text-[11px] font-semibold text-[#008069] hover:underline block text-center cursor-pointer">
            +1 more cards • Click to expand
          </span>

          {/* Card Button 1 */}
          <div className="p-2 rounded-[4px] border border-gray-200 dark:border-gray-700 text-center text-xs font-semibold text-[#071A3B] dark:text-[#75B5FF] relative hover:border-[#008069] transition-colors">
            Card 1: Interested
            <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#071A3B]" />
          </div>

          {/* Card Button 2 */}
          <div className="p-2 rounded-[4px] border border-gray-200 dark:border-gray-700 text-center text-xs font-semibold text-[#071A3B] dark:text-[#75B5FF] relative hover:border-[#008069] transition-colors">
            Card 2: Want to buy
            <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#071A3B]" />
          </div>
        </div>

        {/* NODE 3: WhatsApp Flow Node */}
        <div className="absolute left-[770px] top-44 w-52 bg-white dark:bg-[#071A3B] rounded-[4px] p-4 shadow-sm border border-emerald-300 dark:border-emerald-700 z-10 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#008069]" />
              <span className="font-semibold text-xs text-gray-900 dark:text-white">
                WhatsApp Flow
              </span>
            </div>
            <span className="text-gray-400">⋮</span>
          </div>

          <div className="text-xs font-semibold text-gray-800 dark:text-gray-200">
            Sample Text
          </div>
          <p className="text-[11px] text-gray-400">
            Just checking around the functionality
          </p>

          <div className="p-2 rounded-[4px] bg-[#E7F7EF] dark:bg-[#008069]/20 text-[#008069] dark:text-emerald-300 text-center text-xs font-semibold">
            Proceed
          </div>

          {/* Connection Port */}
          <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#25D366] ring-4 ring-[#E7F7EF] dark:ring-emerald-950" />
        </div>

        {/* NODE 4: Send a Message Node */}
        <div className="absolute left-[1040px] top-48 w-48 bg-white dark:bg-[#071A3B] rounded-[4px] p-4 shadow-sm border border-blue-200 dark:border-blue-800/80 z-10 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#008069]" />
              <span className="font-semibold text-xs text-gray-900 dark:text-white">
                Send a message
              </span>
            </div>
            <span className="text-gray-400">⋮</span>
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-300 font-medium">
            Thanks!!
          </div>
        </div>
      </div>

      {/* Bottom Dock: Add Operations */}
      <div className="bg-white dark:bg-[#071A3B] border-t border-gray-200 dark:border-gray-800 shadow-xl z-20 transition-all">
        <div
          onClick={() => setOperationsDockOpen(!operationsDockOpen)}
          className="py-1.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#008069] cursor-pointer hover:bg-[#E7F7EF]/40 dark:hover:bg-gray-800/40"
        >
          <span>Add Operations</span>
          {operationsDockOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </div>

        {operationsDockOpen && (
          <div className="px-6 py-3 flex items-center justify-around gap-4 overflow-x-auto">
            {[
              { icon: MessageSquare, label: "Send a Message" },
              { icon: Zap, label: "Trigger" },
              { icon: Clock, label: "Time Delay" },
              { icon: LayoutGrid, label: "Template" },
              { icon: MessageSquare, label: "Interactive Message" },
              { icon: GitBranch, label: "Whatsapp Flow" },
              { icon: Globe, label: "Webnode" },
              { icon: Bot, label: "MakunAI Agent" },
            ].map((op, idx) => (
              <button
                key={idx}
                onClick={() => alert(`Drag or click ${op.label} to place onto canvas`)}
                className="flex flex-col items-center gap-1 p-2 rounded-[4px] hover:bg-[#E7F7EF]/50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 transition-all shrink-0 group cursor-pointer"
              >
                <div className="w-9 h-9 rounded-[4px] bg-gray-100 dark:bg-gray-800 group-hover:bg-[#E7F7EF] dark:group-hover:bg-[#008069]/30 group-hover:text-[#008069] flex items-center justify-center transition-colors">
                  <op.icon className="w-4 h-4 text-gray-600 dark:text-gray-300 group-hover:text-[#008069]" />
                </div>
                <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                  {op.label}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* View JSON Modal (Strict 4px Radius & ORBIT Enterprise Tokens) */}
      {showJsonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 max-w-2xl w-full shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
              <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                Chatbot JSON
              </h3>
              <button onClick={() => setShowJsonModal(false)} className="p-1 rounded-[4px] text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 font-mono text-xs bg-slate-950 text-emerald-400 rounded-[4px] mt-4 leading-relaxed border border-slate-800">
              <pre>{JSON.stringify(sampleGraphJson, null, 2)}</pre>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-800 mt-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyJson}
                  className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-600 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copied ? "Copied!" : "Copy JSON"}</span>
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(sampleGraphJson, null, 2)], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${botName.toLowerCase().replace(/\s+/g, "_")}.json`;
                    a.click();
                  }}
                  className="h-8 px-3.5 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download JSON</span>
                </button>
              </div>

              <button
                onClick={() => setShowJsonModal(false)}
                className="h-8 px-4 rounded-[4px] bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-200 font-semibold text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
