export interface PlaceholderMapping {
  id: string;
  code: string; // e.g. "{{1}}"
  entityType: string; // "Lead" | "Workflow" | "Contact" | "Organization"
  section: string; // "Personal Details" | "Application Details"
  field: string; // "name" | "email"
}

export interface EmailTemplateRecord {
  id: string;
  name: string;
  subject: string;
  entityType: "Lead" | "Workflow" | "Contact" | "Organization";
  serviceBoards: number;
  createdAt: string;
  createdBy: string;
  recipient: string;
  updatedAt: string;
  htmlCode: string;
  placeholders?: PlaceholderMapping[];
}

export const DEFAULT_CREATE_HTML = `<!doctype html>
<html>
<head>
<style>
body { font-family: Arial, sans-serif; padding: 20px; }
h1 { color: #333; }
</style>
</head>
<body>
<h1>Hello 👋</h1>
<p>This is your email template preview.</p>
<div>You can edit the HTML code here for this.</div>
</body>
</html>`;

export const DEFAULT_UPDATE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Thank You for Applying</title>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0; padding:0; background-color:#f5f5f5; font-family:Arial, sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:20px;">
<tr>
<td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; background-color:#ffffff; border-radius:6px; padding:30px; box-shadow:0 1px 3px rgba(0,0,0,0.1);">
<tr>
<td>
<h2 style="margin-top:0; color:#333333;">Hello {{1}},</h2>
<p style="color:#444444; font-size:14px; line-height:1.6;">
Thank you for applying to the <strong>Career Counselling Cell</strong>.
</p>
<p style="color:#444444; font-size:14px; line-height:1.6;">
We have received your details and our team will get in touch with you shortly.
</p>
<p style="color:#444444; font-size:14px; line-height:1.6;">
If you have any questions, feel free to reply to this email.
</p>
<p style="color:#444444; font-size:14px; line-height:1.6; margin-bottom:0;">
Regards,<br>
<strong>Career Counselling Cell Team</strong>
</p>
</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;

