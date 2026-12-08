"use client";

import React, { useState } from "react";
import { Check, X, ChevronRight, ChevronLeft, ShieldCheck, CheckCircle2 } from "lucide-react";

interface MetaOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const steps = [
  {
    step: 1,
    title: "Login to Facebook",
    desc: "Log in using your Meta Business account credentials with appropriate admin privileges.",
    screenTitle: "Facebook Login for Business",
  },
  {
    step: 2,
    title: "Connect Meta Account",
    desc: "Grant ORBIT Enterprise application permissions to manage WhatsApp Business accounts and phone numbers.",
    screenTitle: "Connect Account to ORBIT",
  },
  {
    step: 3,
    title: "Business Portfolio & WABA",
    desc: "Select an existing Meta Business Portfolio or create a new WhatsApp Business Account (WABA).",
    screenTitle: "Select Business Portfolio & WABA",
  },
  {
    step: 4,
    title: "Business Profile Info",
    desc: "Confirm registered legal company name, official business email, website domain, and headquarters address.",
    screenTitle: "Fill Business Information",
  },
  {
    step: 5,
    title: "WhatsApp Phone Number",
    desc: "Enter the dedicated enterprise phone number to bind directly to Meta Cloud API.",
    screenTitle: "Add New WhatsApp Business Number",
  },
  {
    step: 6,
    title: "OTP Verification",
    desc: "Meta sends a 6-digit one-time verification code via SMS or voice call to verify number ownership.",
    screenTitle: "Verify Phone Number OTP",
  },
  {
    step: 7,
    title: "Review Meta Consent",
    desc: "Review Meta WhatsApp Business Terms of Service and authorize ORBIT as your Tech Solution Provider.",
    screenTitle: "Review Meta Policies & Consent",
  },
  {
    step: 8,
    title: "Account Connected",
    desc: "WhatsApp Business Account is verified and active. Your daily messaging limit is now live.",
    screenTitle: "WABA Successfully Connected",
  },
];

