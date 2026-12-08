# Converiqo Enterprise Frontend — Unified Single-App Architecture

An enterprise-grade, consolidated Next.js 15 App Router platform uniting **Central Product Hub**, **Customer Relationship Management (CRM)**, **Autonomous AI Voice Telephony**, and **WhatsApp Business Cloud API** under **one unified codebase, one port, and one development server**.

---

## 1. Architecture Highlights

- **Architecture:** Consolidated Single-App Architecture (Next.js 15 + React 19 + TypeScript + Tailwind CSS).
- **Single Host & Port:** Everything runs simultaneously at **`http://localhost:3000`** through one single `npm run dev` command.
- **Zero-Breakage Navigation:**
  - **Central Product Hub (`/`):** Realistic 3D passenger airliner trajectory, porcelain baby robot with blinking eyes, enterprise gradient branding, and launch cards.
  - **Converiqo CRM (`/crm-leads`, `/contacts`, `/organizations`, `/pipeline-management`, etc.):** Enterprise sales pipelines, Kanban boards, contacts directory, and role permissions.
  - **WhatsApp Business API (`/whatsapp/*`):** Broadcast campaigns, live 2-way inbox console, Meta-approved template builder, and interactive flows.
  - **Autonomous Voice AI (`/voice/*`):** Outbound predictive dialer, Twilio SIP trunking status, real-time WebRTC playground, and diarized session recordings.
- **Persistent Hub Return Navigation:** Every sub-application header contains a persistent **`Hub ↗`** pill link that returns to the central gateway with a single click.

---

## 2. Unified Folder Structure

```
New Converico/
│
├── public/                            # Shared brand assets (logos, icons, favicons)
│   ├── converiqo-logo.png
│   ├── converiqo-logo-white.png
│   ├── converiqo-logo-dark.png
│   ├── converiqo-icon.png
│   └── favicon.ico
│
├── src/
│   ├── app/                           # Unified Next.js 15 App Router
│   │   ├── page.tsx                   # Central Product Hub (Landing Page '/')
│   │   │
│   │   ├── crm-leads/                 # CRM Leads Kanban, Tables & Thread Views
│   │   ├── contacts/                  # CRM Contacts directory & profiles
│   │   ├── organizations/             # CRM Accounts & corporate hierarchy
│   │   ├── pipeline-management/       # CRM Deal stages & pipeline analytics
│   │   ├── appointments/              # CRM Omnichannel scheduling & calendar
│   │   ├── call-logs/                 # CRM Telephony logs & activity tracking
│   │   ├── channel-management/        # CRM Lead source sync & attribution
│   │   ├── entity-journey/            # CRM Customer journey milestones
│   │   ├── user-management/           # CRM User administration & access
│   │   ├── settings/                  # CRM Workspace settings
│   │   │
│   │   ├── whatsapp/                  # WhatsApp Business Cloud API Suite
│   │   │   ├── layout.tsx             # Dedicated WhatsAppLayout wrapper
│   │   │   ├── dashboard/             # WhatsApp analytics, read receipts & delivery
│   │   │   ├── inbox/                 # Live 2-way conversation console
│   │   │   ├── campaign/              # Broadcast campaigns & scheduling
│   │   │   ├── templates/             # Meta-approved message template builder
│   │   │   ├── flows/                 # Interactive chatbot & flow logic
│   │   │   ├── contacts/              # WhatsApp subscriber directory
│   │   │   ├── audience/              # Segmented audience lists
│   │   │   ├── bills-and-payments/    # WhatsApp Pay & payment collection
│   │   │   ├── business-profile/      # WABA phone & business profile
│   │   │   ├── configuration/         # Meta app IDs & webhook settings
│   │   │   ├── upload-history/        # Contact batch CSV upload history
│   │   │   └── user-management/       # WhatsApp team agents & roles
│   │   │
│   │   └── voice/                     # Autonomous Voice AI Telephony Suite
│   │       ├── layout.tsx             # Dedicated VoiceLayout & VoiceSidebarProvider
│   │       ├── dashboard/             # Active trunks, call duration & KPIs
│   │       ├── agents/                # AI Agent voice profiles, prompts & LLMs
│   │       ├── crm-campaigns/         # Outbound predictive dialer campaigns
│   │       ├── session-history/       # Audio player & diarized transcripts
│   │       ├── playground/            # Real-time WebRTC microphone agent testing
│   │       ├── integration-center-connectors/ # Twilio, SIP trunks & connectors
│   │       ├── tools/                 # Function calling definitions & secrets
│   │       ├── knowledge-hub/         # Document upload & RAG retrieval
│   │       ├── settings/              # STT, TTS & telephony configuration
│   │       └── Help/                  # Documentation & guides
│   │
│   ├── components/                    # Domain-Isolated UI Components
│   │   ├── hub/                       # ConveriqoProductHub & 3D Airliner / Robot
│   │   ├── layout/                    # CRM Header, Sidebar & navigation
│   │   ├── whatsapp/                  # WhatsAppLayout & phone preview components
│   │   └── voice/                     # VoiceHeader, VoiceSidebar & audio player
│   │
│   ├── config/                        # Unified routing configuration (applications.config.ts)
│   ├── context/                       # Isolated context providers (CRM & Voice sidebars)
│   ├── features/                      # WhatsApp domain feature modules
│   ├── providers/                     # ThemeProvider & ClientLayout
│   ├── styles/                        # Design tokens & Tailwind CSS
│   └── types/                         # TypeScript interfaces (CRM, WhatsApp, Voice)
│
├── node_modules/                      # Unified dependency installation
├── .env.local                         # Development environment variables
├── .env.prod                          # Production environment variables
├── next.config.js                     # Unified Next.js webpack & SVG configuration
├── package.json                       # Unified package specifications & scripts
├── postcss.config.js                  # Tailwind CSS PostCSS plugin
├── tsconfig.json                      # Unified TypeScript compiler configuration
├── start-converiqo.bat                # Windows one-click desktop launcher
└── README.md                          # Master architecture & developer documentation
```

---

## 3. Quick Start & Execution

### Prerequisites
- Node.js `20.x` or `22.x`
- npm `10.x` or higher

### Launch Application (Development Mode)
Run from the workspace root:

```bash
npm run dev
```

Or double-click:
```bash
start-converiqo.bat
```

### URLs
- **Central Product Hub:** `http://localhost:3000/`
- **Converiqo CRM:** `http://localhost:3000/crm-leads`
- **WhatsApp Suite:** `http://localhost:3000/whatsapp/dashboard`
- **Voice AI Telephony:** `http://localhost:3000/voice/dashboard`

### Production Build
```bash
npm run build
```

### Start Production Server
```bash
npm run start
```