export const INITIAL_EMAIL_TEMPLATES: EmailTemplateRecord[] = [
  {
    id: "1",
    name: "Intrested Lead",
    subject: "intrested Lead template 1",
    entityType: "Lead",
    serviceBoards: 2,
    createdAt: "05/01/2026 , 11:13 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "27/04/2026 , 03:20 PM",
    htmlCode: DEFAULT_UPDATE_HTML,
    placeholders: [
      {
        id: "1",
        code: "{{1}}",
        entityType: "Lead",
        section: "Personal Details",
        field: "name",
      },
    ],
  },
  {
    id: "2",
    name: "Thankyou For Applying",
    subject: "Thankyou For Applying",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "06/01/2026 , 03:37 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "06/01/2026 , 04:12 PM",
    htmlCode: DEFAULT_UPDATE_HTML,
    placeholders: [
      {
        id: "1",
        code: "{{1}}",
        entityType: "Lead",
        section: "Personal Details",
        field: "name",
      },
    ],
  },
  {
    id: "3",
    name: "Auto Follow Up CreationIn",
    subject: "Otp Test Email",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "06/01/2026 , 07:03 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "06/01/2026 , 07:03 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "4",
    name: "Republic Day Offer",
    subject: "Warm Wishes on Republic ...",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "07/01/2026 , 12:16 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "07/01/2026 , 02:40 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "5",
    name: "navneet test",
    subject: "crm",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "07/02/2026 , 01:47 PM",
    createdBy: "Prashant Abhishek (Inactive)",
    recipient: "Lead",
    updatedAt: "07/02/2026 , 01:47 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "6",
    name: "Lead template with counsel...",
    subject: "Checking up the lead",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "13/02/2026 , 01:16 AM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "13/02/2026 , 01:16 AM",
    htmlCode: DEFAULT_UPDATE_HTML,
  },
  {
    id: "7",
    name: "Welcome to Maglo",
    subject: "Welcome to Maglo",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "17/02/2026 , 03:41 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "17/02/2026 , 03:41 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "8",
    name: "Temp",
    subject: "Sample ABCD",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "12/03/2026 , 10:58 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "12/03/2026 , 10:58 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "9",
    name: "Janam Asthami Special Off...",
    subject: "Happy JanamAsthami",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "16/05/2026 , 01:44 PM",
    createdBy: "Prashant Abhishek (Inactive)",
    recipient: "Lead",
    updatedAt: "02/09/2026 , 11:20 AM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "10",
    name: "Arya Real Estate",
    subject: "Real Estate",
    entityType: "Lead",
    serviceBoards: 2,
    createdAt: "16/05/2026 , 01:46 PM",
    createdBy: "Prashant Abhishek (Inactive)",
    recipient: "Lead",
    updatedAt: "16/05/2026 , 01:46 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "11",
    name: "Lead age",
    subject: "lead age",
    entityType: "Lead",
    serviceBoards: 3,
    createdAt: "02/06/2026 , 05:03 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "02/06/2026 , 05:03 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "12",
    name: "Self_serve_test",
    subject: "Self_serve_test",
    entityType: "Workflow",
    serviceBoards: 1,
    createdAt: "04/07/2026 , 01:27 AM",
    createdBy: "Charles Hamilton",
    recipient: "Workflow",
    updatedAt: "04/07/2026 , 01:27 AM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "13",
    name: "Prashant Abhishek",
    subject: "Prashant Abhishek",
    entityType: "Workflow",
    serviceBoards: 1,
    createdAt: "10/08/2026 , 02:15 PM",
    createdBy: "Prashant Abhishek",
    recipient: "Workflow",
    updatedAt: "10/08/2026 , 02:15 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "14",
    name: "Q4 Customer Followup",
    subject: "Q4 Partnership Check-in",
    entityType: "Contact",
    serviceBoards: 1,
    createdAt: "15/08/2026 , 09:30 AM",
    createdBy: "Charles Hamilton",
    recipient: "Contact",
    updatedAt: "15/08/2026 , 09:30 AM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "15",
    name: "Enterprise Account Renewal",
    subject: "Your Upcoming Enterprise Renewal",
    entityType: "Organization",
    serviceBoards: 2,
    createdAt: "22/08/2026 , 11:45 AM",
    createdBy: "Charles Hamilton",
    recipient: "Organization",
    updatedAt: "22/08/2026 , 11:45 AM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "16",
    name: "Onboarding Welcome Flow",
    subject: "Getting Started with Maglo",
    entityType: "Workflow",
    serviceBoards: 1,
    createdAt: "01/09/2026 , 04:10 PM",
    createdBy: "Charles Hamilton",
    recipient: "Workflow",
    updatedAt: "01/09/2026 , 04:10 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "17",
    name: "Webinar Invitation Reminder",
    subject: "You're Invited: Maglo CRM 2.0 Walkthrough",
    entityType: "Lead",
    serviceBoards: 1,
    createdAt: "10/09/2026 , 02:20 PM",
    createdBy: "Charles Hamilton",
    recipient: "Lead",
    updatedAt: "10/09/2026 , 02:20 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "18",
    name: "Payment Confirmation Receipt",
    subject: "Receipt for Order #ORD-2026-992",
    entityType: "Contact",
    serviceBoards: 1,
    createdAt: "18/09/2026 , 06:15 PM",
    createdBy: "Charles Hamilton",
    recipient: "Contact",
    updatedAt: "18/09/2026 , 06:15 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "19",
    name: "Security Alert Verification",
    subject: "Action Required: Verify Account Access",
    entityType: "Workflow",
    serviceBoards: 1,
    createdAt: "25/09/2026 , 10:00 AM",
    createdBy: "Charles Hamilton",
    recipient: "Workflow",
    updatedAt: "25/09/2026 , 10:00 AM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
  {
    id: "20",
    name: "Holiday Schedule Notification",
    subject: "Maglo Support Holiday Hours",
    entityType: "Organization",
    serviceBoards: 1,
    createdAt: "05/10/2026 , 01:00 PM",
    createdBy: "Charles Hamilton",
    recipient: "Organization",
    updatedAt: "05/10/2026 , 01:00 PM",
    htmlCode: DEFAULT_CREATE_HTML,
  },
];

// Entity structure schema for cascading placeholder dropdowns
export const ENTITY_SCHEMA: Record<
  string,
  {
    sections: {
      name: string;
      fields: { key: string; label: string; previewValue: string }[];
    }[];
  }
> = {
  Lead: {
    sections: [
      {
        name: "Personal Details",
        fields: [
          { key: "name", label: "name", previewValue: "{{Name}}" },
          { key: "email", label: "email", previewValue: "raja@gmail.com" },
          { key: "phone", label: "phone", previewValue: "8096523147" },
          { key: "role", label: "role", previewValue: "Founder" },
          {
            key: "department",
            label: "department",
            previewValue: "Accounts & Bookkeeping",
          },
        ],
      },
      {
        name: "Application Details",
        fields: [
          { key: "status", label: "status", previewValue: "Application Started" },
          {
            key: "sub_status",
            label: "sub_status",
            previewValue: "Follow-Up Needed",
          },
          {
            key: "center",
            label: "center",
            previewValue: "Career Counselling Cell",
          },
        ],
      },
      {
        name: "Assigned Team",
        fields: [
          { key: "assignee", label: "assignee", previewValue: "Charles Hamilton" },
          { key: "team", label: "team", previewValue: "Enterprise Inbound" },
        ],
      },
    ],
  },
  Workflow: {
    sections: [
      {
        name: "Execution Details",
        fields: [
          { key: "flow_name", label: "flow_name", previewValue: "Lead Nurture Flow" },
          { key: "trigger", label: "trigger", previewValue: "On Form Submit" },
          { key: "status", label: "status", previewValue: "Active" },
        ],
      },
      {
        name: "User Details",
        fields: [
          { key: "username", label: "username", previewValue: "Abhishek" },
          { key: "user_email", label: "user_email", previewValue: "abhishek@maglo.ai" },
        ],
      },
    ],
  },
  Contact: {
    sections: [
      {
        name: "Personal Details",
        fields: [
          { key: "name", label: "name", previewValue: "Harshita Agarwal" },
          { key: "email", label: "email", previewValue: "raja@gmail.com" },
          { key: "phone", label: "phone", previewValue: "8096523147" },
        ],
      },
      {
        name: "Account Details",
        fields: [
          { key: "account_name", label: "account_name", previewValue: "Jaijai_organisation" },
          { key: "city", label: "city", previewValue: "Noida" },
        ],
      },
    ],
  },
  Organization: {
    sections: [
      {
        name: "Company Details",
        fields: [
          { key: "org_name", label: "org_name", previewValue: "Jaijai_organisation" },
          { key: "industry", label: "industry", previewValue: "Education" },
          { key: "gstin", label: "gstin", previewValue: "07AABCT2341Z1" },
        ],
      },
    ],
  },
};