export const MetaOnboardingModal: React.FC<MetaOnboardingModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [creditLine, setCreditLine] = useState("ORBIT Enterprise Tier 1 (100K/day)");

  if (!isOpen) return null;

  const activeStepData = steps[currentStep - 1];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] shadow-2xl max-w-5xl w-full border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-gray-200 dark:border-gray-700/60">
          <div>
            <h2 className="text-base font-semibold text-[#071A3B] dark:text-white tracking-tight">
              Meta WhatsApp Business Cloud API Onboarding
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-300 mt-0.5">
              Complete these steps to register your official enterprise WhatsApp phone number.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-xs font-semibold text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            Close
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 grid grid-cols-12 overflow-hidden min-h-[480px]">
          {/* Left Vertical Stepper */}
          <div className="col-span-3 border-r border-gray-200 dark:border-gray-700/60 p-4 overflow-y-auto space-y-3.5">
            {steps.map((st) => {
              const isPast = st.step < currentStep;
              const isCurrent = st.step === currentStep;

              return (
                <div
                  key={st.step}
                  onClick={() => setCurrentStep(st.step)}
                  className={`flex items-start gap-2.5 cursor-pointer group transition-all ${
                    isCurrent ? "opacity-100" : isPast ? "opacity-90" : "opacity-50 hover:opacity-80"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[11px] font-semibold transition-all ${
                      isPast
                        ? "bg-[#008069] text-white"
                        : isCurrent
                        ? "border-2 border-[#008069] text-[#008069] bg-[#E7F7EF] dark:bg-[#008069]/20"
                        : "border border-gray-300 text-gray-400"
                    }`}
                  >
                    {isPast ? <Check className="w-3 h-3 stroke-[3]" /> : st.step}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-gray-400">
                      STEP {st.step}
                    </span>
                    <span
                      className={`text-xs leading-snug ${
                        isCurrent
                          ? "text-[#008069] font-bold"
                          : "text-gray-700 dark:text-gray-300 font-medium"
                      }`}
                    >
                      {st.title}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center: Live Meta Embedded Window Mockup */}
          <div className="col-span-6 bg-slate-50 dark:bg-[#08111F] p-5 flex flex-col items-center justify-center border-r border-gray-200 dark:border-gray-700/60 overflow-y-auto">
            <div className="w-full max-w-md bg-white dark:bg-[#071A3B] rounded-[4px] shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col">
              {/* Fake Chrome / Meta Window Bar */}
              <div className="bg-[#1877F2] text-white px-3 py-2 flex items-center justify-between text-xs font-medium">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">f</span>
                  <span>Facebook Login for Business</span>
                </div>
                <div className="flex items-center gap-1 text-[10px] opacity-80">
                  <div className="w-2 h-2 rounded-full bg-white/40" />
                  <div className="w-2 h-2 rounded-full bg-white/40" />
                  <div className="w-2 h-2 rounded-full bg-white/40" />
                </div>
              </div>

              {/* Fake Address bar */}
              <div className="bg-gray-100 dark:bg-gray-800 px-3 py-1 text-[10px] text-gray-500 border-b border-gray-200 dark:border-gray-700 truncate font-mono">
                facebook.com/v23.0/dialog/oauth?app_id=729081573047408...
              </div>

              {/* Inside Mock Content according to current step */}
              <div className="p-5 flex flex-col items-center text-center">
                {currentStep === 1 && (
                  <div className="w-full space-y-3 text-left">
                    <div className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                      Log in to use your Facebook account with <span className="text-blue-600 font-bold">ORBIT Enterprise</span>.
                    </div>
                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[10px] text-gray-500 block mb-0.5">Email address or phone number:</label>
                        <input
                          type="text"
                          defaultValue="admin@converiqo.ai"
                          className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-600 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-500 block mb-0.5">Password:</label>
                        <input
                          type="password"
                          defaultValue="••••••••••••"
                          className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-600 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                        />
                      </div>
                      <button
                        onClick={() => setCurrentStep(2)}
                        className="w-full h-8 bg-[#1877F2] text-white rounded-[4px] text-xs font-semibold hover:bg-blue-700 transition-colors"
                      >
                        Log In
                      </button>
                    </div>
                  </div>
                )}

                {currentStep === 2 && (
                  <div className="w-full space-y-3">
                    <div className="w-10 h-10 mx-auto rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-600 flex items-center justify-center font-bold text-lg">
                      f
                    </div>
                    <h4 className="font-semibold text-xs text-gray-800 dark:text-gray-100">
                      Connect to ORBIT Enterprise
                    </h4>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      ORBIT Enterprise would like to access your Business Manager and WhatsApp Accounts.
                    </p>
                    <button
                      onClick={() => setCurrentStep(3)}
                      className="bg-[#1877F2] text-white h-8 px-5 rounded-[4px] text-xs font-semibold hover:bg-blue-700 transition-colors"
                    >
                      Continue
                    </button>
                  </div>
                )}

                {currentStep === 3 && (
                  <div className="w-full space-y-3 text-left">
                    <div className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                      Select the business assets to share with ORBIT
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] text-gray-500">Business portfolio</label>
                      <select className="w-full h-8 text-xs px-2 rounded-[4px] border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white">
                        <option>ORBIT Global Technologies</option>
                        <option>Acme Enterprise Corp</option>
                      </select>
                      <label className="text-[11px] text-gray-500 mt-2 block">WhatsApp Business account</label>
                      <select className="w-full h-8 text-xs px-2 rounded-[4px] border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white">
                        <option>ORBIT Official Support (+91 73033 93703)</option>
                        <option>Create a new WhatsApp Business account</option>
                      </select>
                    </div>
                  </div>
                )}

                {currentStep >= 4 && currentStep <= 7 && (
                  <div className="w-full space-y-3">
                    <ShieldCheck className="w-10 h-10 mx-auto text-[#008069]" />
                    <h4 className="font-semibold text-xs text-gray-800 dark:text-gray-100">
                      {activeStepData.title}
                    </h4>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      {activeStepData.desc}
                    </p>
                    <div className="p-2.5 bg-[#E7F7EF] dark:bg-[#008069]/20 rounded-[4px] text-xs text-[#008069] dark:text-emerald-300 border border-[#A7F3D0] dark:border-[#008069]/40">
                      Registered Number: <span className="font-bold">+91 73033 93703</span>
                    </div>
                  </div>
                )}

                {currentStep === 8 && (
                  <div className="w-full space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-full bg-[#E7F7EF] text-[#008069] flex items-center justify-center">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h4 className="font-semibold text-sm text-gray-900 dark:text-white">
                      Your account is connected to ORBIT
                    </h4>
                    <p className="text-xs text-gray-500">
                      Assets successfully verified. Daily messaging tier: 100,000 Messages/day.
                    </p>
                    <div className="text-left space-y-1.5 pt-2">
                      <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                        Select Credit Line
                      </label>
                      <select
                        value={creditLine}
                        onChange={(e) => setCreditLine(e.target.value)}
                        className="w-full h-8 px-2 border border-gray-300 rounded-[4px] text-xs bg-white dark:bg-gray-800 text-gray-800 dark:text-white"
                      >
                        <option>ORBIT Enterprise Tier 1 (100K/day)</option>
                        <option>ORBIT Pre-Funded Wallet (₹12,809.89)</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Step Explanation & Navigation */}
          <div className="col-span-3 p-5 flex flex-col justify-between">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#071A3B] dark:text-white">
                {activeStepData.title}
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {activeStepData.desc}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-6">
              {currentStep > 1 && (
                <button
                  onClick={() => setCurrentStep(currentStep - 1)}
                  className="flex-1 h-8 px-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-[4px] text-xs font-semibold flex items-center justify-center gap-1 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Back
                </button>
              )}
              {currentStep < 8 ? (
                <button
                  onClick={() => setCurrentStep(currentStep + 1)}
                  className="flex-1 h-8 px-3 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold flex items-center justify-center gap-1 transition-colors shadow-2xs"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => {
                    onSuccess?.();
                    onClose();
                  }}
                  className="flex-1 h-8 px-3 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold flex items-center justify-center gap-1 transition-colors shadow-2xs"
                >
                  Finish
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
