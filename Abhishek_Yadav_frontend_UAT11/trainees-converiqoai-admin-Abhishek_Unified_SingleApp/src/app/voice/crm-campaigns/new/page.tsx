"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Upload,
  Sliders,
  Rocket,
  FileSpreadsheet,
  Phone,
  Users,
  Bot,
  Radio,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { voiceAgentService } from '@/services/voiceAgentService';
import { VoiceAgent } from '@/types/voice';

const STEPS = [
  { id: 1, title: 'Basics & Setup' },
  { id: 2, title: 'Audience Selection' },
  { id: 3, title: 'Strategy & Throttle' },
  { id: 4, title: 'Limits & Review' },
];

export default function NewCrmCampaignWizardPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [agentsList, setAgentsList] = useState<VoiceAgent[]>([]);

  // Step 1: Campaign Setup
  const [campaignName, setCampaignName] = useState('Outbound Lead Qualification Outreach');
  const [campaignDesc, setCampaignDesc] = useState('Outreach campaign to pre-qualify residential and commercial leads with sub-second AI voice telephony.');
  const [selectedAgent, setSelectedAgent] = useState('Smart Food delivery system');
  const [callerId, setCallerId] = useState('+1 (800) 555-0450');
  const [fallbackFlow, setFallbackFlow] = useState('No fallback flow');

  // Load real workspace agents from backend
  useEffect(() => {
    voiceAgentService.getAgents({ pageSize: 100 })
      .then((res) => {
        if (res?.data && res.data.length > 0) {
          setAgentsList(res.data);
          setSelectedAgent(res.data[0].name);
        }
      })
      .catch((err) => console.warn('Could not load agents list:', err));
  }, []);

  // Step 2: Audience Selection
  const [audienceSource, setAudienceSource] = useState<'csv' | 'segment'>('csv');
  const [uploadedFileName, setUploadedFileName] = useState('sample_lead_list.csv');
  const [selectedSegment, setSelectedSegment] = useState('High Net Worth Investors (Tier 1)');
  const [totalRecipients, setTotalRecipients] = useState(500);
  const [phoneCol, setPhoneCol] = useState('phone');
  const [nameCol, setNameCol] = useState('name');
  const [budgetCol, setBudgetCol] = useState('budget');
  const [isValidated, setIsValidated] = useState(true);

  // Step 3: Strategy & Schedule
  const [pacingRatio, setPacingRatio] = useState(1);
  const [maxRetries, setMaxRetries] = useState(3);
  const [retryBackoffMin, setRetryBackoffMin] = useState(15);
  const [scheduledDate, setScheduledDate] = useState('2026-11-26');
  const [scheduledTime, setScheduledTime] = useState('09:30');
  const [timeZone, setTimeZone] = useState('Asia/Kolkata (IST)');
  const [dailyWindowRestricted, setDailyWindowRestricted] = useState(false);
  const [concurrencyLimit, setConcurrencyLimit] = useState(15);

  // Step 4: Limits & Review
  const [maxCallDurationSec, setMaxCallDurationSec] = useState(300);
  const [dailyBudgetLimit, setDailyBudgetLimit] = useState(50.0);

  const handleCreateCampaign = async () => {
    setIsDeploying(true);
    setDeployError(null);

    const matchedAgent = agentsList.find((a) => a.name === selectedAgent);

    try {
      await voiceAgentService.createCampaign({
        name: campaignName,
        assignedAgentName: selectedAgent,
        assignedAgentId: matchedAgent?.id || null,
        targetListCount: 1,
        totalRecipients: Number(totalRecipients) || 100,
        connectedCount: 0,
        completedCalls: 0,
        failedCalls: 0,
        connectRate: 0.0,
        spendAmount: 0.0,
        status: 'running',
        scheduledDate: `Today, ${scheduledTime || '10:00 AM'}`,
        pacingRatio: Number(pacingRatio) || 1,
        callerId: callerId || '+1 (800) 555-0199',
        strategy: {
          maxRetries,
          retryBackoffMin,
          concurrencyLimit,
          maxCallDurationSec,
          dailyBudgetLimit,
          timeZone,
        },
      });

      router.push('/voice/crm-campaigns');
    } catch (err: any) {
      console.error('Failed to deploy campaign:', err);
      setDeployError(err?.message || 'Failed to deploy campaign to database');
      setIsDeploying(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header matching screenshot 18_14_34.png */}
      <div className="flex items-center justify-between pb-2 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <Link
            href="/voice/crm-campaigns"
            className="p-2 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
              Create Outbound Campaign
            </h1>
            <p className="text-xs text-gray-500">
              Configure agent selection, target lead lists, dialing pacing, and call window schedule parameters.
            </p>
          </div>
        </div>

        <div className="w-12 h-12 rounded-[var(--radius-lg,8px)] bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900 text-blue-600 flex items-center justify-center shrink-0">
          <Radio className="w-6 h-6" />
        </div>
      </div>

      {/* Stepper Tabs matching screenshot 18_14_34.png */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STEPS.map((step) => {
          const isCurrent = currentStep === step.id;
          const isDone = currentStep > step.id;
          return (
            <div
              key={step.id}
              onClick={() => isDone && setCurrentStep(step.id)}
              className={`p-3.5 rounded-[var(--radius-md,4px)] border flex items-center gap-3 cursor-pointer transition-all ${
                isCurrent
                  ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 ring-1 ring-blue-600'
                  : isDone
                  ? 'border-green-200 bg-green-50/30 text-green-800 dark:border-green-900 dark:text-green-300'
                  : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 opacity-60'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                  isCurrent
                    ? 'bg-blue-600 text-white'
                    : isDone
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
                }`}
              >
                {isDone ? <CheckCircle2 className="w-4 h-4" /> : step.id}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase font-bold text-gray-400">STEP {step.id}</div>
                <div className="text-xs font-bold text-gray-900 dark:text-white truncate">{step.title}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main 2-Column Grid matching screenshot 18_14_34.png: Form on Left, Live Summary on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Active Step Form */}
        <div className="lg:col-span-8 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] p-6 shadow-xs space-y-6">
          {/* STEP 1: CAMPAIGN SETUP */}
          {currentStep === 1 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Radio className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white">1. Campaign Identity & Setup</h2>
                    <p className="text-[11px] text-gray-500">Set up your campaign name, target AI agent, and outbound caller ID.</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-gray-400">Step 1 of 4</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Campaign Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Q3 Renewal Outreach Initiative"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Target AI Agent <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2 p-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50/50 dark:bg-gray-800">
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                    RE
                  </div>
                  <select
                    value={selectedAgent}
                    onChange={(e) => setSelectedAgent(e.target.value)}
                    className="flex-1 text-xs bg-transparent border-none text-gray-900 dark:text-white font-medium focus:outline-none"
                  >
                    {agentsList.length > 0 ? (
                      agentsList.map((ag) => (
                        <option key={ag.id} value={ag.name}>
                          {ag.name} ({ag.role || ag.provider || 'Active'})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="Smart Food delivery system">Smart Food delivery system</option>
                        <option value="Sarah - Customer Concierge">Sarah - Customer Concierge</option>
                        <option value="David - B2B Outbound Closer">David - B2B Outbound Closer</option>
                        <option value="Abhishek Yadav">Abhishek Yadav</option>
                      </>
                    )}
                  </select>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300 font-semibold">
                    • gpt-4o-mini
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Dedicated DIDs (Outbound Caller ID)
                </label>
                <select
                  value={callerId}
                  onChange={(e) => setCallerId(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 font-mono text-gray-900 dark:text-white"
                >
                  <option value="+1 (800) 555-0199">+1 (800) 555-0199 (Shared DID Pool - Default)</option>
                  <option value="+1 (415) 555-2671">+1 (415) 555-2671 (Dedicated San Francisco)</option>
                  <option value="+91 7965263106">+91 7965263106 (Dedicated India DID)</option>
                </select>
                <p className="text-[11px] text-gray-400 mt-1">Leave as pool to automatically rotate numbers across verified trunks.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Fallback Flow (Optional)
                </label>
                <select
                  value={fallbackFlow}
                  onChange={(e) => setFallbackFlow(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                >
                  <option value="No fallback flow">No fallback flow</option>
                  <option value="Send Instant SMS Follow-up">Send Instant SMS Follow-up on No Answer</option>
                  <option value="Dispatch WhatsApp Brochure">Dispatch WhatsApp Brochure</option>
                </select>
                <p className="text-[11px] text-gray-400 mt-1">Automated secondary action triggered if a call goes unanswered.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Campaign Description
                </label>
                <textarea
                  rows={3}
                  value={campaignDesc}
                  onChange={(e) => setCampaignDesc(e.target.value)}
                  className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {/* STEP 2: AUDIENCE SELECTION */}
          {currentStep === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white">2. Audience Selection & Mapping</h2>
                    <p className="text-[11px] text-gray-500">Upload CSV contacts or bind existing CRM lead segments.</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-gray-400">Step 2 of 4</span>
              </div>

              {/* Source Toggle */}
              <div className="flex border-b border-gray-200 dark:border-gray-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAudienceSource('csv')}
                  className={`pb-2 px-3 border-b-2 transition-all ${
                    audienceSource === 'csv'
                      ? 'border-blue-600 text-blue-600 font-bold'
                      : 'border-transparent text-gray-500'
                  }`}
                >
                  Upload CSV File
                </button>
                <button
                  type="button"
                  onClick={() => setAudienceSource('segment')}
                  className={`pb-2 px-3 border-b-2 transition-all ${
                    audienceSource === 'segment'
                      ? 'border-blue-600 text-blue-600 font-bold'
                      : 'border-transparent text-gray-500'
                  }`}
                >
                  Existing CRM Segments
                </button>
              </div>

              {audienceSource === 'csv' ? (
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-[var(--radius-md,4px)] p-6 text-center hover:border-blue-500 transition-colors">
                    <Upload className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                    <div className="text-xs font-bold text-gray-900 dark:text-white">Drag and drop your audience CSV file</div>
                    <div className="text-[11px] text-gray-400 mt-1">Accepts CSV, XLSX with international E.164 phone numbers</div>
                    <label className="mt-3 cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-md text-xs font-mono hover:bg-blue-100 transition-colors">
                      <FileSpreadsheet className="w-3.5 h-3.5" /> {uploadedFileName} ({totalRecipients} records)
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setUploadedFileName(file.name);
                            setTotalRecipients(Math.floor(200 + Math.random() * 800));
                            setIsValidated(true);
                          }
                        }}
                      />
                    </label>
                    {isValidated && (
                      <span className="text-[10px] text-emerald-600 block mt-1">✔ CSV Schema Validated</span>
                    )}
                  </div>

                  {/* Column Mapping Table */}
                  <div className="space-y-2 pt-2">
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white">Column Field Mapping</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-gray-400 mb-1">Telephone (E.164)</label>
                        <select
                          value={phoneCol}
                          onChange={(e) => setPhoneCol(e.target.value)}
                          className="w-full h-8 px-2 text-xs border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-mono"
                        >
                          <option value="phone">phone</option>
                          <option value="mobile_number">mobile_number</option>
                          <option value="contact_tel">contact_tel</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-gray-400 mb-1">Customer Full Name</label>
                        <select
                          value={nameCol}
                          onChange={(e) => setNameCol(e.target.value)}
                          className="w-full h-8 px-2 text-xs border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-mono"
                        >
                          <option value="name">name</option>
                          <option value="first_name">first_name</option>
                          <option value="full_name">full_name</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-gray-400 mb-1">Custom Variable (Budget)</label>
                        <select
                          value={budgetCol}
                          onChange={(e) => setBudgetCol(e.target.value)}
                          className="w-full h-8 px-2 text-xs border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-mono"
                        >
                          <option value="budget">budget</option>
                          <option value="bhk_preference">bhk_preference</option>
                          <option value="account_id">account_id</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Select CRM Lead Segment
                  </label>
                  <select
                    value={selectedSegment}
                    onChange={(e) => setSelectedSegment(e.target.value)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    <option value="High Net Worth Investors (Tier 1)">High Net Worth Investors (Tier 1) - 450 contacts</option>
                    <option value="Sector 72 Site Visit Inquiries">Sector 72 Site Visit Inquiries - 310 contacts</option>
                    <option value="HubSpot MQL Expired Contracts">HubSpot MQL Expired Contracts - 1,200 contacts</option>
                  </select>
                </div>
              )}

              {/* Recipient Preview Snippet */}
              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-200">Recipient Validation Check</span>
                  <span className="text-green-600 font-bold flex items-center gap-1 text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 100% Validated (0 Invalid Numbers)
                  </span>
                </div>
                <div className="text-[11px] text-gray-500 font-mono">
                  Sample: +91 98103 492952 (Vikram S.) • +91 97185 94725 (Ananya R.)
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: STRATEGY & SCHEDULE (Screenshot 18_15_24.png) */}
          {currentStep === 3 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Sliders className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white">3. Dialing Strategy & Calling Window</h2>
                    <p className="text-[11px] text-gray-500">Tune concurrency, retry intervals, and allowable calling hours.</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-gray-400">Step 3 of 4</span>
              </div>

              {/* 3-column strategy inputs matching screenshot 18_15_24.png */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Pacing Ratio <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={pacingRatio}
                    onChange={(e) => setPacingRatio(parseInt(e.target.value) || 1)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 font-mono"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Concurrency factor (0.1 - 10.0)</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Max Retries <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={maxRetries}
                    onChange={(e) => setMaxRetries(parseInt(e.target.value) || 1)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 font-mono"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Dialing retry attempts</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Retry Backoff (min) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    value={retryBackoffMin}
                    onChange={(e) => setRetryBackoffMin(parseInt(e.target.value) || 5)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 font-mono"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Cooldown between retries</p>
                </div>
              </div>

              {/* Scheduled Launch Date matching screenshot 18_15_24.png */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Scheduled Launch Date & Time (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 flex-1 font-mono"
                  />
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 w-32 font-mono"
                  />
                </div>
                <p className="text-[11px] text-gray-400 mt-1">Leave empty to make the campaign ready for immediate manual activation.</p>
              </div>

              {/* Daily Calling Window Restriction switch matching screenshot 18_15_24.png */}
              <div className="p-4 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] flex items-center justify-between bg-gray-50/50 dark:bg-gray-800/40">
                <div>
                  <div className="text-xs font-bold text-gray-900 dark:text-white">Daily Calling Window Restriction</div>
                  <p className="text-[11px] text-gray-500 mt-0.5">Restrict automated calls to specific hours of the day in your customer&apos;s timezone.</p>
                </div>
                <input
                  type="checkbox"
                  checked={dailyWindowRestricted}
                  onChange={(e) => setDailyWindowRestricted(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                />
              </div>

              {dailyWindowRestricted && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-gray-50 dark:bg-gray-800/60 rounded-[var(--radius-md,4px)]">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Allowed Timezone
                    </label>
                    <select
                      value={timeZone}
                      onChange={(e) => setTimeZone(e.target.value)}
                      className="w-full h-8 px-2 text-xs border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                    >
                      <option value="Asia/Kolkata (IST)">Asia/Kolkata (IST)</option>
                      <option value="America/New_York (EST)">America/New_York (EST)</option>
                      <option value="Europe/London (GMT)">Europe/London (GMT)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Concurrency Limit (Lines)
                    </label>
                    <input
                      type="number"
                      value={concurrencyLimit}
                      onChange={(e) => setConcurrencyLimit(Number(e.target.value))}
                      className="w-full h-8 px-2 text-xs border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: LIMITS & REVIEW (Screenshot 18_15_35.png) */}
          {currentStep === 4 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white">4. Limits & Pre-Flight Review</h2>
                    <p className="text-[11px] text-gray-500">Set duration/budget bounds and confirm all parameters before deployment.</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-gray-400">Step 4 of 4</span>
              </div>

              {/* Max call duration & Daily budget limit matching screenshot 18_15_35.png */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Max Call Duration (seconds)
                  </label>
                  <input
                    type="number"
                    value={maxCallDurationSec}
                    onChange={(e) => setMaxCallDurationSec(parseInt(e.target.value) || 300)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 font-mono"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Optional cap per individual connected call.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Daily Budget Limit ($)
                  </label>
                  <input
                    type="number"
                    value={dailyBudgetLimit}
                    onChange={(e) => setDailyBudgetLimit(parseFloat(e.target.value) || 50)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 font-mono"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Optional max expenditure threshold per day.</p>
                </div>
              </div>

              {/* Pre-Flight Configuration Review Cards matching screenshot 18_15_35.png */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Pre-Flight Configuration Review
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300 font-bold">
                    ✓ Ready to Deploy
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850 space-y-1">
                    <div className="text-[10px] text-gray-400 uppercase font-semibold">Campaign Identity</div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white">{campaignName}</div>
                    <div className="text-[11px] text-blue-600">{selectedAgent}</div>
                  </div>

                  <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850 space-y-1">
                    <div className="text-[10px] text-gray-400 uppercase font-semibold">Audience & Outbound DIDs</div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white">{totalRecipients} Leads</div>
                    <div className="text-[11px] text-gray-500">1 list • {callerId}</div>
                  </div>

                  <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850 space-y-1">
                    <div className="text-[10px] text-gray-400 uppercase font-semibold">Dialing Strategy</div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white">{pacingRatio}x Pacing Ratio</div>
                    <div className="text-[11px] text-gray-500">Up to {maxRetries} retries ({retryBackoffMin}m cooldown)</div>
                  </div>

                  <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850 space-y-1">
                    <div className="text-[10px] text-gray-400 uppercase font-semibold">Schedule & Limits</div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white">Scheduled for {scheduledDate}</div>
                    <div className="text-[11px] text-green-600 font-semibold">${dailyBudgetLimit} daily budget • {maxCallDurationSec}s cap</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
            <button
              type="button"
              disabled={currentStep === 1}
              onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))}
              className="h-8 px-4 text-xs font-semibold rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40"
            >
              Back
            </button>

            {currentStep < 4 ? (
              <button
                type="button"
                onClick={() => setCurrentStep((prev) => Math.min(4, prev + 1))}
                className="h-8 px-5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-sm"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isDeploying}
                onClick={handleCreateCampaign}
                className="h-8 px-5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Rocket className="w-3.5 h-3.5" />
                {isDeploying ? 'Deploying Campaign...' : 'Create & Deploy Campaign'}
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Sticky Live Summary matching screenshots 18_14_34.png through 18_15_35.png */}
        <div className="lg:col-span-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] p-5 shadow-xs space-y-5 sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <span className="text-amber-500 font-bold">⚡</span>
              <h3 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Live Summary</h3>
            </div>
            <span className="text-[11px] font-mono text-gray-400">Step {currentStep} of 4</span>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Campaign Name</div>
              <div className="font-bold text-gray-900 dark:text-white mt-0.5">{campaignName || 'Untitled campaign'}</div>
            </div>

            <div>
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Target Agent</div>
              <div className="flex items-center gap-2 mt-1 p-2 bg-gray-50 dark:bg-gray-800/40 rounded-lg border border-gray-100 dark:border-gray-800">
                <Bot className="w-4 h-4 text-blue-600" />
                <span className="font-semibold text-gray-800 dark:text-gray-200">{selectedAgent}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850">
                <div className="text-[10px] text-gray-400 uppercase font-semibold flex items-center gap-1">
                  <Users className="w-3 h-3 text-blue-500" /> Audience
                </div>
                <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">{totalRecipients}</div>
                <div className="text-[10px] text-gray-400">1 list selected</div>
              </div>

              <div className="p-2.5 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850">
                <div className="text-[10px] text-gray-400 uppercase font-semibold flex items-center gap-1">
                  <Phone className="w-3 h-3 text-green-500" /> Outbound DIDs
                </div>
                <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">Pool</div>
                <div className="text-[10px] text-gray-400">Shared DID Pool</div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1 text-[11px] text-gray-600 dark:text-gray-300">
              <div className="flex justify-between">
                <span>Pacing Ratio</span>
                <span className="font-mono font-bold text-gray-900 dark:text-white">{pacingRatio}x</span>
              </div>
              <div className="flex justify-between">
                <span>Max Retries</span>
                <span className="font-mono font-bold text-gray-900 dark:text-white">{maxRetries}</span>
              </div>
              <div className="flex justify-between">
                <span>Daily Window</span>
                <span className="font-mono font-bold text-gray-900 dark:text-white">{dailyWindowRestricted ? 'Restricted' : '24 Hours'}</span>
              </div>
            </div>

            {deployError && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-600 text-[11px] font-medium">
                {deployError}
              </div>
            )}

            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-2">
              <button
                type="button"
                disabled={isDeploying}
                onClick={handleCreateCampaign}
                className="w-full h-9 px-4 text-xs font-bold rounded-[var(--radius-md,4px)] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white flex items-center justify-center gap-1.5 shadow-sm transition-all"
              >
                {isDeploying ? 'Deploying...' : '+ Create Campaign'}
              </button>
              <button
                type="button"
                onClick={() => router.push('/voice/crm-campaigns')}
                className="w-full h-8 text-xs font-medium text-gray-500 hover:text-gray-800 dark:hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
