export interface ChannelItem {
  id: string;
  channelName: string;
  serviceBoardCount: number;
  channelKey: string;
  serviceBoards: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AvailableBoard {
  id: string;
  name: string;
  category?: string;
  agents?: number;
}

// 7 exact reference records from Screenshot 1 (screencapture-maglo-makunaiglobal-ai-channel-management-2026-10-22-19_03_09.png)
export const INITIAL_CHANNEL_DATA: ChannelItem[] = [
  {
    id: "ch-1",
    channelName: "M.Tech",
    serviceBoardCount: 6,
    channelKey: "91a0f903-dd55-4975-8d15-90eb67ecfecc",
    serviceBoards: [
      "Finance",
      "RealEstate 1",
      "Courses-UG",
      "MBBS Abroad",
      "Finance1",
      "Aditya",
    ],
    createdAt: "2026-09-12",
  },
  {
    id: "ch-2",
    channelName: "Daa",
    serviceBoardCount: 2,
    channelKey: "3ecafaf2-3856-486d-98d9-a9c95286f365",
    serviceBoards: ["Finance", "RealEstate 1"],
    createdAt: "2026-09-14",
  },
  {
    id: "ch-3",
    channelName: "DataCentre",
    serviceBoardCount: 3,
    channelKey: "aadf1f81-0c6e-46ce-9de4-b8020ca3998a",
    serviceBoards: ["Finance", "Finance1", "Aditya"],
    createdAt: "2026-09-18",
  },
  {
    id: "ch-4",
    channelName: "lead-leads",
    serviceBoardCount: 5,
    channelKey: "8cc92962-c2ea-4667-b061-1aa43a95530c",
    serviceBoards: ["Finance", "RealEstate 1", "Courses-UG", "MBBS Abroad", "Finance1"],
    createdAt: "2026-09-22",
  },
  {
    id: "ch-5",
    channelName: "UG Courses Channel",
    serviceBoardCount: 5,
    channelKey: "14554c38-4c53-4934-bcbf-2b3cbc08d36c",
    serviceBoards: ["Courses-UG", "MBBS Abroad", "Finance", "RealEstate 1", "Aditya"],
    createdAt: "2026-09-25",
  },
  {
    id: "ch-6",
    channelName: "MBBS Channel",
    serviceBoardCount: 1,
    channelKey: "e3b9fc4c-8532-463a-b0c7-b78bdc26903c",
    serviceBoards: ["MBBS Abroad"],
    createdAt: "2026-10-02",
  },
  {
    id: "ch-7",
    channelName: "Lead Create - Career Counselling Cell",
    serviceBoardCount: 1,
    channelKey: "155c65ec-bd6d-4f00-a1a2-809d3d0813e6",
    serviceBoards: ["Finance"],
    createdAt: "2026-10-10",
  },
];

// Full available service boards matching Screenshot 2 dropdown & system boards
export const AVAILABLE_SERVICE_BOARDS: AvailableBoard[] = [
  { id: "sb-1", name: "Finance", category: "Finance", agents: 4 },
  { id: "sb-2", name: "RealEstate 1", category: "Property", agents: 3 },
  { id: "sb-3", name: "Courses-UG", category: "Education", agents: 6 },
  { id: "sb-4", name: "MBBS Abroad", category: "Medical", agents: 2 },
  { id: "sb-5", name: "Finance1", category: "Finance", agents: 3 },
  { id: "sb-6", name: "Aditya", category: "Operations", agents: 5 },
  { id: "sb-7", name: "SnowShine InfoTech", category: "IT Services", agents: 3 },
  { id: "sb-8", name: "Solven Technologies", category: "Education", agents: 3 },
  { id: "sb-9", name: "AI Indian Startup", category: "Incubation", agents: 12 },
  { id: "sb-10", name: "Surendra Singh", category: "Admissions", agents: 3 },
  { id: "sb-11", name: "Manu Maharaj", category: "Counseling", agents: 2 },
  { id: "sb-12", name: "Kanishk Infotech", category: "Education", agents: 3 },
  { id: "sb-13", name: "cloud service", category: "Infrastructure", agents: 4 },
  { id: "sb-14", name: "mast service board", category: "Education", agents: 2 },
];
