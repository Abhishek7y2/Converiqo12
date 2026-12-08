/**
 * Centralized Application Navigation & Routing Configuration
 * Single source of truth for the ORBIT Unified Enterprise Product Hub.
 */

export interface ConveriqoApplication {
  id: "crm" | "ai" | "whatsapp";
  name: string;
  category: string;
  description: string;
  visualIdentity: string;
  buttonText: string;
  developmentUrl: string;
  productionUrl: string;
  entryRoute: string;
  iconName: "users" | "sparkles" | "whatsapp";
}

export const APPLICATIONS: Record<"crm" | "ai" | "whatsapp", ConveriqoApplication> = {
  crm: {
    id: "crm",
    name: "ORBIT CRM",
    category: "Customer Relationship Management",
    description: "Manage leads, contacts, customers and sales pipelines.",
    visualIdentity: "#137BFF",
    buttonText: "Open CRM →",
    developmentUrl: "http://localhost:3000",
    productionUrl: process.env.NEXT_PUBLIC_CRM_URL || "https://crm.converiqo.ai",
    entryRoute: "/crm-leads",
    iconName: "users",
  },
  ai: {
    id: "ai",
    name: "ORBIT Intelligence",
    category: "AI Assistant & Automation",
    description: "Access AI chatbot, intelligent conversations and automation.",
    visualIdentity: "#3F4EDB",
    buttonText: "Open AI →",
    developmentUrl: "http://localhost:3000",
    productionUrl: process.env.NEXT_PUBLIC_AI_URL || "https://ai.converiqo.ai",
    entryRoute: "/voice/dashboard",
    iconName: "sparkles",
  },
  whatsapp: {
    id: "whatsapp",
    name: "ORBIT WhatsApp",
    category: "Business Communication Platform",
    description: "Manage WhatsApp conversations, templates, campaigns and engagement.",
    visualIdentity: "#08A69E",
    buttonText: "Open WhatsApp →",
    developmentUrl: "http://localhost:3000",
    productionUrl: process.env.NEXT_PUBLIC_WHATSAPP_URL || "https://whatsapp.converiqo.ai",
    entryRoute: "/whatsapp/dashboard",
    iconName: "whatsapp",
  },
};

/**
 * Resolves the actual navigation destination for an application.
 * All applications are now unified under a single Next.js architecture.
 */
export function getAppUrl(appId: "crm" | "ai" | "whatsapp"): string {
  const app = APPLICATIONS[appId];
  if (!app) return "/";
  return app.entryRoute;
}

export default APPLICATIONS;
