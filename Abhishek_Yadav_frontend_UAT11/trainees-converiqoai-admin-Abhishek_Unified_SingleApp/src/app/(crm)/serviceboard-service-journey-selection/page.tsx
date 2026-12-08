"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, Info, ArrowRight } from "lucide-react";

interface JourneyOption {
  id: string;
  title: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

const JOURNEYS: JourneyOption[] = [
  {
    id: "j1",
    title: "Training & Education",
    bgClass: "bg-[#F3E8FF]",
    borderClass: "border-[#E9D5FF]",
    textClass: "text-[#6B21A8]",
  },
  {
    id: "j2",
    title: "Marketing & Promotions",
    bgClass: "bg-[#DCFCE7]",
    borderClass: "border-[#BBF7D0]",
    textClass: "text-[#166534]",
  },
  {
    id: "j3",
    title: "Consulting & Strategic Advice",
    bgClass: "bg-[#FFE4E6]",
    borderClass: "border-[#FECDD3]",
    textClass: "text-[#9F1239]",
  },
  {
    id: "j4",
    title: "Product Development",
    bgClass: "bg-[#DBEAFE]",
    borderClass: "border-[#BFDBFE]",
    textClass: "text-[#1E40AF]",
  },
  {
    id: "j5",
    title: "Partner Relationship Management",
    bgClass: "bg-[#F3F4F6]",
    borderClass: "border-[#E5E7EB]",
    textClass: "text-[#374151]",
  },
  {
    id: "j6",
    title: "Sales Support",
    bgClass: "bg-[#FEF9C3]",
    borderClass: "border-[#FEF08A]",
    textClass: "text-[#854D0E]",
  },
  {
    id: "j7",
    title: "Maintenance & Upgrades",
    bgClass: "bg-[#F1F5F9]",
    borderClass: "border-[#E2E8F0]",
    textClass: "text-[#334155]",
  },
  {
    id: "j8",
    title: "Product Implementation / Onboarding",
    bgClass: "bg-[#FCE7F3]",
    borderClass: "border-[#FBCFE8]",
    textClass: "text-[#9D174D]",
  },
  {
    id: "j9",
    title: "Billing & Accounts",
    bgClass: "bg-[#FFEDD5]",
    borderClass: "border-[#FED7AA]",
    textClass: "text-[#9A3412]",
  },
  {
    id: "j10",
    title: "Technical Support",
    bgClass: "bg-[#D1FAE5]",
    borderClass: "border-[#A7F3D0]",
    textClass: "text-[#065F46]",
  },
];

export default function ServiceBoardJourneySelectionPage() {
  const router = useRouter();
  const [boardName, setBoardName] = useState("");
  const [selectedJourneyId, setSelectedJourneyId] = useState<string>("j1");

  const handleContinue = () => {
    router.push("/service-board-management");
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-8 flex-1 max-w-7xl w-full mx-auto space-y-8">
        {/* Title */}
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-[#137BFF]">
            Adding New Service Board
          </h1>
          <User className="w-5 h-5 text-[#137BFF]" />
        </div>

        {/* Section 1: Service Board Name */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-gray-800">
            Service Board
          </label>
          <input
            type="text"
            placeholder="Enter service board name"
            value={boardName}
            onChange={(e) => setBoardName(e.target.value)}
            className="w-full max-w-sm px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500 shadow-sm"
          />
        </div>

        {/* Section 2: Add Service Journey */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#137BFF]">
                Add Service Journey
              </h2>
              <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                <span>Select from available default journeys designed for different industries</span>
                <Info className="w-3.5 h-3.5 text-gray-400" />
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleContinue}
                className="px-4 py-1.5 border border-blue-200 text-[#137BFF] hover:bg-blue-50 rounded-lg text-xs font-semibold transition"
              >
                SKIP & CREATE NEW
              </button>
              <button
                onClick={handleContinue}
                className="px-5 py-1.5 bg-[#8AB4F8] hover:bg-[#137BFF] text-white rounded-lg text-xs font-semibold shadow-sm transition"
              >
                CONTINUE
              </button>
            </div>
          </div>

          {/* 10 Journey Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {JOURNEYS.map((j) => {
              const isSelected = selectedJourneyId === j.id;
              return (
                <div
                  key={j.id}
                  onClick={() => setSelectedJourneyId(j.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer select-none min-h-[90px] flex items-center justify-center text-center ${
                    j.bgClass
                  } ${j.borderClass} ${
                    isSelected
                      ? "ring-2 ring-[#137BFF] shadow-md scale-[1.02]"
                      : "hover:shadow-sm"
                  }`}
                >
                  <span className={`text-xs font-medium ${j.textClass}`}>
                    {j.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Banner */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-gray-600 max-w-3xl leading-relaxed">
            Want to include additional information related to this service board?
            Custom sections help you add extra data or fields related to the
            service board. This is optional and can be configured based on your
            needs
          </p>
          <button
            onClick={handleContinue}
            className="flex items-center gap-2 px-5 py-2 bg-[#8AB4F8] hover:bg-[#137BFF] text-white rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <span>CONTINUE</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Watermark Footer */}
        <div className="pt-8 text-center text-xs text-gray-400">
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>{" "}
          All Rights Reserved
        </div>
      </div>
    </div>
  );
}
