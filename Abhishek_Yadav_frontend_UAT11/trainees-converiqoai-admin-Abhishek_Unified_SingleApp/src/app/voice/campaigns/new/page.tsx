"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Upload,
  Rocket,
  FileSpreadsheet,
  ShieldCheck
} from 'lucide-react';

const STEPS = [
  { id: 1, title: 'Campaign Setup' },
  { id: 2, title: 'Audience Mapping' },
  { id: 3, title: 'Schedule & Throttle' },
  { id: 4, title: 'Review & Launch' },
];

export default function NewCampaignWizardPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isDeploying, setIsDeploying] = useState(false);

  // Form State
  const [campaignName, setCampaignName] = useState('Holiday VIP Renewal Outreach');
  const [selectedAgent, setSelectedAgent] = useState('Sarah - Inbound Concierge (ElevenLabs)');
  const [callerId, setCallerId] = useState('+1 (800) 555-0199');
  const [objective, setObjective] = useState('Engage enterprise subscribers to renew annual contracts before year-end.');

  // Audience
  const [fileName] = useState('enterprise_contacts_q4.csv');
  const [contactCount] = useState(1450);
  const [phoneColumn, setPhoneColumn] = useState('phone_number');
  const [nameColumn, setNameColumn] = useState('full_name');
  const [accountColumn, setAccountColumn] = useState('account_id');

  // Schedule & Throttle
  const [startDate, setStartDate] = useState('2026-11-05');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [concurrency, setConcurrency] = useState(25);
  const [maxRetries, setMaxRetries] = useState(2);
  const [respectTimezones, setRespectTimezones] = useState(true);

  const handleLaunch = () => {
    setIsDeploying(true);
    setTimeout(() => {
      setIsDeploying(false);
      router.push('/voice/campaigns');
    }, 1200);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <Link
            href="/voice/campaigns"
            className="p-2 border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Create Outbound Campaign</h1>
            <p className="text-xs text-gray-500">Step {currentStep} of {STEPS.length} — {STEPS[currentStep - 1].title}</p>
          </div>
        </div>

        <button
          onClick={() => router.push('/voice/campaigns')}
          className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
        >
          Cancel
        </button>
      </div>

      {/* Stepper Indicator */}
      <div className="flex items-center justify-between bg-white dark:bg-gray-900 p-3 rounded-lg border border-gray-200 dark:border-gray-800">
        {STEPS.map((step, idx) => {
          const isDone = currentStep > step.id;
          const isCurrent = currentStep === step.id;
          return (
            <React.Fragment key={step.id}>
              <div
                onClick={() => isDone && setCurrentStep(step.id)}
                className={`flex items-center gap-2 cursor-pointer ${
                  isCurrent ? 'text-blue-600 font-bold' : isDone ? 'text-gray-800 dark:text-gray-200 font-medium' : 'text-gray-400'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                    isCurrent
                      ? 'bg-blue-600 text-white'
                      : isDone
                      ? 'bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : step.id}
                </div>
                <span className="text-xs hidden sm:inline">{step.title}</span>
              </div>
              {idx < STEPS.length - 1 && <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-700" />}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6 shadow-sm">
        {/* Step 1: Campaign Setup */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Campaign Identity & Telephony</h2>
            
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Campaign Name</label>
              <input
                type="text"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Assigned AI Voice Agent</label>
                <select
                  value={selectedAgent}
                  onChange={(e) => setSelectedAgent(e.target.value)}
                  className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                >
                  <option value="Sarah - Inbound Concierge (ElevenLabs)">Sarah - Inbound Concierge (ElevenLabs)</option>
                  <option value="David - Outbound Outreach Specialist (Retell)">David - Outbound Outreach Specialist (Retell)</option>
                  <option value="Elena - VIP Concierge (Cartesia)">Elena - VIP Concierge (Cartesia)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Outbound Caller ID (DID)</label>
                <select
                  value={callerId}
                  onChange={(e) => setCallerId(e.target.value)}
                  className="w-full h-8 px-3 text-xs font-mono border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                >
                  <option value="+1 (800) 555-0199">+1 (800) 555-0199 (Toll Free Primary)</option>
                  <option value="+1 (415) 555-2671">+1 (415) 555-2671 (San Francisco Local)</option>
                  <option value="+1 (212) 555-8940">+1 (212) 555-8940 (New York Local)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Campaign Objective & Instructions</label>
              <textarea
                rows={3}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full p-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              />
            </div>
          </div>
        )}

        {/* Step 2: Audience Mapping */}
        {currentStep === 2 && (
          <div className="space-y-5">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Audience CSV & Variable Mapping</h2>

            <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-6 text-center hover:border-blue-500 transition-colors">
              <Upload className="w-8 h-8 text-blue-600 mx-auto mb-2" />
              <div className="text-xs font-semibold text-gray-900 dark:text-white">
                Drag and drop your recipient CSV file here
              </div>
              <div className="text-[11px] text-gray-500 mt-1">Accepts CSV, XLSX up to 50,000 contacts</div>
              <button
                type="button"
                className="mt-3 px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                Browse Files
              </button>
            </div>

            <div className="p-3 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                <div>
                  <div className="text-xs font-bold text-gray-900 dark:text-white">{fileName}</div>
                  <div className="text-[11px] text-gray-500">{contactCount.toLocaleString()} valid telephone contacts parsed</div>
                </div>
              </div>
              <span className="px-2 py-0.5 text-[10px] font-semibold bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 rounded">
                Validated
              </span>
            </div>

            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold text-gray-800 dark:text-gray-200">Column Variable Binding</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-gray-500 mb-1">Phone Number Column (E.164)</label>
                  <select
                    value={phoneColumn}
                    onChange={(e) => setPhoneColumn(e.target.value)}
                    className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-mono"
                  >
                    <option value="phone_number">phone_number</option>
                    <option value="mobile">mobile</option>
                    <option value="contact_tel">contact_tel</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-1">Full Name Column</label>
                  <select
                    value={nameColumn}
                    onChange={(e) => setNameColumn(e.target.value)}
                    className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-mono"
                  >
                    <option value="full_name">full_name</option>
                    <option value="first_name">first_name</option>
                    <option value="lead_name">lead_name</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-gray-500 mb-1">Custom Variable (Account ID)</label>
                  <select
                    value={accountColumn}
                    onChange={(e) => setAccountColumn(e.target.value)}
                    className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-mono"
                  >
                    <option value="account_id">account_id</option>
                    <option value="renewal_tier">renewal_tier</option>
                    <option value="contract_val">contract_val</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Schedule & Throttle */}
        {currentStep === 3 && (
          <div className="space-y-5">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Schedule & Concurrency Throttling</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Calling Window Start</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Calling Window End</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                />
              </div>
            </div>

            <div className="space-y-4 pt-3 border-t border-gray-200 dark:border-gray-800">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-gray-700 dark:text-gray-300">Max Concurrent Outbound Lines</span>
                  <span className="font-mono font-bold text-blue-600">{concurrency} Simultaneous Lines</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="50"
                  step="5"
                  value={concurrency}
                  onChange={(e) => setConcurrency(parseInt(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <p className="text-[11px] text-gray-500 mt-1">Throttles dial rate to prevent carrier spam flags and maintain natural response times.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Max Retry Attempts for Busy / No Answer</label>
                <div className="flex gap-2">
                  {[1, 2, 3].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setMaxRetries(r)}
                      className={`h-8 px-4 text-xs rounded border font-medium ${
                        maxRetries === r
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                      }`}
                    >
                      {r} {r === 1 ? 'Retry' : 'Retries'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="tz"
                  checked={respectTimezones}
                  onChange={(e) => setRespectTimezones(e.target.checked)}
                  className="rounded text-blue-600"
                />
                <label htmlFor="tz" className="text-xs text-gray-700 dark:text-gray-300">
                  Respect Recipient Timezones (TCPA / DNC Compliant dialing between 09:00 - 18:00 local time)
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Review & Launch */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Campaign Launch Verification</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 space-y-2 text-xs">
                <div className="font-bold text-gray-900 dark:text-white text-sm mb-1">{campaignName}</div>
                <div className="text-gray-600 dark:text-gray-300">Agent: <span className="font-semibold text-gray-900 dark:text-white">{selectedAgent}</span></div>
                <div className="text-gray-600 dark:text-gray-300">Caller ID: <span className="font-mono font-semibold text-gray-900 dark:text-white">{callerId}</span></div>
                <div className="text-gray-600 dark:text-gray-300">Audience: <span className="font-bold text-blue-600">{contactCount.toLocaleString()} Contacts</span></div>
              </div>

              <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 space-y-2 text-xs">
                <div className="font-bold text-gray-900 dark:text-white text-sm mb-1">Execution & Budget Estimates</div>
                <div className="text-gray-600 dark:text-gray-300">Scheduled: <span className="font-semibold">{startDate} at {startTime}</span></div>
                <div className="text-gray-600 dark:text-gray-300">Concurrency: <span className="font-semibold">{concurrency} Simultaneous Lines</span></div>
                <div className="text-gray-600 dark:text-gray-300">Projected Duration: <span className="font-semibold">~3.5 Hours</span></div>
                <div className="text-gray-600 dark:text-gray-300">Estimated Telephony Cost: <span className="font-mono font-bold text-green-600">$58.00</span></div>
              </div>
            </div>

            <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-green-600 shrink-0" />
              <div className="text-xs text-green-800 dark:text-green-300">
                TCPA and carrier compliance checks passed. DNC scrub completed with 0 blacklisted numbers.
              </div>
            </div>
          </div>
        )}

        {/* Wizard Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-800">
          <button
            type="button"
            disabled={currentStep === 1}
            onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))}
            className="h-8 px-4 text-xs font-medium border border-gray-300 dark:border-gray-700 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:pointer-events-none"
          >
            Back
          </button>

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((prev) => Math.min(4, prev + 1))}
              className="h-8 px-4 text-xs font-semibold rounded-md bg-[var(--ui-accent,#0B5FD3)] hover:opacity-90 text-white flex items-center gap-1.5 shadow-sm"
            >
              Continue <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isDeploying}
              onClick={handleLaunch}
              className="h-8 px-5 text-xs font-semibold rounded-md bg-green-600 hover:bg-green-700 text-white flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Rocket className="w-3.5 h-3.5" />
              {isDeploying ? 'Launching Campaign...' : 'Launch Outbound Campaign'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
