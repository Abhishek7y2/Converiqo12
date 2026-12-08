"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

export interface TourStep {
  id: number;
  title: string;
  description: string;
  targetId: string;
  route?: string;
  position: "left" | "right" | "top" | "bottom";
  iconType: "phone" | "duration" | "recording" | "support" | "general";
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 1,
    title: "DASHBOARD YOUR COMMAND CENTER",
    description: "Central hub for real-time analytics and system monitoring. Track your key performance metrics and operational status.",
    targetId: "tour-sidebar-dashboard",
    route: "/leads-dashboard",
    position: "right",
    iconType: "general",
  },
  {
    id: 2,
    title: "QUICK FILTERS",
    description: "Filter data by day, week, month or custom range to drill down into performance.",
    targetId: "tour-quick-filters",
    route: "/leads-dashboard",
    position: "bottom",
    iconType: "general",
  },
  {
    id: 3,
    title: "Omnichannel Inbox",
    description: "Manage WhatsApp, Website Chat, and Voice live conversations in a unified view.",
    targetId: "tour-sidebar-inbox",
    route: "/inbox",
    position: "right",
    iconType: "general",
  },
  {
    id: 4,
    title: "Follow-up Reminders",
    description: "Schedule timely follow-up calls, reminders, and calendar appointments.",
    targetId: "tour-sidebar-followup",
    route: "/followup",
    position: "right",
    iconType: "general",
  },
  {
    id: 5,
    title: "Pipeline Deals",
    description: "Kanban pipeline visualization with drag-and-drop stage tracking.",
    targetId: "tour-sidebar-pipeline",
    route: "/pipeline-management",
    position: "right",
    iconType: "general",
  },
  {
    id: 6,
    title: "Task Management",
    description: "Organize pending tasks, team assignments, and execution deadlines.",
    targetId: "tour-sidebar-tasks",
    route: "/task-management",
    position: "right",
    iconType: "general",
  },
  {
    id: 7,
    title: "Field GPS & Operations",
    description: "Monitor real-time agent locations, route logs, and client check-ins.",
    targetId: "tour-sidebar-field",
    route: "/field-visits",
    position: "right",
    iconType: "general",
  },
  {
    id: 8,
    title: "Organisation Accounts",
    description: "Manage B2B client accounts, enterprise relationships, and branch networks.",
    targetId: "tour-sidebar-org",
    route: "/organizations",
    position: "right",
    iconType: "general",
  },
  {
    id: 9,
    title: "Contacts Directory",
    description: "Unified contact book of decision-makers, phone numbers, and emails.",
    targetId: "tour-sidebar-contacts",
    route: "/contacts",
    position: "right",
    iconType: "general",
  },
  {
    id: 10,
    title: "Commerce & Billing",
    description: "Generate tax invoices, commercial quotations, and track payment receipts.",
    targetId: "tour-sidebar-billing",
    route: "/credit-billing",
    position: "right",
    iconType: "general",
  },
  {
    id: 11,
    title: "Automation Workflows",
    description: "Build visual node automation flows for automated lead nurturing and alerts.",
    targetId: "tour-sidebar-automation",
    route: "/automation",
    position: "right",
    iconType: "general",
  },
  {
    id: 12,
    title: "Activity Hub",
    description: "Consolidated audit log of every call, email, meeting, and status transition.",
    targetId: "tour-sidebar-activity",
    route: "/activity",
    position: "right",
    iconType: "general",
  },
  {
    id: 13,
    title: "Call Logs Overview",
    description: "View details of your every incoming and outgoing call which is recorded and logged here.",
    targetId: "tour-sidebar-call-logs",
    route: "/call-logs",
    position: "right",
    iconType: "phone",
  },
  {
    id: 14,
    title: "Metrics (Duration Insights)",
    description: "Compare call duration and talk time to analyze effectiveness.",
    targetId: "tour-call-duration-metric",
    route: "/call-logs",
    position: "left",
    iconType: "duration",
  },
  {
    id: 15,
    title: "Call Recording",
    description: "Play call recordings to review and improve communication.",
    targetId: "tour-call-recording-player",
    route: "/call-logs",
    position: "left",
    iconType: "recording",
  },
  {
    id: 16,
    title: "Help & Support",
    description: "Watch tutorials, explore FAQs, and find best practices here.",
    targetId: "tour-sidebar-help",
    route: "/help",
    position: "right",
    iconType: "support",
  },
];

interface TourContextType {
  isTourActive: boolean;
  currentStepIndex: number;
  currentStep: TourStep;
  startTour: (startingStepIndex?: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  finishTour: () => void;
  totalSteps: number;
}

const TourContext = createContext<TourContextType | undefined>(undefined);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  const currentStep = TOUR_STEPS[currentStepIndex] || TOUR_STEPS[0];
  const totalSteps = TOUR_STEPS.length;

  const navigateToStep = useCallback((stepIndex: number) => {
    const step = TOUR_STEPS[stepIndex];
    if (step && step.route && typeof window !== "undefined" && window.location.pathname !== step.route) {
      // Use router push if available or soft navigation
      if (window.location.pathname !== step.route) {
        window.history.pushState({}, "", step.route);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
    }
  }, []);

  const startTour = useCallback(
    (startingStepIndex: number = 0) => {
      setCurrentStepIndex(startingStepIndex);
      setIsTourActive(true);
      navigateToStep(startingStepIndex);
    },
    [navigateToStep]
  );

  const nextStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      if (prev < totalSteps - 1) {
        const next = prev + 1;
        navigateToStep(next);
        return next;
      } else {
        setIsTourActive(false);
        return prev;
      }
    });
  }, [totalSteps, navigateToStep]);

  const prevStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      if (prev > 0) {
        const next = prev - 1;
        navigateToStep(next);
        return next;
      }
      return prev;
    });
  }, [navigateToStep]);

  const skipTour = useCallback(() => {
    setIsTourActive(false);
  }, []);

  const finishTour = useCallback(() => {
    setIsTourActive(false);
  }, []);

  return (
    <TourContext.Provider
      value={{
        isTourActive,
        currentStepIndex,
        currentStep,
        startTour,
        nextStep,
        prevStep,
        skipTour,
        finishTour,
        totalSteps,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error("useTour must be used within a TourProvider");
  }
  return context;
}
