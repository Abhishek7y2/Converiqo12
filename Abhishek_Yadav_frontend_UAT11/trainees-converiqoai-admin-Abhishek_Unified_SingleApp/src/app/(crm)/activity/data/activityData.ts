export interface ActivityLogItem {
  id: string;
  type: "call" | "meeting";
  iconType: "call-outgoing" | "call-incoming" | "call-missed" | "meeting";
  createdDate: string;
  createdTime: string;
  leadName: string;
  leadId: string;
  phone?: string;
  performedBy: string;
  createdBy: string;
  callStatus: "Connected" | "Missed" | "No Answer" | "Not Connected" | "N/A";
  callType: "Outgoing" | "OUTBOUND" | "Incoming" | "MEETING" | "INBOUND";
  meetingType: "N/A" | "GOOGLE MEET" | "ZOOM" | "Microsoft Teams" | "In-Person";
  duration: number; // in seconds
  talkTime: number; // in seconds
  scheduleTime: string; // e.g. "Start: 23/09/2026 12:00 AM\nEnd: 23/09/2026 04:10 PM" or "N/A"
  method: "Manual Entry" | "Manual Entry (Web)" | "Cloud Dialer" | "Tata Teleservices IVR";
  recordingUrl?: string | null;
  recordingDuration?: number; // duration in seconds for audio player
  attachment?: {
    name: string;
    type: "pdf" | "transcript" | "summary" | "notes";
    fileSize?: string;
    content?: string;
  } | null;
  didNumber?: string;
  agentNumber?: string;
  hangupCause?: string;
  hangupBy?: string;
}

