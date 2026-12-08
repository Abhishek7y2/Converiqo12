import type { LeadLike } from "./leadTypes";

export function parseLeadMetadata(lead: LeadLike): Record<string, unknown> {
  try {
    if (typeof lead.lead_metadata === "string") {
      return JSON.parse(lead.lead_metadata) as Record<string, unknown>;
    }
    if (lead.lead_metadata && typeof lead.lead_metadata === "object") {
      return lead.lead_metadata as Record<string, unknown>;
    }
  } catch {
    /* ignore */
  }
  return {};
}

export function getLeadDisplayId(lead: LeadLike): string {
  const id =
    lead.id ??
    lead.originalId ??
    lead.originalLeadId ??
    lead.lead_id ??
    lead.leadId;
  if (id === undefined || id === null || String(id).trim() === "") return "—";
  return String(id);
}

export function getAssignedAgentName(lead: LeadLike): string {
  try {
    const metadata = parseLeadMetadata(lead);
    const raw =
      lead.assigned_agent_name ||
      lead.assignment?.assigned_to_name ||
      lead.assignment_results?.assigned_agent?.name ||
      (lead as { assigned_to_name?: string }).assigned_to_name ||
      lead.assignment?.assigned_to ||
      lead.assignment_results?.assigned_agent?.agent_id ||
      (lead.agent && lead.agent.trim() ? lead.agent : (metadata?.agent as string)) ||
      "";

    if (!raw || raw === "—") return "";

    let displayName = String(raw);
    if (displayName.includes("@")) {
      const local = displayName.split("@")[0];
      displayName = local
        .replace(/[._-]+/g, " ")
        .trim()
        .split(" ")
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
    } else {
      displayName = displayName.trim();
      if (displayName.length > 0) {
        displayName =
          displayName.charAt(0).toUpperCase() + displayName.slice(1).toLowerCase();
      }
    }
    return displayName || "";
  } catch {
    return "";
  }
}

export function getLeadOwner(lead: LeadLike): string {
  try {
    const metadata = parseLeadMetadata(lead);
    const owner = metadata?.owner || lead.owner;
    if (typeof owner === "string" && owner.trim() && owner.trim() !== "—") {
      return owner.trim();
    }
  } catch {
    /* ignore */
  }
  // Fall back to assigned agent so Owner/Assignee column reflects assignment
  const agentName =
    lead?.assigned_agent_name ||
    lead?.assignment?.assigned_to_name ||
    lead?.assignment_results?.assigned_agent?.name ||
    (lead as { assigned_to_name?: string })?.assigned_to_name ||
    (lead as { agent?: string })?.agent ||
    "";
  if (typeof agentName === "string" && agentName.trim() && agentName.trim() !== "—") return agentName.trim();
  try {
    const metadata = parseLeadMetadata(lead);
    const metaAgent = metadata?.agent;
    if (typeof metaAgent === "string" && metaAgent.trim() && metaAgent.trim() !== "—") return metaAgent.trim();
  } catch {
    /* ignore */
  }
  return "";
}

export function isLeadAssigned(lead: LeadLike): boolean {
  if (getLeadOwner(lead)) return true;
  return !!(
    lead?.assignment?.assigned_agent_id ||
    lead?.assigned_agent_name ||
    lead?.assignment?.assigned_to ||
    lead?.assignment_results?.assigned_agent ||
    lead?.assignment_id ||
    (lead?.owner && String(lead.owner).trim() && lead.owner !== "—")
  );
}

export function getLeadAssigneeLabel(lead: LeadLike): string {
  const ownerOrAgent = getLeadOwner(lead);
  if (ownerOrAgent) return ownerOrAgent;
  if (isLeadAssigned(lead)) return "Assigned";
  return "Unassigned";
}

export function getLeadNormalizedStatus(lead: LeadLike): string {
  let status = (lead?.status || "").toString().trim();
  try {
    const meta = parseLeadMetadata(lead);
    if (status.toLowerCase() === "assigned") {
      status = (meta?.original_status || meta?.status || "").toString().trim();
      if (!status || status.toLowerCase() === "assigned") {
        status = "new";
      }
    } else {
      status = status || (meta?.status || meta?.original_status || "").toString().trim();
    }
  } catch {}
  if (!status || status.toLowerCase() === "assigned") {
    status = "new";
  }
  return status.toLowerCase().trim();
}

export function getLeadInterest(lead: LeadLike): string {
  try {
    const metadata = parseLeadMetadata(lead);
    const fromMeta = metadata?.interest;
    if (typeof fromMeta === "string" && fromMeta.trim()) return fromMeta;
    if (lead.interest) return lead.interest;
  } catch {
    /* ignore */
  }
  return "";
}

