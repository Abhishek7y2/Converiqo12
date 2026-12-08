import apiClient from "@/services/api/api-client";

export interface OrganizationRecord {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  industry?: string | null;
  category?: string | null;
  status: string;
  subStatus?: string | null;
  accountOwner?: string | null;
  employeeCount?: string | null;
  hqAddress?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  taxNumber?: string | null;
  gstin?: string | null;
  website?: string | null;
  totalRevenue?: number | string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  description?: string | null;
  priority: string;
  status: string;
  dueDate: string;
  assignedUserId?: string | null;
  assignedTo?: string | null;
  linkedRecordType?: string | null;
  linkedRecordId?: string | null;
  createdAt?: string;
}

export interface FollowUpRecord {
  id: string;
  title?: string | null;
  type: string;
  status: string;
  scheduledAt: string;
  notes?: string | null;
  reason?: string | null;
  agent?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  linkedRecordType?: string | null;
  linkedRecordId?: string | null;
  createdAt?: string;
}

export interface FieldVisitRecord {
  id: string;
  siteName: string;
  address?: string | null;
  targetLat: number;
  targetLng: number;
  checkInLat: number;
  checkInLng: number;
  distanceMeters?: number | null;
  isVerified: boolean;
  checkInTime: string;
  checkOutTime?: string | null;
  notes?: string | null;
  agentUserId?: string | null;
  linkedRecordType?: string | null;
  linkedRecordId?: string | null;
}

export interface JourneyEventRecord {
  id: string;
  eventType?: string;
  title?: string;
  description?: string | null;
  actor?: string | null;
  channel?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

function unwrapList<T>(res: unknown): T[] {
  const payload = res as { data?: unknown; items?: T[]; records?: T[] } | T[];
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    const inner = (payload as { data?: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
    if (inner && typeof inner === "object") {
      const nested = inner as { items?: T[]; records?: T[]; data?: T[] };
      if (Array.isArray(nested.items)) return nested.items;
      if (Array.isArray(nested.records)) return nested.records;
      if (Array.isArray(nested.data)) return nested.data;
    }
    const obj = payload as { items?: T[]; records?: T[] };
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.records)) return obj.records;
  }
  return [];
}

function unwrapItem<T>(res: unknown): T {
  const payload = res as { data?: T };
  if (payload && typeof payload === "object" && "data" in payload && payload.data !== undefined) {
    return payload.data;
  }
  return res as T;
}

export const crmOperationsService = {
  // Organizations
  async getOrganizations(params?: Record<string, string | number>) {
    const res = await apiClient.get("/api/v1/organizations", { params });
    return unwrapList<OrganizationRecord>(res.data);
  },
  async createOrganization(data: Partial<OrganizationRecord>) {
    const res = await apiClient.post("/api/v1/organizations", data);
    return unwrapItem<OrganizationRecord>(res.data);
  },
  async updateOrganization(id: string, data: Partial<OrganizationRecord>) {
    const res = await apiClient.patch(`/api/v1/organizations/${id}`, data);
    return unwrapItem<OrganizationRecord>(res.data);
  },
  async deleteOrganization(id: string) {
    const res = await apiClient.delete(`/api/v1/organizations/${id}`);
    return res.data;
  },

  // Tasks
  async getTasks(params?: Record<string, string | number>) {
    const res = await apiClient.get("/api/v1/tasks", { params });
    return unwrapList<TaskRecord>(res.data);
  },
  async createTask(data: Partial<TaskRecord>) {
    const res = await apiClient.post("/api/v1/tasks", data);
    return unwrapItem<TaskRecord>(res.data);
  },
  async updateTask(taskId: string, data: Partial<TaskRecord>) {
    const res = await apiClient.patch(`/api/v1/tasks/${taskId}`, data);
    return unwrapItem<TaskRecord>(res.data);
  },
  async completeTask(taskId: string, completedReason?: string) {
    const res = await apiClient.post(`/api/v1/tasks/${taskId}/complete`, { completedReason });
    return unwrapItem<TaskRecord>(res.data);
  },
  async deleteTask(taskId: string) {
    const res = await apiClient.delete(`/api/v1/tasks/${taskId}`);
    return res.data;
  },

  // Follow-ups
  async getFollowUps(params?: Record<string, string | number>) {
    const res = await apiClient.get("/api/v1/followups", { params });
    return unwrapList<FollowUpRecord>(res.data);
  },
  async createFollowUp(data: Partial<FollowUpRecord>) {
    const res = await apiClient.post("/api/v1/followups", data);
    return unwrapItem<FollowUpRecord>(res.data);
  },
  async rescheduleFollowUp(followUpId: string, scheduledAt: string, reason?: string) {
    const res = await apiClient.post(`/api/v1/followups/${followUpId}/reschedule`, {
      scheduledAt,
      reason,
    });
    return unwrapItem<FollowUpRecord>(res.data);
  },
  async completeFollowUp(followUpId: string, notes?: string) {
    const res = await apiClient.post(`/api/v1/followups/${followUpId}/complete`, { notes });
    return unwrapItem<FollowUpRecord>(res.data);
  },
  async cancelFollowUp(followUpId: string, reason?: string) {
    const res = await apiClient.post(`/api/v1/followups/${followUpId}/cancel`, { reason });
    return unwrapItem<FollowUpRecord>(res.data);
  },
  async deleteFollowUp(followUpId: string) {
    const res = await apiClient.delete(`/api/v1/followups/${followUpId}`);
    return res.data;
  },

  // Field Visits
  async getFieldVisits(params?: Record<string, string | number>) {
    const res = await apiClient.get("/api/v1/field-visits", { params });
    return unwrapList<FieldVisitRecord>(res.data);
  },
  async checkInFieldVisit(data: {
    siteName: string;
    address?: string;
    targetLat: number;
    targetLng: number;
    checkInLat: number;
    checkInLng: number;
    strictGeofence?: boolean;
    notes?: string;
  }) {
    const res = await apiClient.post("/api/v1/field-visits/check-in", data);
    return unwrapItem<FieldVisitRecord>(res.data);
  },
  async checkOutFieldVisit(visitId: string, notes?: string) {
    const res = await apiClient.patch(`/api/v1/field-visits/${visitId}/check-out`, { notes });
    return unwrapItem<FieldVisitRecord>(res.data);
  },

  // Entity Journey
  async getEntityJourney(entityId: string, entityType?: string) {
    const path = entityType
      ? `/api/v1/journey/entity/${entityType}/${entityId}`
      : `/api/v1/journey/entity/${entityId}`;
    const res = await apiClient.get(path);
    return res.data;
  },
};

export default crmOperationsService;
