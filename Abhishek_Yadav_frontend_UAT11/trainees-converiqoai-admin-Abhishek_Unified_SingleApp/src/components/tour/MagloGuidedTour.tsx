"use client";

import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Filter,
  Users,
  Clock,
  Phone,
  BarChart2,
  FolderKanban,
  UserCheck,
  Inbox,
  UserPlus,
  PhoneCall,
  Building2,
  Columns3,
  PhoneForwarded,
  Mail,
  Settings,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export interface TourStepConfig {
  id: number;
  title: string;
  description: string;
  targetId: string;
  arrowPosition: "left" | "right" | "top" | "bottom";
  icon: React.ReactNode;
}

export const MAGLO_16_TOUR_STEPS: TourStepConfig[] = [
  {
    id: 1,
    title: "DASHBOARD YOUR COMMAND CENTER",
    description: "Monitor all your key sales metrics in one clean dashboard.",
    targetId: "tour-sidebar-dashboard",
    arrowPosition: "left",
    icon: <LayoutDashboard className="w-4 h-4 text-white" />,
  },
  {
    id: 2,
    title: "QUICK FILTERS",
    description: "View data by day, week, or month to analyze trends and performance.",
    targetId: "tour-quick-filters",
    arrowPosition: "right",
    icon: <Filter className="w-4 h-4 text-white" />,
  },
  {
    id: 3,
    title: "LEAD INSIGHTS",
    description: "Track lead generation velocity, fresh leads, and conversion ratios.",
    targetId: "tour-lead-insights",
    arrowPosition: "top",
    icon: <Users className="w-4 h-4 text-white" />,
  },
  {
    id: 4,
    title: "FOLLOW-UP INSIGHTS",
    description: "Keep track of planned, pending, and overdue customer callbacks.",
    targetId: "tour-followup-insights",
    arrowPosition: "top",
    icon: <Clock className="w-4 h-4 text-white" />,
  },
  {
    id: 5,
    title: "CALL INSIGHTS",
    description: "Analyze call duration, talk time, missed calls, and connection success.",
    targetId: "tour-call-insights",
    arrowPosition: "top",
    icon: <Phone className="w-4 h-4 text-white" />,
  },
  {
    id: 6,
    title: "SERVICE BOARD ANALYTICS",
    description: "View active user distribution and capacity across all service boards.",
    targetId: "tour-service-boards",
    arrowPosition: "right",
    icon: <BarChart2 className="w-4 h-4 text-white" />,
  },
  {
    id: 7,
    title: "ORGANIZATION SELECTOR",
    description: "Switch seamlessly between client workspaces and enterprise branches.",
    targetId: "tour-header-org",
    arrowPosition: "top",
    icon: <FolderKanban className="w-4 h-4 text-white" />,
  },
  {
    id: 8,
    title: "TEAM SELECTOR",
    description: "Filter dashboards across sales, verification, dispatch, and OFD teams.",
    targetId: "tour-header-team",
    arrowPosition: "top",
    icon: <UserCheck className="w-4 h-4 text-white" />,
  },
  {
    id: 9,
    title: "OMNICHANNEL INBOX",
    description: "Centralize customer chats, WhatsApp, and voice inquiries in one inbox.",
    targetId: "tour-sidebar-inbox",
    arrowPosition: "left",
    icon: <Inbox className="w-4 h-4 text-white" />,
  },
  {
    id: 10,
    title: "LEADS DIRECTORY",
    description: "Comprehensive contact book with automated scoring and assignment.",
    targetId: "tour-sidebar-leads",
    arrowPosition: "left",
    icon: <UserPlus className="w-4 h-4 text-white" />,
  },
  {
    id: 11,
    title: "CALL LOGS ARCHIVE",
    description: "Access audio call recordings, disposition statuses, and agent telephony.",
    targetId: "tour-sidebar-call-logs",
    arrowPosition: "left",
    icon: <PhoneCall className="w-4 h-4 text-white" />,
  },
  {
    id: 12,
    title: "ACCOUNTS & ORGANISATIONS",
    description: "Manage high-value enterprise accounts and decision-maker directories.",
    targetId: "tour-sidebar-organisations",
    arrowPosition: "left",
    icon: <Building2 className="w-4 h-4 text-white" />,
  },
  {
    id: 13,
    title: "PIPELINE VISUALIZATION",
    description: "Interactive Kanban pipeline stages to forecast deal closes.",
    targetId: "tour-sidebar-pipeline",
    arrowPosition: "left",
    icon: <Columns3 className="w-4 h-4 text-white" />,
  },
  {
    id: 14,
    title: "DID NUMBER MANAGEMENT",
    description: "Direct Inward Dialing number allocation and vendor trunking.",
    targetId: "tour-sidebar-did",
    arrowPosition: "left",
    icon: <PhoneForwarded className="w-4 h-4 text-white" />,
  },
  {
    id: 15,
    title: "EMAIL TEMPLATES",
    description: "Craft and test branded HTML email templates with live previews.",
    targetId: "tour-sidebar-email-config",
    arrowPosition: "left",
    icon: <Mail className="w-4 h-4 text-white" />,
  },
  {
    id: 16,
    title: "SYSTEM SETTINGS",
    description: "Configure workflow automation, custom channels, and team permissions.",
    targetId: "tour-sidebar-settings",
    arrowPosition: "left",
    icon: <Settings className="w-4 h-4 text-white" />,
  },
];

