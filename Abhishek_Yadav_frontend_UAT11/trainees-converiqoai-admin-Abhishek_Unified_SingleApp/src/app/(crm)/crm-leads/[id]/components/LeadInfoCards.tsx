"use client";

import React from "react";
import {
  User,
  Building,
  Mail,
  Phone,
  Globe,
  MapPin,
  Tag,
  DollarSign,
  Calendar,
  ShieldCheck,
  Compass,
  ExternalLink,
  Laptop,
} from "lucide-react";

export interface LeadInfoProps {
  lead: {
    id: string | number;
    name: string;
    email?: string;
    phone?: string;
    company_name?: string;
    job_title?: string;
    source?: string;
    source_campaign_name?: string;
    status?: string;
    location?: string;
    industry?: string;
    budget?: string;
    timeframe?: string;
    preferred_channel?: string;
    created_at?: string;
    owner?: string;
    assignment_method?: string;
    confidence?: number;
    ip_info?: {
      ip?: string;
      city?: string;
      region?: string;
      country?: string;
      isp?: string;
    };
    custom_fields?: Record<string, string>;
  };
}

function InfoRow({
  label,
  value,
  icon,
  isLink,
  href,
}: {
  label: string;
  value?: React.ReactNode;
  icon?: React.ReactNode;
  isLink?: boolean;
  href?: string;
}) {
  return (
    <div className="flex items-start justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-0 text-xs">
      <span className="inline-flex items-center gap-1.5 text-[var(--ui-text-sub,#444)] dark:text-gray-400 min-w-[120px]">
        {icon}
        <span>{label}</span>
      </span>
      <span className="text-right font-medium text-[var(--ui-text,#181818)] dark:text-gray-200 break-words max-w-[200px]">
        {isLink && href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0B5FD3] dark:text-[#8eb0ff] hover:underline inline-flex items-center gap-1"
          >
            <span>{value}</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>
        ) : (
          value || "—"
        )}
      </span>
    </div>
  );
}

export default function LeadInfoCards({ lead }: LeadInfoProps) {
  return (
    <div className="space-y-3">
      {/* 1. Contact & Personal Info Card */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs">
        <div className="flex items-center gap-2 pb-2 mb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <User className="w-4 h-4 text-[#0B5FD3]" />
          <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
            Contact Details
          </h3>
        </div>
        <div className="space-y-0.5">
          <InfoRow label="Full Name" value={lead.name} />
          <InfoRow label="Job Title" value={lead.job_title || "Decision Maker"} />
          <InfoRow
            label="Email"
            value={lead.email}
            isLink
            href={lead.email ? `mailto:${lead.email}` : undefined}
          />
          <InfoRow
            label="Phone"
            value={lead.phone}
            isLink
            href={lead.phone ? `tel:${lead.phone}` : undefined}
          />
          <InfoRow
            label="Preferred Channel"
            value={lead.preferred_channel || "WhatsApp & Voice"}
          />
        </div>
      </div>

      {/* 2. Company & Organization Card */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs">
        <div className="flex items-center gap-2 pb-2 mb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <Building className="w-4 h-4 text-[#0B5FD3]" />
          <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
            Company Information
          </h3>
        </div>
        <div className="space-y-0.5">
          <InfoRow label="Company Name" value={lead.company_name || "Enterprise Client"} />
          <InfoRow
            label="Website"
            value={
              lead.company_name
                ? `${lead.company_name.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`
                : "converiqo.com"
            }
            isLink
            href="https://converiqo.com"
          />
          <InfoRow label="Industry" value={lead.industry || "Technology & Logistics"} />
          <InfoRow label="Location" value={lead.location || "Mumbai, India"} />
        </div>
      </div>

      {/* 3. Ownership & Routing */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs">
        <div className="flex items-center gap-2 pb-2 mb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <ShieldCheck className="w-4 h-4 text-[#0B5FD3]" />
          <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
            Ownership & Assignment
          </h3>
        </div>
        <div className="space-y-0.5">
          <InfoRow
            label="Assigned Owner"
            value={
              <div className="flex items-center gap-1.5 justify-end">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">
                  {(lead.owner || "A").slice(0, 1).toUpperCase()}
                </span>
                <span>{lead.owner || "Unassigned"}</span>
              </div>
            }
          />
          <InfoRow label="Routing Method" value={lead.assignment_method || "AI Rule-Based"} />
          <InfoRow
            label="Confidence"
            value={lead.confidence ? `${lead.confidence}%` : "94%"}
          />
        </div>
      </div>

      {/* 4. Qualification & Custom Fields */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs">
        <div className="flex items-center gap-2 pb-2 mb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <Tag className="w-4 h-4 text-[#0B5FD3]" />
          <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
            Qualification & Need
          </h3>
        </div>
        <div className="space-y-0.5">
          <InfoRow label="Budget" value={lead.budget || "$15,000 - $30,000"} />
          <InfoRow label="Timeframe" value={lead.timeframe || "Immediate / 30 Days"} />
          <InfoRow label="Lead Source" value={lead.source || "Inbound AI Bot"} />
          <InfoRow
            label="Campaign"
            value={lead.source_campaign_name || "ORBIT Enterprise Voice"}
          />
        </div>
      </div>

      {/* 5. Geolocation & Traffic */}
      <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs">
        <div className="flex items-center gap-2 pb-2 mb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <Compass className="w-4 h-4 text-[#0B5FD3]" />
          <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
            Attribution & Location
          </h3>
        </div>
        <div className="space-y-0.5">
          <InfoRow
            label="IP Address"
            value={lead.ip_info?.ip || "103.21.144.12"}
          />
          <InfoRow
            label="City / State"
            value={
              lead.ip_info?.city
                ? `${lead.ip_info.city}, ${lead.ip_info.region || ""}`
                : "Mumbai, MH"
            }
          />
          <InfoRow
            label="Country"
            value={lead.ip_info?.country || "India (IN)"}
          />
          <InfoRow
            label="ISP / Network"
            value={lead.ip_info?.isp || "Reliance Jio Infocomm"}
          />
        </div>
      </div>
    </div>
  );
}

