"use client";

import React, { useEffect, useState } from "react";
import {
  Phone,
  Clock,
  Volume2,
  HelpCircle,
  Sparkles,
  X,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
} from "lucide-react";
import { useTour } from "@/context/TourContext";

export default function GuidedTourModal() {
  const {
    isTourActive,
    currentStepIndex,
    currentStep,
    nextStep,
    prevStep,
    skipTour,
    finishTour,
    totalSteps,
  } = useTour();

  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  // Position calculation based on targeted DOM element
  useEffect(() => {
    if (!isTourActive) {
      setTargetRect(null);
      return;
    }

    const updatePosition = () => {
      const el = document.getElementById(currentStep.targetId);
      if (el) {
        setTargetRect(el.getBoundingClientRect());
      } else {
        setTargetRect(null);
      }
    };

    updatePosition();
    const timer = setTimeout(updatePosition, 300);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isTourActive, currentStep]);

  if (!isTourActive) return null;

  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === totalSteps - 1;

  // Render Step Icon
  const renderIcon = () => {
    switch (currentStep.iconType) {
      case "phone":
        return <Phone className="w-5 h-5 fill-white text-white" />;
      case "duration":
        return <Clock className="w-5 h-5 text-white" />;
      case "recording":
        return <Volume2 className="w-5 h-5 text-white" />;
      case "support":
        return <HeartHandshake className="w-5 h-5 text-white" />;
      default:
        return <Sparkles className="w-5 h-5 text-white" />;
    }
  };

  // Determine popup style coordinates
  let popupStyle: React.CSSProperties = {
    position: "fixed",
    zIndex: 9999,
  };

  let arrowClass = "";

  if (targetRect) {
    if (currentStep.position === "right") {
      popupStyle = {
        ...popupStyle,
        top: Math.max(20, Math.min(window.innerHeight - 300, targetRect.top - 20)),
        left: targetRect.right + 18,
      };
      arrowClass = "left-[-8px] top-8 border-r-[#FEF3C7] border-r-8 border-y-transparent border-y-8 border-l-0";
    } else if (currentStep.position === "left") {
      popupStyle = {
        ...popupStyle,
        top: Math.max(20, Math.min(window.innerHeight - 300, targetRect.top - 30)),
        right: window.innerWidth - targetRect.left + 18,
      };
      arrowClass = "right-[-8px] top-10 border-l-[#FEF3C7] border-l-8 border-y-transparent border-y-8 border-r-0";
    } else if (currentStep.position === "bottom") {
      popupStyle = {
        ...popupStyle,
        top: targetRect.bottom + 18,
        left: Math.max(20, targetRect.left - 50),
      };
      arrowClass = "top-[-8px] left-10 border-b-[#FEF3C7] border-b-8 border-x-transparent border-x-8 border-t-0";
    } else {
      popupStyle = {
        ...popupStyle,
        bottom: window.innerHeight - targetRect.top + 18,
        left: Math.max(20, targetRect.left - 50),
      };
      arrowClass = "bottom-[-8px] left-10 border-t-[#FEF3C7] border-t-8 border-x-transparent border-x-8 border-b-0";
    }
  } else {
    // Center popup if target is off-screen or loading
    popupStyle = {
      ...popupStyle,
      top: "40%",
      left: "50%",
      transform: "translate(-50%, -50%)",
    };
  }

  return (
    <>
      {/* Dimmed backdrop overlay */}
      <div
        className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] transition-opacity pointer-events-none"
        aria-hidden="true"
      />

      {/* Target Element Spotlight Halo */}
      {targetRect && (
        <div
          className="fixed z-50 pointer-events-none rounded-[4px] border-2 border-[#137BFF] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] transition-all duration-300"
          style={{
            top: targetRect.top - 4,
            left: targetRect.left - 4,
            width: targetRect.width + 8,
            height: targetRect.height + 8,
          }}
        />
      )}

      {/* Yellow/Gold Tour Tooltip Card matching Screenshots 2, 3, 4, 5 */}
      <div
        style={popupStyle}
        className="w-[340px] sm:w-[380px] bg-[#FEF3C7] text-gray-900 rounded-[8px] p-5 shadow-2xl border border-[#FDE68A] animate-in fade-in zoom-in-95 duration-200 select-none z-50"
      >
        {/* Directional pointer arrow */}
        {targetRect && (
          <div
            className={`absolute w-0 h-0 pointer-events-none ${arrowClass}`}
          />
        )}

        {/* Card Header */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="w-10 h-10 rounded-full bg-[#137BFF] flex items-center justify-center shadow-xs shrink-0">
            {renderIcon()}
          </div>
          <button
            type="button"
            onClick={skipTour}
            aria-label="Close Tour"
            className="w-6 h-6 rounded-full border border-gray-400/40 text-gray-600 hover:text-black flex items-center justify-center hover:bg-black/5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Title */}
        <h3 className="text-base font-bold text-gray-900 mb-1">
          {currentStep.title}
        </h3>

        {/* Description text */}
        <p className="text-xs text-gray-700 leading-relaxed mb-4">
          {currentStep.description}
        </p>

        {/* Navigation Buttons: ◀ Back and Next ▶ */}
        <div className="flex items-center gap-2 mb-4">
          <button
            type="button"
            onClick={prevStep}
            disabled={isFirstStep}
            className="h-8 px-4 rounded-[4px] bg-white border border-gray-300 text-gray-800 text-xs font-semibold shadow-xs hover:bg-gray-50 disabled:opacity-40 flex items-center gap-1 transition-all"
          >
            <ChevronLeft className="w-3 h-3" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={isLastStep ? finishTour : nextStep}
            className="h-8 px-4 rounded-[4px] bg-white border border-gray-300 text-gray-800 text-xs font-semibold shadow-xs hover:bg-gray-50 flex items-center gap-1 transition-all"
          >
            <span>{isLastStep ? "Finish" : "Next"}</span>
            {!isLastStep && <ChevronRight className="w-3 h-3" />}
          </button>
        </div>

        {/* 16-Segment Dashed Step Progress Bar matching Screenshots */}
        <div className="flex items-center gap-1 mb-3">
          {Array.from({ length: totalSteps }, (_, i) => {
            const isCompletedOrActive = i <= currentStepIndex;
            return (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  isCompletedOrActive ? "bg-[#137BFF]" : "bg-gray-300"
                }`}
              />
            );
          })}
        </div>

        {/* Step indicator and Skip link */}
        <div className="flex items-center justify-between text-[11px] text-gray-600">
          <span className="font-semibold text-gray-700">
            {currentStepIndex + 1} of {totalSteps}
          </span>
          <button
            type="button"
            onClick={skipTour}
            className="text-gray-800 font-semibold hover:underline"
          >
            Skip the tour
          </button>
        </div>
      </div>
    </>
  );
}
