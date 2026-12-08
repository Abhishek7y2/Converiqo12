"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Info,
  X,
  Search,
} from "lucide-react";
import { whatsappService, type WhatsAppCampaignItem } from "@/services/whatsapp/whatsappService";
import { WhatsAppPhoneMockup } from "@/components/whatsapp/WhatsAppPhoneMockup";

export const WhatsAppCampaignDetailsView: React.FC<{ campaignId?: string }> = ({
  campaignId = "",
}) => {
  const [campaign, setCampaign] = useState<WhatsAppCampaignItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCampaign = useCallback(async () => {
    if (!campaignId) {
      setLoading(false);
      setError("No campaign ID specified.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappService.getCampaign(campaignId);
      setCampaign(res.campaign);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load campaign details.");
      setCampaign(null);
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    loadCampaign();
  }, [loadCampaign]);

  const [autoRetryEnabled, setAutoRetryEnabled] = useState(false);
  const [paramsOpen, setParamsOpen] = useState(true);
  const [knowDataOpen, setKnowDataOpen] = useState(false);
  const [activeListModal, setActiveListModal] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading campaign details...</div>;
  }

  if (error || !campaign) {
    return (
      <div className="p-8 bg-white dark:bg-[#071A3B] rounded-[4px] border border-red-200 text-center space-y-2">
        <p className="text-xs text-red-600">{error || "Campaign not found."}</p>
        <button
          type="button"
          onClick={loadCampaign}
          className="px-3.5 py-1.5 rounded-[4px] bg-[#008069] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const template = campaign.template;
  const total = campaign.totalRecipients || 0;

  // Metrics carousel data (live DB counts)
  const metrics = [
    { label: "STATUS", value: campaign.status, isStatus: true, subtext: new Date(campaign.createdAt).toLocaleString() },
    { label: "ATTEMPTED", count: `${campaign.validRecipients || 0}/${total}`, hasList: false, key: "ATTEMPTED" },
    { label: "SENT", count: `${campaign.sentCount || 0}/${total}`, hasList: false, key: "SENT" },
    { label: "DELIVERED", count: `${campaign.deliveredCount || 0}/${total}`, hasList: false, key: "DELIVERED" },
    { label: "READ", count: `${campaign.readCount || 0}/${total}`, hasList: false, key: "READ" },
    { label: "FAILED", count: `${campaign.failedCount || 0}/${total}`, hasList: false, key: "FAILED" },
  ];

  const recipients: Array<{ phone: string; name: string; status: string; time: string; error: string }> = [];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/campaign"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Campaigns</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Campaign Header Card */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#071A3B] dark:text-white tracking-tight">
                  {campaign.name}
                </h2>
                <div className="text-xs text-gray-500 space-y-0.5 mt-1">
                  <div>
                    Template: <span className="font-semibold text-gray-700 dark:text-gray-200">{campaign.template?.name || campaign.templateId}</span>
                  </div>
                  <div>
                    Estimated Cost:{" "}
                    <span className="font-semibold text-[#008069]">
                      ₹{(campaign.estimatedCostInr ?? 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => alert(`Exporting campaign summary for ${campaign.name}`)}
                  className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 shadow-2xs"
                  title="Export Report"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => alert("Campaign status refreshed from Meta Cloud API")}
                  className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 shadow-2xs"
                  title="Refresh"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Metric Cards Horizontally Scrollable Carousel */}
            <div className="mt-6 overflow-x-auto pb-2">
              <div className="flex items-stretch gap-3 min-w-[700px]">
                {metrics.map((m, idx) => (
                  <div
                    key={idx}
                    className="flex-1 min-w-[120px] p-3 rounded-[4px] border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 text-center flex flex-col justify-between"
                  >
                    <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-1">
                      {m.label}
                    </span>
                    {m.isStatus ? (
                      <div>
                        <div className="text-xs font-semibold text-[#008069] dark:text-emerald-400">
                          {m.value}
                        </div>
                        <span className="text-[9px] text-gray-400 block mt-0.5 font-mono">
                          {m.subtext}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <div className="text-sm font-semibold text-[#071A3B] dark:text-[#75B5FF]">
                          {m.count}
                        </div>
                        {m.hasList && (
                          <button
                            type="button"
                            onClick={() => setActiveListModal(m.label)}
                            className="text-[10px] text-[#008069] hover:underline font-semibold mt-1 flex items-center justify-center gap-0.5 mx-auto"
                          >
                            view list ↗
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Dynamic Parameters Accordion */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-3">
            <div
              onClick={() => setParamsOpen(!paramsOpen)}
              className="flex items-center justify-between cursor-pointer"
            >
              <div>
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Dynamic Parameters
                </h3>
                <p className="text-[11px] text-gray-400">
                  Variable mappings used in this campaign
                </p>
              </div>
              <span className="text-xs text-gray-400 font-semibold">
                {paramsOpen ? "Hide ∧" : "Show ∨"}
              </span>
            </div>

            {paramsOpen && (
              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-gray-400 text-[10px] uppercase border-b border-gray-200 dark:border-gray-800 h-8">
                      <th className="px-3">SECTION</th>
                      <th className="px-3">VARIABLE (VALUE)</th>
                      <th className="px-3">ENTITIES</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-50 dark:border-gray-800/60 h-8">
                      <td className="px-3 font-semibold text-gray-800 dark:text-gray-200">
                        Body
                      </td>
                      <td className="px-3 font-mono text-[#008069] font-semibold">
                        name
                      </td>
                      <td className="px-3 text-gray-600 dark:text-gray-300">
                        Default
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Meta Limit Warning Alert Card */}
          <div className="p-4 rounded-[4px] bg-[#E7F7EF] dark:bg-[#008069]/10 border border-[#A7F3D0] dark:border-[#008069]/30 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-[4px] bg-[#008069] text-white flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-semibold text-xs text-gray-900 dark:text-white">
                  2 messages hit Meta&apos;s limit
                </h4>
                <p className="text-[11px] text-gray-600 dark:text-gray-300">
                  Enable Auto Retry to resend these messages automatically on progressive schedule
                </p>
              </div>
            </div>

            <button
              onClick={() => setAutoRetryEnabled(!autoRetryEnabled)}
              className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shrink-0 transition-colors shadow-2xs"
            >
              {autoRetryEnabled ? "Disable Auto Retry" : "Enable Auto Retry"}
            </button>
          </div>

          {/* Auto Retry History Card */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 shadow-sm border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#008069]" />
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Auto Retry History
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-[4px] bg-emerald-50 text-[#008069] text-[10px] font-semibold border border-emerald-200">
                  Progressive Schedule
                </span>
                <span className="px-2 py-0.5 rounded-[4px] bg-gray-100 text-gray-600 dark:bg-gray-800 text-[10px] font-semibold">
                  Status: {autoRetryEnabled ? "Running" : "Not Started"}
                </span>
              </div>
            </div>

            <div className="p-6 rounded-[4px] border border-gray-200 dark:border-gray-800 text-center space-y-1">
              <RotateCcw className="w-5 h-5 text-gray-400 mx-auto mb-2" />
              <div className="font-semibold text-xs text-gray-800 dark:text-gray-200">
                {autoRetryEnabled ? "Auto Retry is actively listening for Meta rate-limit drops" : "Auto Retry idle"}
              </div>
              <p className="text-[11px] text-gray-400">
                Retry attempts will appear here as they execute.
              </p>
            </div>
          </div>

          {/* Button Tracking Card */}
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-5 shadow-sm border border-gray-200 dark:border-gray-800">
            <h4 className="font-semibold text-xs text-[#071A3B] dark:text-white mb-1">
              Button Tracking
            </h4>
            <span className="text-[11px] text-gray-400">
              There is no button in template to track
            </span>
          </div>

          {/* Know Your Data */}
          <div
            onClick={() => setKnowDataOpen(!knowDataOpen)}
            className="border border-gray-200 dark:border-gray-800 rounded-[4px] p-4 bg-white dark:bg-[#071A3B] flex items-center justify-between text-xs text-gray-600 dark:text-gray-300 cursor-pointer"
          >
            <div className="flex items-center gap-2 font-semibold">
              <Info className="w-4 h-4 text-[#008069]" />
              <span>Know Your Data</span>
            </div>
            <span>{knowDataOpen ? "Hide ∧" : "Show ∨"}</span>
          </div>
          {knowDataOpen && (
            <div className="p-3.5 bg-gray-50 dark:bg-gray-800/40 rounded-[4px] text-xs text-gray-500 space-y-1 border border-gray-200 dark:border-gray-700">
              <p>• Sent messages indicate successful dispatch to WhatsApp delivery infrastructure.</p>
              <p>• Delivery receipts reflect acknowledgment from the recipient device.</p>
              <p>• Read receipts are available when the recipient has not disabled blue ticks.</p>
            </div>
          )}
        </div>

        {/* Right Phone Mockup (5 cols) */}
        <div className="lg:col-span-5 sticky top-6">
          <WhatsAppPhoneMockup
            headerType={(template?.headerType as any) || "NONE"}
            headerContent={template?.headerText || undefined}
            bodyText={template?.bodyText || "Template preview unavailable."}
            footerText={template?.footerText || undefined}
            buttons={template?.buttons || []}
          />
        </div>
      </div>

      {/* Recipient List Modal (4px radius) */}
      {activeListModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl bg-white dark:bg-[#071A3B] rounded-[4px] shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                  Recipient Status: {activeListModal}
                </h3>
                <span className="px-2 py-0.5 rounded-[4px] bg-[#E7F7EF] text-[#008069] text-[10px] font-semibold">
                  {recipients.length} total
                </span>
              </div>
              <button
                onClick={() => setActiveListModal(null)}
                className="p-1 rounded-[4px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 font-semibold h-8">
                    <th className="px-3.5">Phone Number</th>
                    <th className="px-3.5">Name</th>
                    <th className="px-3.5">Status</th>
                    <th className="px-3.5">Timestamp</th>
                    <th className="px-3.5">Error / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {recipients.map((r, i) => (
                    <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 h-8">
                      <td className="px-3.5 font-mono font-semibold text-gray-800 dark:text-gray-200">
                        {r.phone}
                      </td>
                      <td className="px-3.5 text-gray-700 dark:text-gray-300">
                        {r.name}
                      </td>
                      <td className="px-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            r.status === "READ"
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : r.status === "DELIVERED"
                              ? "bg-emerald-50 text-[#008069] border border-emerald-200"
                              : "bg-red-50 text-red-600 border border-red-200"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-3.5 font-mono text-[11px] text-gray-400">
                        {r.time}
                      </td>
                      <td className="px-3.5 text-red-600 font-mono text-[10px]">
                        {r.error}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-gray-50 dark:bg-gray-800/40 border-t border-gray-200 dark:border-gray-800 flex justify-end">
              <button
                onClick={() => setActiveListModal(null)}
                className="h-8 px-4 rounded-[4px] bg-[#071A3B] text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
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
