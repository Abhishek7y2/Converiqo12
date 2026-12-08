export interface EntityJourneyRecord {
  id: string;
  name: string;
  code: string;
  entityType: "Lead" | "Contact" | "Order" | "Invoice" | "Deal";
  stagesCount: number;
  transitionsCount: number;
  interTriggersCount: number;
  isDefault: boolean;
  status: "Active" | "Draft" | "Archived";
  updatedAt: string;
  createdAt: string;
  createdBy: string;
}

export interface JourneyStage {
  id: string;
  name: string;
  code: string;
  status: string;
  badge: "START" | "STEP" | "END";
  color: string;
  owningTeam: string;
  owningUser: string;
  autoAdvance?: boolean;
  x: number;
  y: number;
}

export interface JourneyTransition {
  id: string;
  from: string;
  to: string;
  label: string;
  actionCode: string;
}

export interface CrossEntityTrigger {
  id: string;
  sourceStageId: string;
  targetEntity: string;
  targetJourney: string;
  targetStartStatus: string;
  targetOwningTeam: string;
  targetOwningUser: string;
  actionCode: string;
  triggerLabel: string;
  manualConfirmation: boolean;
}

export const INITIAL_ENTITY_JOURNEYS: EntityJourneyRecord[] = [
  {
    id: "24",
    name: "Payment Journey",
    code: "JOURNEY-24",
    entityType: "Order",
    stagesCount: 3,
    transitionsCount: 2,
    interTriggersCount: 0,
    isDefault: true,
    status: "Active",
    updatedAt: "22/10/2026 07:14 PM",
    createdAt: "15/09/2026 10:30 AM",
    createdBy: "Charles Hamilton",
  },
  {
    id: "18",
    name: "Lead Qualification Journey",
    code: "JOURNEY-18",
    entityType: "Lead",
    stagesCount: 5,
    transitionsCount: 4,
    interTriggersCount: 1,
    isDefault: true,
    status: "Active",
    updatedAt: "20/10/2026 04:15 PM",
    createdAt: "01/09/2026 09:00 AM",
    createdBy: "Arya Jha",
  },
  {
    id: "12",
    name: "Invoice Clearance Workflow",
    code: "JOURNEY-12",
    entityType: "Invoice",
    stagesCount: 4,
    transitionsCount: 3,
    interTriggersCount: 0,
    isDefault: false,
    status: "Active",
    updatedAt: "18/10/2026 11:20 AM",
    createdAt: "10/08/2026 02:45 PM",
    createdBy: "Charles Hamilton",
  },
  {
    id: "09",
    name: "Client Deal Closing Pipeline",
    code: "JOURNEY-09",
    entityType: "Deal",
    stagesCount: 6,
    transitionsCount: 5,
    interTriggersCount: 2,
    isDefault: true,
    status: "Active",
    updatedAt: "12/10/2026 03:00 PM",
    createdAt: "22/07/2026 11:15 AM",
    createdBy: "Charles Hamilton",
  },
];

export const INITIAL_JOURNEY_24_STAGES: JourneyStage[] = [
  {
    id: "stage-1",
    name: "Pending",
    code: "STAGE-PENDING-01",
    status: "PENDING",
    badge: "START",
    color: "#10B981", // Green
    owningTeam: "Dispatch Team",
    owningUser: "Charles Hamilton",
    autoAdvance: false,
    x: 100,
    y: 160,
  },
  {
    id: "stage-2",
    name: "Paid",
    code: "STAGE-PAID-02",
    status: "PAID",
    badge: "END",
    color: "#06B6D4", // Teal
    owningTeam: "Finance Invoicing",
    owningUser: "Arya Jha",
    autoAdvance: false,
    x: 480,
    y: 80,
  },
  {
    id: "stage-3",
    name: "Failed",
    code: "STAGE-FAILED-03",
    status: "FAILED",
    badge: "END",
    color: "#EF4444", // Red
    owningTeam: "Support Team",
    owningUser: "Charles Hamilton",
    autoAdvance: false,
    x: 480,
    y: 260,
  },
];

export const INITIAL_JOURNEY_24_TRANSITIONS: JourneyTransition[] = [
  {
    id: "t-1",
    from: "stage-1",
    to: "stage-2",
    label: "Mark as Paid",
    actionCode: "ACTION_MARK_PAID",
  },
  {
    id: "t-2",
    from: "stage-1",
    to: "stage-3",
    label: "Mark as Failed",
    actionCode: "ACTION_MARK_FAILED",
  },
];
