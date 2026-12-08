import apiClient from "@/services/api/api-client";
import type { MagloLead } from "@/app/(crm)/crm-leads/data/leadsData";

export type BackendLeadStatus =
  | "FRESH"
  | "UNTOUCHED"
  | "CONTACTED"
  | "INTERESTED"
  | "QUALIFIED"
  | "CONVERTED"
  | "LOST"
  | "REVIVED";

export interface BackendLead {
  id: string;
  tenantId: string;
  firstName: string;
  lastName?: string | null;
  name: string;
  email?: string | null;
  phone?: string | null;
  companyName?: string | null;
  source?: string | null;
  sourceType?: string | null;
  status: BackendLeadStatus | string;
  subStatus?: string | null;
  leadScore: number;
  reEnquiredCount?: number;
  assignedAgentId?: string | null;
  assignedAgent?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  } | null;
  metadata?: string | Record<string, unknown> | null;
  lastContactedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface LeadListParams {
  q?: string;
  searchField?: "Name" | "Phone" | "Email" | "Lead ID" | "Agent" | "All";
  status?: BackendLeadStatus | "All";
  source?: string;
  assignedAgentId?: string;
  quickTab?: "TOTAL" | "FRESH" | "RE-ENQUIRED" | "All";
  scoreFilter?: "Hot" | "Warm" | "Cold" | "All";
  sortBy?: "Newest" | "Oldest" | "Score" | "Name";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface LeadListPagination {
  page: number;
  limit: number;
  pageSize: number;
  totalCount: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface LeadListResponse {
  success: boolean;
  items: BackendLead[];
  pagination: LeadListPagination;
}

export interface CreateLeadPayload {
  firstName: string;
  lastName?: string | null;
  name?: string;
  email?: string | null;
  phone?: string | null;
  companyName?: string | null;
  source?: string;
  sourceType?: string;
  status?: BackendLeadStatus;
  subStatus?: string | null;
  assignedAgentId?: string | null;
  policy?: "reject" | "re_enquire";
  metadata?: Record<string, unknown> | null;
}

export interface CreateLeadResponse {
  success: boolean;
  isDuplicate: boolean;
  lead: BackendLead;
  message: string;
}

export interface LeadActivityItem {
  id: string;
  leadId: string;
  eventType: string;
  description: string;
  actorName?: string | null;
  metadata?: string | Record<string, unknown> | null;
  createdAt: string;
}

export interface LeadActivitiesResponse {
  success: boolean;
  leadId: string;
  activities: LeadActivityItem[];
}

export interface UpdateLeadStatusPayload {
  status: BackendLeadStatus;
  subStatus?: string | null;
  remarks?: string | null;
}

const STATUS_TO_LABEL: Record<string, string> = {
  FRESH: "New",
  UNTOUCHED: "Untouched",
  CONTACTED: "Contacted",
  INTERESTED: "Interested",
  QUALIFIED: "Qualified",
  CONVERTED: "Converted",
  LOST: "Lost",
  REVIVED: "Re-Enquired",
};

function parseLeadMetadata(metadata: BackendLead["metadata"]): Record<string, unknown> {
  if (!metadata) return {};
  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return metadata;
}

export function mapBackendLeadToMagloLead(dl: BackendLead): MagloLead {
  const meta = parseLeadMetadata(dl.metadata);
  const agentName = dl.assignedAgent
    ? `${dl.assignedAgent.firstName || ""} ${dl.assignedAgent.lastName || ""}`.trim() ||
      dl.assignedAgent.email ||
      "Unassigned"
    : (typeof meta.agentName === "string" ? meta.agentName : "Unassigned");

  const score = typeof dl.leadScore === "number" ? dl.leadScore : 0;
  const leadStage: MagloLead["leadStage"] =
    score >= 70 ? "Hot" : score >= 40 ? "Warm" : "Low";

  const createdDateObj = dl.createdAt ? new Date(dl.createdAt) : null;
  const createdDate =
    createdDateObj && !Number.isNaN(createdDateObj.getTime())
      ? createdDateObj.toLocaleDateString("en-GB")
      : "";
  const createdTime =
    createdDateObj && !Number.isNaN(createdDateObj.getTime())
      ? createdDateObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : "";

  const normalizedStatus = String(dl.status || "FRESH").toUpperCase();
  const magloStatus: MagloLead["status"] =
    normalizedStatus === "REVIVED"
      ? "RE-ENQUIRED"
      : normalizedStatus === "INTERESTED"
      ? "INTERESTED"
      : normalizedStatus === "CONVERTED"
      ? "CONVERTED"
      : normalizedStatus === "LOST"
      ? "CLOSED"
      : "FRESH";

  return {
    id: dl.id,
    leadRequestId: dl.id.slice(0, 8),
    name: dl.name || `${dl.firstName} ${dl.lastName || ""}`.trim(),
    phone: dl.phone || "",
    email: dl.email || undefined,
    status: magloStatus,
    statusLabel: STATUS_TO_LABEL[normalizedStatus] || normalizedStatus,
    subStatus: dl.subStatus || "Untouched",
    schedule:
      typeof meta.schedule === "string" ? meta.schedule : "Not Scheduled",
    agent: agentName,
    location: typeof meta.location === "string" ? meta.location : dl.companyName || "",
    city: typeof meta.location === "string" ? meta.location : "",
    country: "India",
    leadScore: score,
    leadAge: createdDate ? `Created ${createdDate}` : "",
    leadStage,
    sourceName: dl.source || "Website Direct",
    campaign: typeof meta.campaign === "string" ? meta.campaign : dl.sourceType || "Inbound",
    channel: dl.sourceType || "Online",
    reenquired: dl.reEnquiredCount ?? 0,
    lastFollowup: dl.lastContactedAt
      ? new Date(dl.lastContactedAt).toLocaleDateString("en-GB")
      : "No Follow-up",
    createdDate,
    createdTime,
    categoryTag: (() => {
      const subLower = (dl.subStatus || "").toLowerCase();
      const sourceLower = (dl.source || "").toLowerCase();
      if (magloStatus === "INTERESTED" || score >= 75) {
        return "Interested Profiles";
      } else if (subLower.includes("follow") || (typeof meta.schedule === "string" && meta.schedule !== "Not Scheduled")) {
        return "followup";
      } else if (sourceLower.includes("walk") || subLower.includes("walk")) {
        return "walk in office";
      } else if (subLower.includes("not connect") || magloStatus === "CLOSED") {
        return "call not connected";
      } else if (magloStatus === "FRESH") {
        return "New Customer...";
      }
      return "All intrested Data";
    })(),
    remarks: typeof meta.remarks === "string" ? meta.remarks : "No Remarks",
  };
}

export const crmLeadService = {
  async listLeads(params: LeadListParams = {}): Promise<LeadListResponse> {
    const { data } = await apiClient.get<LeadListResponse>("/api/v1/leads", {
      params,
    });
    return data;
  },

  async getLeadById(leadId: string): Promise<{ success: boolean; lead: BackendLead }> {
    const { data } = await apiClient.get<{ success: boolean; lead: BackendLead }>(
      `/api/v1/leads/${encodeURIComponent(leadId)}`
    );
    return data;
  },

  async createLead(payload: CreateLeadPayload): Promise<CreateLeadResponse> {
    const { data } = await apiClient.post<CreateLeadResponse>(
      "/api/v1/leads",
      payload
    );
    return data;
  },

  async getLeadActivities(leadId: string): Promise<LeadActivitiesResponse> {
    const { data } = await apiClient.get<LeadActivitiesResponse>(
      `/api/v1/leads/${encodeURIComponent(leadId)}/activities`
    );
    return data;
  },

  async updateLeadStatus(
    leadId: string,
    payload: UpdateLeadStatusPayload
  ): Promise<{ success: boolean; lead: BackendLead }> {
    const { data } = await apiClient.patch<{ success: boolean; lead: BackendLead }>(
      `/api/v1/leads/${encodeURIComponent(leadId)}/status`,
      payload
    );
    return data;
  },
};
