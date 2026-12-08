export interface AutomationFlow {
  id: string;
  name: string;
  event: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  status: "Active" | "Inactive";
  bulkWorkflow: boolean;
  nodes?: FlowNode[];
  connections?: FlowConnection[];
}

export interface FlowNode {
  id: string;
  type: "trigger" | "timing" | "action-select" | "whatsapp" | "email" | "sms" | "webhook";
  title: string;
  x: number;
  y: number;
  data: Record<string, any>;
}

export interface FlowConnection {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  fromAnchor?: "right" | "bottom";
  toAnchor?: "left" | "top";
}

// Exact dataset matching Maglo reference screenshots (Count: 165, 3 Active, 162 Inactive, Page 1 of 9)
export const INITIAL_AUTOMATION_FLOWS: AutomationFlow[] = [
  {
    id: "156",
    name: "India",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "-",
    createdAt: "19/02/2026 , 07:00 PM",
    updatedAt: "08/10/2026 , 07:34 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "157",
    name: "interested lead",
    event: "ON_MISSED_FOLLOWUP",
    description: "-",
    createdAt: "25/03/2026 , 04:23 PM",
    updatedAt: "12/10/2026 , 02:27 AM",
    status: "Active",
    bulkWorkflow: false,
    nodes: [
      {
        id: "node-trigger",
        type: "trigger",
        title: "interested lead",
        x: 420,
        y: 150,
        data: { event: "ON_MISSED_FOLLOWUP" },
      },
      {
        id: "node-timing",
        type: "timing",
        title: "Time Condition",
        x: 540,
        y: 175,
        data: { mode: "Immediately", delay: 0, unit: "minutes" },
      },
      {
        id: "node-action-select",
        type: "action-select",
        title: "Actions",
        x: 650,
        y: 310,
        data: { selected: "Whatsapp" },
      },
      {
        id: "node-email",
        type: "email",
        title: "Email",
        x: 840,
        y: 145,
        data: {
          template: "intrested Lead template 1",
          isInternal: true,
          recipients: "{agent, admin, manager}",
        },
      },
    ],
    connections: [
      { id: "c1", fromNodeId: "node-trigger", toNodeId: "node-timing" },
      { id: "c2", fromNodeId: "node-timing", toNodeId: "node-action-select" },
      { id: "c3", fromNodeId: "node-action-select", toNodeId: "node-email" },
      { id: "c4", fromNodeId: "node-timing", toNodeId: "node-email" },
    ],
  },
  {
    id: "158",
    name: "Whatsapp Flow",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "Whenever a existing lead c...",
    createdAt: "28/01/2026 , 08:04 PM",
    updatedAt: "17/02/2026 , 02:20 PM",
    status: "Active",
    bulkWorkflow: false,
  },
  {
    id: "159",
    name: "IN condition Check",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "qjefwn",
    createdAt: "29/01/2026 , 02:11 PM",
    updatedAt: "29/01/2026 , 02:33 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "160",
    name: "conect",
    event: "ON_LEAD_CREATION",
    description: "-",
    createdAt: "25/09/2026 , 01:25 PM",
    updatedAt: "29/09/2026 , 01:42 AM",
    status: "Active",
    bulkWorkflow: false,
  },
  {
    id: "161",
    name: "hjcv",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "dsfjhk",
    createdAt: "13/03/2026 , 03:55 AM",
    updatedAt: "16/03/2026 , 07:40 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "162",
    name: "xyz",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "xyz",
    createdAt: "07/01/2026 , 04:46 PM",
    updatedAt: "24/09/2026 , 11:55 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "163",
    name: "Enterprise Lead Nurture",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "Automated enterprise prospect follow-up sequence",
    createdAt: "13/02/2026 , 01:17 AM",
    updatedAt: "17/02/2026 , 02:20 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "164",
    name: "Email Whatsapp Followup L...",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "Email Whatsapp Followup -...",
    createdAt: "12/02/2026 , 04:25 PM",
    updatedAt: "13/02/2026 , 01:13 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "165",
    name: "test fllup",
    event: "ON_LEAD_CREATION",
    description: "-",
    createdAt: "20/08/2026 , 12:36 PM",
    updatedAt: "24/09/2026 , 11:55 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "166",
    name: "Email Workflow Automation",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "Checking Email Functionali...",
    createdAt: "30/01/2026 , 02:52 PM",
    updatedAt: "03/02/2026 , 11:52 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "167",
    name: "Status change",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "Status Change",
    createdAt: "06/04/2026 , 01:48 AM",
    updatedAt: "06/04/2026 , 02:06 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "168",
    name: "Saurav Singh Bajaj",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "-",
    createdAt: "08/04/2026 , 01:01 AM",
    updatedAt: "08/04/2026 , 01:04 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "169",
    name: "her",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "-",
    createdAt: "17/03/2026 , 12:01 AM",
    updatedAt: "17/03/2026 , 12:15 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "170",
    name: "Not Interested workflow",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "Not Intersted",
    createdAt: "16/02/2026 , 12:54 PM",
    updatedAt: "17/02/2026 , 02:20 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "171",
    name: "New Flow",
    event: "ON_LEAD_CREATION",
    description: "-",
    createdAt: "30/07/2026 , 05:15 PM",
    updatedAt: "24/09/2026 , 11:55 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "172",
    name: "Combination",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "ALI Workflow",
    createdAt: "13/01/2026 , 12:55 PM",
    updatedAt: "13/02/2026 , 01:10 AM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "173",
    name: "welcome message",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "-",
    createdAt: "26/02/2026 , 04:58 PM",
    updatedAt: "27/02/2026 , 05:49 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "174",
    name: "instagram",
    event: "ON_LEAD_CREATION",
    description: "dshbj",
    createdAt: "17/03/2026 , 12:39 PM",
    updatedAt: "02/04/2026 , 04:27 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  {
    id: "175",
    name: "Test",
    event: "LEAD_REQUEST_STATUS_CHANGE",
    description: "Automated enterprise prospect follow-up sequence",
    createdAt: "02/02/2026 , 04:22 PM",
    updatedAt: "16/03/2026 , 07:42 PM",
    status: "Inactive",
    bulkWorkflow: false,
  },
  // Remainder to complete exactly 165 total flows (3 Active, 162 Inactive)
  ...Array.from({ length: 145 }, (_, i) => {
    const idx = i + 176;
    const events = [
      "LEAD_REQUEST_STATUS_CHANGE",
      "ON_LEAD_CREATION",
      "ON_MISSED_FOLLOWUP",
      "ON_CALL_LOGGED",
      "ON_APPOINTMENT_SCHEDULED",
    ];
    const event = events[i % events.length];
    const day = (1 + (i % 28)).toString().padStart(2, "0");
    const month = (1 + (i % 9)).toString().padStart(2, "0");

    return {
      id: String(idx),
      name: `Automation Flow #${idx}`,
      event,
      description: i % 3 === 0 ? `Triggered upon ${event.toLowerCase()}` : "-",
      createdAt: `${day}/${month}/2026 , 11:20 AM`,
      updatedAt: `0${Math.min(9, (i % 9) + 1)}/10/2026 , 03:40 PM`,
      status: "Inactive" as const,
      bulkWorkflow: false,
    };
  }),
];
