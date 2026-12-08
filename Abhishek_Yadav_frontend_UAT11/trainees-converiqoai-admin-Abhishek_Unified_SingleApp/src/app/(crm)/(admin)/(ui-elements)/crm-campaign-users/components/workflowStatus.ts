/**
 * Workflow status order constants and sorting utilities.
 * 
 * B-014: Applies a deliberate sales pipeline workflow order where
 * "Demo Scheduled" is positioned in the active evaluation stage
 * and strictly BEFORE closing / terminal statuses (Won, Lost)
 * and Unassigned.
 */

export const DEFAULT_CAMPAIGN_USER_STATUSES: string[] = [
  'New',
  'Contacted',
  'Interested',
  'Qualified',
  'Demo Scheduled',
  'Proposal Sent',
  'Won',
  'Lost',
  'Unassigned',
];

export const WORKFLOW_STATUS_RANK: Record<string, number> = {
  // 1. Ingestion / Lead Acquisition
  'new': 10,
  'raw': 10,
  'lead received': 10,
  'uncontacted': 10,
  'open': 12,
  'in progress': 14,

  // 2. Outreach / Contacted
  'contacted': 20,
  'reached': 22,
  'engaged': 24,
  'interested': 26,

  // 3. Qualified
  'lead scored': 30,
  'qualified': 32,

  // 4. Product Demonstration (Deliberate stage BEFORE deal closing)
  'demo scheduled': 40,
  'demo booked': 40,
  'product demo': 40,
  'demo completed': 42,

  // 5. Solution Proposal & Negotiation
  'proposal': 50,
  'proposal sent': 50,
  'negotiation': 52,

  // 6. Won / Converted
  'won': 60,
  'closed won': 60,
  'promoted': 62,
  'converted': 64,

  // 7. Lost / Disqualified
  'lost': 70,
  'closed lost': 70,
  'junk': 72,
  'cancelled': 74,
  'disqualified': 76,

  // 8. Unassigned / Inactive
  'unassigned': 80,
  'inactive': 82,
};

/**
 * Returns numeric rank for a workflow status to enforce deliberate sales pipeline ordering.
 */
export function getWorkflowStatusRank(status: string): number {
  const key = (status || '').trim().toLowerCase();
  if (key in WORKFLOW_STATUS_RANK) {
    return WORKFLOW_STATUS_RANK[key];
  }
  if (key.includes('won') || key.includes('converted') || key.includes('promote')) return 60;
  if (key.includes('lost') || key.includes('junk') || key.includes('cancel') || key.includes('disqualif')) return 70;
  if (key.includes('unassign') || key.includes('inactive')) return 80;
  if (key.includes('demo')) return 40;
  if (key.includes('qualif')) return 32;
  if (key.includes('propos') || key.includes('negot')) return 50;
  if (key.includes('contact') || key.includes('reach') || key.includes('interest')) return 20;
  return 35; // Default middle active stage
}

/**
 * Sorts statuses into deliberate sales pipeline order:
 * Discovery -> Outreach -> Qualified -> Demo Scheduled -> Proposal -> Won -> Lost -> Unassigned
 */
export function sortWorkflowStatuses(statuses: string[]): string[] {
  const seen = new Set<string>();
  const unique = statuses.filter((s) => {
    const trimmed = (s || '').trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) return false;
    seen.add(lower);
    return true;
  });

  return unique.sort((a, b) => {
    const rankA = getWorkflowStatusRank(a);
    const rankB = getWorkflowStatusRank(b);
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return a.localeCompare(b);
  });
}

