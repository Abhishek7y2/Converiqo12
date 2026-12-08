import { BACKEND_URL, getAuthHeaders } from '@/utils/api';

export type LeadSearchHit = {
  id?: string;
  _id?: string;
  lead_id?: string;
  campaign_user_id?: string;
  name?: string;
  email?: string;
  phone?: string;
  company_name?: string;
  company?: string;
  industry?: string;
  status?: string;
  source?: string;
  interest?: string;
};

/**
 * Search Campaign Users for campaign audience pickers.
 * (Previously searched CRM leads; Marketing segments/campaigns now use the raw user pool.)
 */
export async function searchCrmLeads(query: string): Promise<LeadSearchHit[]> {
  const q = query.trim();
  const res = await fetch(
    `${BACKEND_URL}/api/v1/campaign-users/search?q=${encodeURIComponent(q)}&limit=50&t=${Date.now()}`,
    {
      credentials: 'include',
      headers: { ...getAuthHeaders() },
    }
  );
  if (!res.ok) throw new Error('Failed to search campaign users');
  const data = await res.json();
  const rows: LeadSearchHit[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.users)
      ? data.users
      : Array.isArray(data?.data)
        ? data.data
        : [];
  return rows
    .map((u) => ({
      ...u,
      id: u.campaign_user_id || u.id || u.lead_id,
      lead_id: u.campaign_user_id || u.lead_id || u.id,
      campaign_user_id: u.campaign_user_id || u.id,
    }))
    .slice(0, 25);
}

export function leadKey(l: LeadSearchHit): string {
  return String(l.campaign_user_id || l.id || l.lead_id || l._id || '');
}