export const SOURCE_DISPLAY_MAP: Record<string, string> = {
  widget_booking_form: "Booking Form",
  booking_form: "Booking Form",
  booking: "Booking Form",
  book_demo: "Demo Booking",
  book_a_demo: "Demo Booking",
  chatbot_booking: "Chatbot Booking",
  chatbot: "Chatbot",
  website_widget: "Website Widget",
  contact_form: "Contact Form",
  lead_form: "Lead Form",
  landing_page: "Landing Page",
  website: "Website",
  social_media: "Social Media",
  email_campaign: "Email Campaign",
  search_engine: "Search Engine",
  advertisement: "Advertisement",
  google_ads: "Google Ads",
  facebook_ads: "Facebook Ads",
  referral: "Referral",
  inbound_call: "Inbound Call",
  outbound_call: "Outbound Call",
  phone: "Phone Call",
  manual_entry: "Manual Entry",
  manual: "Manual Entry",
  api: "API Integration",
  api_integration: "API Integration",
  whatsapp: "WhatsApp",
  whatsapp_bot: "WhatsApp Bot",
  whatsapp_campaign: "WhatsApp Campaign",
  telegram: "Telegram",
};

export function formatSourceValue(source?: string | null): string {
  if (!source || !source.trim() || source === "—") return "";
  const trimmed = source.trim();
  const lower = trimmed.toLowerCase();

  if (SOURCE_DISPLAY_MAP[lower]) {
    return SOURCE_DISPLAY_MAP[lower];
  }

  // Generic fallback: convert snake_case, kebab-case, or concatenated words into Title Case
  return trimmed
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((word) => {
      const wLower = word.toLowerCase();
      if (wLower === "api" || wLower === "crm" || wLower === "url" || wLower === "id" || wLower === "ai") {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

export function getLeadSource(lead: LeadLike): string {
  try {
    const metadata = parseLeadMetadata(lead);
    const raw = (lead.source || (metadata?.source as string) || "") as string;
    if (typeof raw === "string" && raw.trim() && raw !== "—") {
      return formatSourceValue(raw);
    }
  } catch {
    /* ignore */
  }
  return "";
}

export function getLeadCampaignName(lead: LeadLike): string {
  try {
    const metadata = parseLeadMetadata(lead);
    const name =
      lead.source_campaign_name ||
      (metadata?.source_campaign_name as string) ||
      (metadata?.campaign_name as string) ||
      (metadata?.campaign as string) ||
      "";
    if (typeof name === "string" && name.trim()) return name.trim();
  } catch {
    /* ignore */
  }
  return "";
}

export function getLeadStatusLabel(lead: LeadLike): string {
  let status = lead.status || "New";
  if (status.toLowerCase() === "assigned") {
    try {
      const metadata = parseLeadMetadata(lead);
      status =
        (metadata?.original_status as string) ||
        (metadata?.status as string) ||
        "New";
    } catch {
      status = "New";
    }
  }
  const clean = status.trim();
  if (!clean) return "New";
  return clean
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export function getWhatsAppStatus(lead: LeadLike): string {
  if (lead.whatsapp_template_delivery_status) {
    return lead.whatsapp_template_delivery_status;
  }
  if (lead.whatsapp_template_sent) {
    return "sent";
  }
  const ch = String(lead.channel || "").toLowerCase();
  const src = String(lead.source || "").toLowerCase();
  if (ch === "whatsapp" || src.includes("whatsapp")) {
    if (lead.activities && lead.activities.some((a) => a.type?.toLowerCase().includes("whatsapp"))) {
      return "replied";
    }
    return "active";
  }
  return "";
}

export function statusTone(
  status: string
): "neutral" | "success" | "warning" | "danger" | "info" | "brand" {
  const s = status.toLowerCase();
  if (s === "won" || s === "qualified") return "success";
  if (s === "lost") return "danger";
  if (s === "proposal" || s.includes("proposal") || s.includes("negot")) return "warning";
  if (s === "open" || s === "in process" || s === "in progress" || s === "prospect") return "info";
  if (s === "new") return "brand";
  return "neutral";
}

export function sourceTone(
  source: string
): "neutral" | "success" | "warning" | "danger" | "info" | "brand" {
  const s = source.toLowerCase();
  if (s.includes("whatsapp")) return "success";
  if (s.includes("email")) return "brand";
  if (s.includes("voice") || s.includes("phone")) return "info";
  if (s.includes("booking") || s.includes("demo")) return "warning";
  return "neutral";
}

export function waTone(
  status: string
): "neutral" | "success" | "warning" | "danger" | "info" | "brand" {
  const s = status.toLowerCase();
  if (s === "delivered" || s === "read" || s === "replied" || s === "active") return "success";
  if (s === "sent") return "warning";
  if (s === "failed" || s === "undelivered") return "danger";
  return "neutral";
}

const IST_TIME_ZONE = "Asia/Kolkata";

/**
 * Parse lead timestamps from the API.
 * Backend often writes `datetime.utcnow().isoformat()` without a `Z`.
 * Those naive values must be treated as UTC, then displayed in IST.
 */
export function parseLeadTimestamp(value?: string | number | Date | null): Date | null {
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "number") {
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const trimmed = String(value).trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    const ms = n < 1e12 ? n * 1000 : n;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Explicit timezone already present
  if (/[zZ]$/.test(trimmed) || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Naive ISO / "YYYY-MM-DD HH:mm:ss" from utcnow() → force UTC
  const normalized = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const asUtc = /[zZ]$/.test(normalized) ? normalized : `${normalized}Z`;
  const d = new Date(asUtc);
  return Number.isNaN(d.getTime()) ? null : d;
}

function istDayKey(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: IST_TIME_ZONE });
}

function istYesterdayKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);
  const noonUtcGuess = Date.UTC(y, m - 1, d, 6, 30);
  return istDayKey(new Date(noonUtcGuess - 24 * 60 * 60 * 1000));
}

function formatIstTime(date: Date): string {
  return date
    .toLocaleTimeString("en-IN", {
      timeZone: IST_TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
    .replace(/\u202f/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function formatLeadDateTimeIST(value?: string | number | Date | null): {
  dateLabel: string;
  timeLabel: string;
  fullLabel: string;
  isRelative: boolean;
} | null {
  const date = parseLeadTimestamp(value);
  if (!date) return null;

  const now = new Date();
  const timeLabel = formatIstTime(date);
  const todayKey = istDayKey(now);
  const dateKey = istDayKey(date);
  const diffMs = now.getTime() - date.getTime();

  // Absolute calendar line (always useful in tooltip / secondary)
  const absoluteDate = date.toLocaleDateString("en-IN", {
    timeZone: IST_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  let dateLabel = absoluteDate;
  let isRelative = false;

  if (diffMs >= 0 && diffMs < 60 * 60 * 1000) {
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    dateLabel = mins === 1 ? "Just now" : `${mins} min ago`;
    isRelative = true;
  } else if (dateKey === todayKey) {
    dateLabel = "Today";
    isRelative = true;
  } else if (dateKey === istYesterdayKey(now)) {
    dateLabel = "Yesterday";
    isRelative = true;
  }

  const fullLabel = isRelative
    ? `${dateLabel === "Just now" || dateLabel.endsWith("ago") ? dateLabel : `${dateLabel}, ${timeLabel}`} · ${absoluteDate}, ${timeLabel} IST`
    : `${absoluteDate}, ${timeLabel} IST`;

  return {
    dateLabel,
    timeLabel: isRelative && (dateLabel === "Just now" || dateLabel.endsWith("ago"))
      ? "IST"
      : `${timeLabel} IST`,
    fullLabel,
    isRelative,
  };
}

export const LEAD_SORT_ACCESSORS: Record<
  string,
  (row: LeadLike) => string | number | null | undefined
> = {
  id: (r) => getLeadDisplayId(r),
  contact: (r) => (r.name || r.email || r.phone || "").toLowerCase(),
  name: (r) => (r.name || "").toLowerCase(),
  email: (r) => (r.email || "").toLowerCase(),
  company: (r) => (r.company_name || "").toLowerCase(),
  mobile: (r) => r.phone || "",
  agent: (r) => getAssignedAgentName(r).toLowerCase(),
  assignStatus: (r) => (isLeadAssigned(r) ? "assigned" : "unassigned"),
  interest: (r) => getLeadInterest(r).toLowerCase(),
  source: (r) => (getLeadSource(r) || r.source || "").toLowerCase(),
  channel: (r) => (r.channel || "").toLowerCase(),
  owner: (r) => getLeadOwner(r).toLowerCase(),
  score: (r) => Number(r.score ?? r.lead_score ?? 0),
  ai_intent: (r) => Number(r.buying_intent_score ?? 0),
  enrichment: (r) =>
    Number(
      r.enrichment_match_rate ??
        r.data_quality_score ??
        (String(r.enrichment_display || "").includes("Fully")
          ? 85
          : String(r.enrichment_display || "").includes("Partial")
            ? 45
            : 0)
    ),
  status: (r) => getLeadStatusLabel(r).toLowerCase(),
  date: (r) => parseLeadTimestamp(r.created_at)?.getTime() ?? 0,
};
