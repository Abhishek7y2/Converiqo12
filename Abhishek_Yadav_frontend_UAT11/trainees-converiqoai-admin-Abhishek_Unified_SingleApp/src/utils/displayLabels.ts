/**
 * Humanize API / snake_case labels for client-facing UI.
 */

const KNOWN_LABELS: Record<string, string> = {
  widget_booking_form: "Widget booking form",
  voice_campaign: "Voice campaign",
  whatsapp: "WhatsApp",
  in_progress: "In Progress",
  in_progresss: "In Progress",
  closed_won: "Closed Won",
  closed_lost: "Closed Lost",
  campaign_user: "Campaign user",
  campaign_user_promote: "Campaign promotion",
  lead_received: "Lead Received",
  proposal_sent: "Proposal Sent",
  book_a_demo: "Book a demo",
  general_inquiry: "General inquiry",
  callback_request: "Callback request",
  raw: "Not promoted",
  unpromoted: "Not promoted",
  promoted: "Promoted",
  manual: "Manual",
};

function titleCaseWord(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** Format status, source, channel, interest, and similar display strings. */
export function formatDisplayLabel(value: string | null | undefined): string {
  if (value == null) return "";
  const raw = String(value).trim();
  if (!raw) return "";

  // Preserve emails and phone-like values
  if (raw.includes("@") || /^\+?[\d\s().-]{7,}$/.test(raw)) {
    return raw;
  }

  const key = raw.toLowerCase().replace(/\s+/g, "_");
  if (KNOWN_LABELS[key]) return KNOWN_LABELS[key];

  // Already spaced / readable
  if (!/[_-]/.test(raw) && raw === raw.replace(/([a-z])([A-Z])/g, "$1 $2")) {
    if (raw.includes(" ")) {
      return raw
        .split(/\s+/)
        .map(titleCaseWord)
        .join(" ");
    }
    return titleCaseWord(raw);
  }

  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map(titleCaseWord)
    .join(" ");
}

/** True when a lead id is safe to open in CRM (not a placeholder). */
export function isValidLeadId(id: string | null | undefined): boolean {
  if (!id) return false;
  const v = String(id).trim();
  if (!v || v === "LD-GEN" || v === "-" || v.toLowerCase() === "undefined") return false;
  return true;
}