interface MagloGuidedTourProps {
  isOpen: boolean;
  onClose: () => void;
  initialStep?: number;
}

export default function MagloGuidedTour({
  isOpen,
  onClose,
  initialStep = 1,
}: MagloGuidedTourProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(initialStep - 1);
  const totalSteps = MAGLO_16_TOUR_STEPS.length;

  useEffect(() => {
    setCurrentStepIndex(initialStep - 1);
  }, [initialStep]);

  if (!isOpen) return null;

  const currentStep = MAGLO_16_TOUR_STEPS[currentStepIndex];

  const handleNext = () => {
    if (currentStepIndex < totalSteps - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      onClose();
    }
  };

  const handleBack = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center pointer-events-auto">
      {/* Dark Translucent Backdrop matching Screenshot 7 & 8 */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
      />

      {/* Yellow Onboarding Card matching Screenshot 7 & 8 */}
      <div className="relative z-10 w-full max-w-sm sm:max-w-md bg-[#FEF9C3] dark:bg-[#FEF08A] border border-[#FDE047] rounded-[10px] p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
        {/* Top Row: Blue Badge + Title + Close Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {/* Blue Circular Icon Badge */}
            <div className="w-7 h-7 rounded-full bg-[#137BFF] flex items-center justify-center shrink-0 shadow-2xs">
              {currentStep.icon}
            </div>

            <h3 className="text-xs font-black tracking-wide text-gray-900 uppercase">
              {currentStep.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-gray-600 hover:text-gray-900 p-0.5 rounded transition-colors"
            title="Close Tour"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Description Body */}
        <p className="text-xs text-gray-700 leading-relaxed font-normal">
          {currentStep.description}
        </p>

        {/* Buttons Row: Back and Next */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            disabled={currentStepIndex === 0}
            onClick={handleBack}
            className="h-7 px-3 rounded bg-white text-gray-800 text-xs font-semibold hover:bg-gray-50 border border-gray-200 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 shadow-2xs transition-colors"
          >
            <ChevronLeft className="w-3 h-3" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="h-7 px-3.5 rounded bg-white text-gray-900 text-xs font-bold hover:bg-gray-50 border border-gray-200 inline-flex items-center gap-1 shadow-2xs transition-colors"
          >
            <span>{currentStepIndex === totalSteps - 1 ? "Finish" : "Next"}</span>
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>

        {/* Bottom Row: Step Dashes Progress + X of 16 + Skip */}
        <div className="pt-2 border-t border-[#FDE047]/60 space-y-2">
          {/* 16 Step Dashes */}
          <div className="flex items-center gap-1">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-all ${
                  i === currentStepIndex
                    ? "bg-[#137BFF]"
                    : i < currentStepIndex
                    ? "bg-[#3B82F6]/60"
                    : "bg-gray-300 dark:bg-gray-400"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-gray-700 font-medium">
            <span>
              {currentStep.id} of {totalSteps}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-800 hover:text-black hover:underline cursor-pointer font-semibold"
            >
              Skip the tour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