// Exact dataset constructed from user's provided CSV + Maglo Activity screenshots
export const INITIAL_ACTIVITY_LOGS: ActivityLogItem[] = [
  {
    id: "1454232",
    type: "meeting",
    iconType: "meeting",
    createdDate: "01/10/2026",
    createdTime: "01:44 AM",
    leadName: "",
    leadId: "1454232",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "N/A",
    callType: "MEETING",
    meetingType: "GOOGLE MEET",
    duration: 0,
    talkTime: 0,
    scheduleTime: "End: 01/10/2026 01:43 AM",
    method: "Manual Entry (Web)",
    recordingUrl: null,
    recordingDuration: 0,
    attachment: null,
  },
  {
    id: "1454224",
    type: "call",
    iconType: "call-outgoing",
    createdDate: "01/10/2026",
    createdTime: "01:02 AM",
    leadName: "Books",
    leadId: "1454224",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "Connected",
    callType: "Outgoing",
    meetingType: "N/A",
    duration: 0,
    talkTime: 0,
    scheduleTime: "N/A",
    method: "Manual Entry",
    recordingUrl: "/recording.mp3",
    recordingDuration: 24,
    attachment: {
      name: "Books Requirements Summary.pdf",
      type: "pdf",
      fileSize: "680 KB",
      content: "Call notes regarding book catalog digitization and supply order.",
    },
  },
  {
    id: "1424759",
    type: "meeting",
    iconType: "meeting",
    createdDate: "23/09/2026",
    createdTime: "04:10 PM",
    leadName: "Arya Singhania",
    leadId: "1424759",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "N/A",
    callType: "MEETING",
    meetingType: "GOOGLE MEET",
    duration: 0,
    talkTime: 0,
    scheduleTime: "Start: 23/09/2026 12:00 AM\nEnd: 23/09/2026 04:10 PM",
    method: "Manual Entry (Web)",
    recordingUrl: "/recording.mp3",
    recordingDuration: 42,
    attachment: {
      name: "Google Meet Minutes & Client Scope.pdf",
      type: "pdf",
      fileSize: "1.2 MB",
      content: "Discussion regarding omnichannel AI voice bot rollout for education lead pipeline.",
    },
  },
  {
    id: "1425493",
    type: "call",
    iconType: "call-outgoing",
    createdDate: "22/09/2026",
    createdTime: "03:41 AM",
    leadName: "Raju gentleman",
    leadId: "1425493",
    phone: "+917676787877",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "Connected",
    callType: "OUTBOUND",
    meetingType: "N/A",
    duration: 0,
    talkTime: 0,
    scheduleTime: "N/A",
    method: "Manual Entry (Web)",
    recordingUrl: null,
    recordingDuration: 0,
    attachment: null,
  },
  {
    id: "1419116",
    type: "call",
    iconType: "call-outgoing",
    createdDate: "18/09/2026",
    createdTime: "02:30 PM",
    leadName: "Yogesh Mehra",
    leadId: "1419116",
    phone: "+9*******6564",
    performedBy: "Arya Jha",
    createdBy: "Arya Jha",
    callStatus: "No Answer",
    callType: "OUTBOUND",
    meetingType: "N/A",
    duration: 0,
    talkTime: 0,
    scheduleTime: "N/A",
    method: "Manual Entry (Web)",
    recordingUrl: null,
    recordingDuration: 0,
    attachment: null,
  },
  {
    id: "1419115",
    type: "call",
    iconType: "call-outgoing",
    createdDate: "18/09/2026",
    createdTime: "02:28 PM",
    leadName: "Yogesh Mehra",
    leadId: "1419116",
    phone: "+9*******6564",
    performedBy: "Arya Jha",
    createdBy: "Arya Jha",
    callStatus: "Connected",
    callType: "OUTBOUND",
    meetingType: "N/A",
    duration: 0,
    talkTime: 0,
    scheduleTime: "N/A",
    method: "Manual Entry (Web)",
    recordingUrl: null,
    recordingDuration: 0,
    attachment: null,
  },
  // Exact 4 rows matching Screenshot 3
  {
    id: "1468901",
    type: "meeting",
    iconType: "meeting",
    createdDate: "21/10/2026",
    createdTime: "12:00 AM",
    leadName: "Enterprise Solutions",
    leadId: "1468901",
    phone: "+91 98450 11982",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "N/A",
    callType: "MEETING",
    meetingType: "ZOOM",
    duration: 0,
    talkTime: 0,
    scheduleTime: "Start: 21/10/2026 12:00 AM\nEnd: 22/10/2026 01:52 PM",
    method: "Manual Entry",
    recordingUrl: "/recording.mp3",
    recordingDuration: 55,
    attachment: {
      name: "Zoom Contract Agreement.pdf",
      type: "pdf",
      fileSize: "2.4 MB",
      content: "Enterprise agreement draft discussed for 50-seat AI Copilot deployment.",
    },
  },
  {
    id: "1468902",
    type: "call",
    iconType: "call-outgoing",
    createdDate: "20/10/2026",
    createdTime: "11:30 AM",
    leadName: "Astra Finance Corp",
    leadId: "1468902",
    phone: "+91 97112 88472",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "Connected",
    callType: "Outgoing",
    meetingType: "N/A",
    duration: 0,
    talkTime: 0,
    scheduleTime: "N/A",
    method: "Manual Entry",
    recordingUrl: "/recording.mp3",
    recordingDuration: 28,
    attachment: {
      name: "Financial Verification Report.pdf",
      type: "pdf",
      fileSize: "880 KB",
      content: "Financial eligibility check passed with credit score 780.",
    },
  },
  {
    id: "1468903",
    type: "call",
    iconType: "call-outgoing",
    createdDate: "19/10/2026",
    createdTime: "04:15 PM",
    leadName: "Kavleen Sodhi",
    leadId: "1468903",
    phone: "+91 98110 22314",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "Connected",
    callType: "Outgoing",
    meetingType: "N/A",
    duration: 0,
    talkTime: 0,
    scheduleTime: "N/A",
    method: "Manual Entry",
    recordingUrl: null,
    recordingDuration: 0,
    attachment: {
      name: "Harbourline Logistics Scope.pdf",
      type: "pdf",
      fileSize: "1.8 MB",
      content: "Requirements sheet for supply chain inventory synchronization.",
    },
  },
  {
    id: "1468904",
    type: "call",
    iconType: "call-outgoing",
    createdDate: "19/10/2026",
    createdTime: "02:20 PM",
    leadName: "Ranbir Thakral",
    leadId: "1468904",
    phone: "+91 98450 11982",
    performedBy: "Charles Hamilton",
    createdBy: "Charles Hamilton",
    callStatus: "Connected",
    callType: "Outgoing",
    meetingType: "N/A",
    duration: 0,
    talkTime: 0,
    scheduleTime: "N/A",
    method: "Manual Entry",
    recordingUrl: null,
    recordingDuration: 0,
    attachment: {
      name: "Vantara Clinics NDA.pdf",
      type: "pdf",
      fileSize: "512 KB",
      content: "Executed NDA for telemedicine integration.",
    },
  },
  // Additional realistic entries to fulfill the complete 96 records
  ...Array.from({ length: 83 }, (_, i) => {
    const idx = i + 14;
    const leads = [
      { name: "Apex Retail Solutions", phone: "+91 98221 00192" },
      { name: "Beacon Health Partners", phone: "+91 99104 55102" },
      { name: "Crestview Media", phone: "+91 97182 99182" },
      { name: "Devtronics Labs", phone: "+91 98101 22394" },
      { name: "Evergreen Logistics", phone: "+91 96500 88219" },
      { name: "Frontier Edtech", phone: "+91 98711 44321" },
      { name: "Zenith Capital Advisors", phone: "+91 98118 77654" },
    ];
    const agents = ["Charles Hamilton", "Arya Jha", "Tarun Bhagat", "Meherunissa Qadri"];
    const callStatuses: ("Connected" | "Missed" | "No Answer" | "Not Connected")[] = [
      "Connected",
      "Connected",
      "No Answer",
      "Missed",
      "Connected",
      "Not Connected",
    ];
    const methods: ("Manual Entry" | "Manual Entry (Web)" | "Cloud Dialer")[] = [
      "Manual Entry (Web)",
      "Manual Entry",
      "Cloud Dialer",
    ];

    const leadObj = leads[i % leads.length];
    const agent = agents[i % agents.length];
    const status = callStatuses[i % callStatuses.length];
    const hasRecording = i % 3 !== 0;
    const hasAttachment = i % 4 === 0;
    const day = (18 - (i % 15)).toString().padStart(2, "0");
    const leadId = (1400000 + idx * 13).toString();

    return {
      id: leadId,
      type: (i % 6 === 0 ? "meeting" : "call") as "call" | "meeting",
      iconType: (i % 6 === 0 ? "meeting" : status === "Connected" ? "call-outgoing" : "call-missed") as "call-outgoing" | "call-incoming" | "call-missed" | "meeting",
      createdDate: `${day}/09/2026`,
      createdTime: `${((i * 3 + 9) % 12 || 12).toString().padStart(2, "0")}:${((i * 17) % 60).toString().padStart(2, "0")} ${i % 2 === 0 ? "AM" : "PM"}`,
      leadName: `${leadObj.name} #${idx}`,
      leadId,
      phone: leadObj.phone,
      performedBy: agent,
      createdBy: agent,
      callStatus: (i % 6 === 0 ? "N/A" : status) as "Connected" | "Missed" | "No Answer" | "Not Connected" | "N/A",
      callType: (i % 6 === 0 ? "MEETING" : i % 2 === 0 ? "OUTBOUND" : "Outgoing") as "Outgoing" | "OUTBOUND" | "Incoming" | "MEETING" | "INBOUND",
      meetingType: (i % 6 === 0 ? (i % 2 === 0 ? "GOOGLE MEET" : "ZOOM") : "N/A") as "N/A" | "GOOGLE MEET" | "ZOOM" | "Microsoft Teams" | "In-Person",
      duration: status === "Connected" ? (i * 23) % 180 + 10 : 0,
      talkTime: status === "Connected" ? (i * 20) % 150 : 0,
      scheduleTime: i % 6 === 0 ? `Start: ${day}/09/2026 10:00 AM\nEnd: ${day}/09/2026 11:30 AM` : "N/A",
      method: methods[i % methods.length],
      recordingUrl: hasRecording ? `https://cloudphone.tatateleservices.com/file/recording?callId=REC-${leadId}` : null,
      recordingDuration: hasRecording ? (i * 7) % 50 + 10 : 0,
      attachment: hasAttachment
        ? {
            name: `${leadObj.name} Verification.pdf`,
            type: "pdf" as const,
            fileSize: "1.4 MB",
            content: `Verification details and call summary for ${leadObj.name}.`,
          }
        : null,
      didNumber: "917965802931",
      agentNumber: "919336111456",
    };
  }),
];
