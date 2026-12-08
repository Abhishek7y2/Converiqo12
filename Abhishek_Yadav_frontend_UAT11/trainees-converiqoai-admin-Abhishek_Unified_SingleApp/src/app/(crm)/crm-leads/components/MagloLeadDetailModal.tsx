"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { crmLeadService, type LeadActivityItem } from "@/services/crm/leadService";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Pencil,
  Copy,
  Phone,
  MessageSquare,
  Mail,
  CalendarPlus,
  Users,
  UserMinus,
  Globe,
  User,
  Share2,
  Trophy,
  History,
  Gauge,
  Filter,
  LayoutGrid,
  Check,
  RotateCcw,
  ExternalLink
} from "lucide-react";
import type { MagloLead } from "../data/leadsData";

interface MagloLeadDetailModalProps {
  lead: MagloLead | null;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onCall?: (lead: MagloLead) => void;
  onSchedule?: (lead: MagloLead) => void;
  onEmail?: (lead: MagloLead) => void;
  onWhatsapp?: (lead: MagloLead) => void;
}

export default function MagloLeadDetailModal({
  lead,
  onClose,
  onPrev,
  onNext,
  onCall,
  onSchedule,
  onEmail,
  onWhatsapp,
}: MagloLeadDetailModalProps) {
  const [remark, setRemark] = useState(lead?.remarks || "No Remarks");
  const [isEditingRemark, setIsEditingRemark] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activities, setActivities] = useState<LeadActivityItem[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);

  const loadActivities = useCallback(async () => {
    if (!lead?.id) return;
    setActivitiesLoading(true);
    setActivitiesError(null);
    try {
      const res = await crmLeadService.getLeadActivities(lead.id);
      setActivities(Array.isArray(res.activities) ? res.activities : []);
    } catch (err: any) {
      setActivitiesError(
        err?.response?.data?.message || err?.message || "Failed to load lead activities."
      );
      setActivities([]);
    } finally {
      setActivitiesLoading(false);
    }
  }, [lead?.id]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  // Accordion toggle states
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    personalDetails: true,
    lastLeadRemark: true,
    sourceDetails: false,
    gsa: false,
    cloudSupport: false,
    skinAssessment: false,
    vehiclesDetails: false,
    architectureDetails: false,
    standardizedTest: false,
    projectDetails: false,
    candidateDetails: false,
    management: false,
    source: false,
    testSection: false,
    questions: false,
    sakkket: false,
    followUps: false,
    leadHistory: false,
    leadActivityLog: false,
  });

  if (!lead) return null;

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/crm-leads/${lead.id}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-xs flex justify-center p-2 sm:p-4 md:p-6 select-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#0E1C33] w-full max-w-6xl rounded-[8px] shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col overflow-hidden max-h-[95vh]">
        {/* Top Control Bar matching screenshot */}
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs bg-[#FAFBFD] dark:bg-[#13243F]/50">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 font-semibold text-[#137BFF] hover:underline cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
              <button
                type="button"
                onClick={onPrev}
                className="flex items-center gap-0.5 hover:text-[#137BFF] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous Lead</span>
              </button>
              <span className="text-gray-300">|</span>
              <button
                type="button"
                onClick={onNext}
                className="flex items-center gap-0.5 hover:text-[#137BFF] transition-colors cursor-pointer"
              >
                <span>Next Lead</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Status Pill / Toggle */}
            <div className="w-8 h-4 rounded-full bg-[#137BFF] relative cursor-pointer">
              <div className="w-3 h-3 rounded-full bg-white absolute right-0.5 top-0.5 shadow-xs" />
            </div>

            <Link
              href={`/crm-leads/${lead.id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[#137BFF] text-white font-semibold hover:bg-blue-700 transition-colors"
            >
              <span>Open Full Profile</span>
              <ExternalLink className="w-3 h-3" />
            </Link>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Header Info Banner matching screenshot */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-[#071A3B] dark:text-white">
                  {lead.name}
                </h1>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-[#EBF3FE] dark:bg-blue-950/60 text-[#137BFF] text-xs font-semibold">
                  <span>{lead.statusLabel}</span>
                  <span className="text-gray-400">•</span>
                  <span className="font-normal text-gray-600 dark:text-gray-300">{lead.subStatus}</span>
                </div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Lead Request Id: {lead.leadRequestId || lead.id} • {lead.createdDate || "16/10/2026"}, {lead.createdTime || "10:25 PM"}
              </p>
            </div>

            {/* Top Right Action Strip */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Agent Pill with edit pencil */}
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs text-gray-700 dark:text-gray-200">
                <span>{lead.agent}</span>
                <Pencil className="w-3 h-3 text-[#137BFF]" />
              </div>

              {/* Primary Action Buttons */}
              <button
                type="button"
                className="px-3 py-1.5 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-medium text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <span>Create contact</span>
                <Users className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                className="px-3 py-1.5 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-medium text-xs flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
              >
                <span>Create</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {/* Action Icons matching screenshot row: 🔗 📞 💬 ✉ 📅+ 👥 👤- */}
              <div className="flex items-center gap-1 pl-1">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  title={copiedLink ? "Link Copied!" : "Copy Link"}
                  className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => onCall ? onCall(lead) : alert(`Calling ${lead.phone}...`)}
                  title="Call Lead with AI Agent"
                  className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
                >
                  <Phone className="w-4 h-4 text-[#137BFF]" />
                </button>
                <button
                  type="button"
                  onClick={() => onWhatsapp?.(lead)}
                  title="Send WhatsApp"
                  className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-[#08A69E] transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onEmail?.(lead)}
                  title="Send Email"
                  className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-amber-600 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onSchedule?.(lead)}
                  title="Schedule Follow-up"
                  className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-[#137BFF] transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => alert(`Refer lead ${lead.name}`)}
                  title="Refer Lead"
                  className="p-1.5 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors"
                >
                  <Users className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => alert(`Delete lead ${lead.name}?`)}
                  title="Delete Lead"
                  className="p-1.5 rounded-[4px] hover:bg-red-50 text-red-500 transition-colors"
                >
                  <UserMinus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 6 Metric KPI Cards matching screenshot exactly */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* 1. Lead Age */}
            <div className="p-3.5 rounded-[8px] border border-cyan-200 dark:border-cyan-900/60 bg-[#F0FDF4]/30 dark:bg-cyan-950/20 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">Lead Age</span>
              <div className="w-10 h-10 rounded-full bg-cyan-50 dark:bg-cyan-900/40 text-cyan-600 flex items-center justify-center mb-2">
                <Globe className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-white">{lead.leadAge || "5 Days"}</span>
            </div>

            {/* 2. Lead Stage */}
            <div className="p-3.5 rounded-[8px] border border-emerald-200 dark:border-emerald-900/60 bg-[#F0FDF4]/40 dark:bg-emerald-950/20 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">Lead Stage</span>
              <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 flex items-center justify-center mb-2">
                <User className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-white">{lead.leadStage || "High"}</span>
            </div>

            {/* 3. Source Name */}
            <div className="p-3.5 rounded-[8px] border border-lime-200 dark:border-lime-900/60 bg-[#F7FEE7]/40 dark:bg-lime-950/20 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">Source Name</span>
              <div className="w-10 h-10 rounded-full bg-lime-50 dark:bg-lime-900/40 text-lime-700 flex items-center justify-center mb-2">
                <Share2 className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-white">{lead.sourceName || "Justdial"}</span>
            </div>

            {/* 4. Reenquired */}
            <div className="p-3.5 rounded-[8px] border border-purple-200 dark:border-purple-900/60 bg-[#FAF5FF]/40 dark:bg-purple-950/20 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">Reenquired</span>
              <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/40 text-purple-600 flex items-center justify-center mb-2">
                <Trophy className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-white">{lead.reenquired ?? 1}</span>
            </div>

            {/* 5. Last Followup */}
            <div className="p-3.5 rounded-[8px] border border-rose-200 dark:border-rose-900/60 bg-[#FFF1F2]/40 dark:bg-rose-950/20 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">Last Followup</span>
              <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-900/40 text-rose-600 flex items-center justify-center mb-2">
                <History className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-white">{lead.lastFollowup || "No Follow-up"}</span>
            </div>

            {/* 6. Lead Score */}
            <div className="p-3.5 rounded-[8px] border border-blue-200 dark:border-blue-900/60 bg-[#EFF6FF]/40 dark:bg-blue-950/20 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">Lead Score</span>
              <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/40 text-[#137BFF] flex items-center justify-center mb-2">
                <Gauge className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-[#137BFF]">{lead.leadScore}</span>
            </div>
          </div>

          {/* Accordion: Personal Details matching screenshot */}
          <div className="border border-gray-200 dark:border-gray-800 rounded-[6px] overflow-hidden bg-white dark:bg-[#0E1C33]">
            <div
              onClick={() => toggleSection("personalDetails")}
              className="px-4 py-3 bg-[#FAFBFD] dark:bg-[#13243F]/40 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between cursor-pointer"
            >
              <span className="font-bold text-xs text-gray-900 dark:text-white">Personal Details</span>
              <div className="flex items-center gap-2">
                <Pencil className="w-3.5 h-3.5 text-[#137BFF]" />
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${openSections.personalDetails ? "rotate-180" : ""}`} />
              </div>
            </div>

            {openSections.personalDetails && (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="text-gray-400 text-[11px] block">Name</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.name}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">Email</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.email || "—"}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">Lead Age</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.leadAge || "5 Days"}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">Phone Number</label>
                  <p className="font-semibold text-[#137BFF] mt-0.5">{lead.phone}</p>
                </div>

                <div>
                  <label className="text-gray-400 text-[11px] block">Whatsapp Number</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.whatsappNumber || lead.phone}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">Additional Phone Number</label>
                  <p className="font-semibold text-gray-500 mt-0.5">{lead.additionalPhone || "—"}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">Additional Email</label>
                  <p className="font-semibold text-gray-500 mt-0.5">{lead.additionalEmail || "—"}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">Country</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.country || "India"}</p>
                </div>

                <div>
                  <label className="text-gray-400 text-[11px] block">State</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.state || "Haryana"}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">City</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.city || "Gurgaon"}</p>
                </div>
                <div>
                  <label className="text-gray-400 text-[11px] block">Lead Stage</label>
                  <p className="font-semibold text-gray-800 dark:text-gray-200 mt-0.5">{lead.leadStage || "High"}</p>
                </div>
              </div>
            )}
          </div>

          {/* Accordion: Last Lead Remark */}
          <div className="border border-gray-200 dark:border-gray-800 rounded-[6px] overflow-hidden bg-white dark:bg-[#0E1C33]">
            <div className="px-4 py-3 bg-[#FAFBFD] dark:bg-[#13243F]/40 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <span className="font-bold text-xs text-gray-900 dark:text-white">Last Lead Remark</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingRemark(!isEditingRemark)}
                  className="p-1 rounded text-gray-500 hover:text-[#137BFF]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="p-4 text-xs">
              {isEditingRemark ? (
                <div className="space-y-2">
                  <textarea
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    rows={3}
                    className="w-full p-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingRemark(false)}
                      className="px-3 py-1 rounded bg-[#137BFF] text-white font-semibold text-xs"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-gray-600 dark:text-gray-300 italic">{remark}</p>
              )}
            </div>
          </div>

          {/* Sub Collapsible Accordions matching screenshot */}
          {[
            { id: "sourceDetails", label: "Source Details" },
            { id: "gsa", label: "gsa" },
            { id: "cloudSupport", label: "Cloud Support provider" },
            { id: "skinAssessment", label: "Personalized Skin Assessment" },
            { id: "vehiclesDetails", label: "Vehicles Details" },
            { id: "architectureDetails", label: "Architecture Details" },
            { id: "standardizedTest", label: "Standardized Test" },
            { id: "projectDetails", label: "Project Details" },
            { id: "candidateDetails", label: "Candidate Details" },
            { id: "management", label: "Management" },
            { id: "source", label: "Source" },
            { id: "testSection", label: "Test Section" },
            { id: "questions", label: "Questions" },
            { id: "sakkket", label: "sakkket" },
          ].map((sec) => (
            <div key={sec.id} className="border border-blue-50 dark:border-gray-800 rounded-[4px] overflow-hidden bg-[#F8FAFD] dark:bg-[#13243F]/30">
              <button
                type="button"
                onClick={() => toggleSection(sec.id)}
                className="w-full px-4 py-2.5 text-left text-xs font-semibold text-[#137BFF] flex items-center justify-between hover:bg-blue-50/60"
              >
                <span>{sec.label}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#137BFF] transition-transform ${openSections[sec.id] ? "rotate-180" : ""}`} />
              </button>
              {openSections[sec.id] && (
                <div className="p-4 bg-white dark:bg-[#0E1C33] border-t border-gray-100 dark:border-gray-800 text-xs text-gray-500">
                  No additional records configured for this section.
                </div>
              )}
            </div>
          ))}

          {/* 3 Blue Banner Accordions at the Bottom matching screenshot */}
          {/* 1. Follow Ups */}
          <div className="rounded-[4px] overflow-hidden bg-[#137BFF] text-white">
            <button
              type="button"
              onClick={() => toggleSection("followUps")}
              className="w-full px-4 py-3 flex items-center justify-between font-bold text-xs cursor-pointer"
            >
              <span>Follow Ups</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openSections.followUps ? "rotate-180" : ""}`} />
            </button>
            {openSections.followUps && (
              <div className="p-4 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs">
                <p>No active follow-ups scheduled for this lead.</p>
              </div>
            )}
          </div>

          {/* 2. Lead History */}
          <div className="rounded-[4px] overflow-hidden bg-[#137BFF] text-white">
            <div className="px-4 py-3 flex items-center justify-between font-bold text-xs">
              <span>Lead History</span>
              <div className="flex items-center gap-3">
                <button type="button" className="flex items-center gap-1 text-[11px] font-medium hover:underline">
                  <span>Filter</span>
                  <Filter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSection("leadHistory")}
                  aria-label="Toggle Lead History"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform ${openSections.leadHistory ? "rotate-180" : ""}`} />
                </button>
              </div>
            </div>
            {openSections.leadHistory && (
              <div className="p-4 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs space-y-2">
                <div className="border-l-2 border-[#137BFF] pl-3 py-1">
                  <span className="font-semibold text-gray-900 dark:text-white">Lead Created</span>
                  <p className="text-[11px] text-gray-500">{lead.createdDate} at {lead.createdTime} via {lead.sourceName}</p>
                </div>
              </div>
            )}
          </div>

          {/* 3. Lead Activity Log */}
          <div className="rounded-[4px] overflow-hidden bg-[#137BFF] text-white">
            <div className="px-4 py-3 flex items-center justify-between font-bold text-xs">
              <span>Lead Activity Log</span>
              <div className="flex items-center gap-3">
                <button type="button" className="flex items-center gap-1 text-[11px] font-medium hover:underline">
                  <span>Filter</span>
                  <Filter className="w-3.5 h-3.5" />
                </button>
                <LayoutGrid className="w-3.5 h-3.5" />
                <button
                  type="button"
                  onClick={() => toggleSection("leadActivityLog")}
                  aria-label="Toggle Lead Activity Log"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform ${openSections.leadActivityLog ? "rotate-180" : ""}`} />
                </button>
              </div>
            </div>
            {openSections.leadActivityLog && (
              <div className="p-4 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs space-y-2">
                {activitiesLoading ? (
                  <p className="text-gray-500">Loading activity history...</p>
                ) : activitiesError ? (
                  <div className="flex items-center justify-between text-red-600">
                    <span>{activitiesError}</span>
                    <button
                      type="button"
                      onClick={loadActivities}
                      className="px-2 py-1 rounded bg-[#137BFF] text-white text-[11px] font-semibold"
                    >
                      Retry
                    </button>
                  </div>
                ) : activities.length === 0 ? (
                  <p className="text-gray-500">No activity records logged for this lead yet.</p>
                ) : (
                  activities.map((act) => (
                    <div key={act.id} className="border-l-2 border-[#137BFF] pl-3 py-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900 dark:text-white">{act.eventType}</span>
                        <span className="text-[11px] text-gray-400">
                          {new Date(act.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">{act.description}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Bottom Copyright matching screenshot */}
          <div className="text-center pt-2 pb-1 text-[11px] text-gray-400">
            © 2026 <span className="font-semibold text-[#137BFF]">ORBIT</span>. Powered by ORBIT Enterprise Technologies. All Rights Reserved
          </div>
        </div>
      </div>
    </div>
  );
}
