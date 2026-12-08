export type FollowUpStatus =
  | "Planned"
  | "Rescheduled"
  | "Pending"
  | "Missed"
  | "Done"
  | "Cancelled";

export interface FollowUpRecord {
  id: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  type: "Call" | "Email" | "Meeting" | "Walkin";
  scheduledAt: string;
  scheduledTimestamp: number;
  ageCountdown: string;
  isOverdue: boolean;
  status: FollowUpStatus;
  subStatus: string;
  agent: string;
  createdAt: string;
  createdBy: string;
  reason: string;
  leadId?: string;
}

export type TaskPriority = "High" | "Medium" | "Low";
export type TaskStatus = "Not Started" | "In Progress" | "Completed" | "Overdue";

export interface CrmTaskRecord {
  id: string;
  taskNumber: string; // e.g. "# 625"
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  assignedTo: string;
  createdBy: string;
  createdAt: string;
  linkedRecord?: string;
  linkedRecordType?: "lead" | "contact" | "organization";
}

export interface FieldAgentLocation {
  id: string;
  agentId: string; // e.g. "govinda #2610"
  agentName: string;
  location: string; // e.g. "Noida, Dadri, Uttar Pradesh"
  coordinates: {
    lat: number;
    lng: number;
  };
  lastSeen: string;
  status: "Active" | "Offline" | "In Transit";
  totalVisits: number;
  sessionCode?: string;
  routeHistory?: Array<{
    id: string;
    stepNumber: number;
    title: string;
    location: string;
    timestamp: string;
    accuracy: string;
    speed: string;
    isLive?: boolean;
  }>;
  visits: Array<{
    id: string;
    siteName: string;
    address: string;
    time: string;
    status: "Completed" | "Scheduled" | "In Progress";
  }>;
}
