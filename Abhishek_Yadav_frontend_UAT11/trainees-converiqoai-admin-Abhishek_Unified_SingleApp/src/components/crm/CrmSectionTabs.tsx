"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  Activity,
  Building2,
  Users2,
  Columns3,
  CreditCard,
  CheckSquare,
  MapPin,
  PhoneCall,
  Zap,
  RotateCw,
  FileBarChart,
} from "lucide-react";

export interface CrmTabItem {
  id: string;
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CRM_SECTION_TABS: CrmTabItem[] = [
  { id: "leads", name: "Leads", href: "/crm-leads", icon: Activity },
  { id: "call-logs", name: "Call Logs", href: "/call-logs", icon: PhoneCall },
  { id: "activity", name: "Activity", href: "/activity", icon: Zap },
  { id: "automation", name: "Automation", href: "/automation", icon: RotateCw },
  { id: "pipeline", name: "Pipeline", href: "/pipeline-management", icon: Columns3 },
  { id: "follow-up", name: "Follow-up", href: "/followup", icon: CalendarClock },
  { id: "task", name: "Tasks", href: "/task-management", icon: CheckSquare },
  { id: "field-visits", name: "Field Visits", href: "/field-visits", icon: MapPin },
  { id: "calendar", name: "Calendar", href: "/appointment", icon: CalendarClock },
  { id: "contacts", name: "Contacts", href: "/contacts", icon: Users2 },
  { id: "organizations", name: "Organisation Accounts", href: "/organizations", icon: Building2 },
  { id: "inventory", name: "Logistics", href: "/inventory", icon: Building2 },
  { id: "finance", name: "Finance", href: "/invoice", icon: CreditCard },
  { id: "reports", name: "Reports", href: "/insights", icon: FileBarChart },
];

export default function CrmSectionTabs({ activeTab }: { activeTab?: string }) {
  const pathname = usePathname();

  return (
    <div className="w-full overflow-x-auto pb-1 mb-3">
      <nav
        aria-label="CRM Sections"
        className="flex items-center gap-1 min-w-max p-1 bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]"
      >
        {CRM_SECTION_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            activeTab === tab.id ||
            pathname === tab.href ||
            (tab.id === "follow-up" && (pathname.startsWith("/appointment") || pathname.startsWith("/followup"))) ||
            (tab.id === "task" && pathname.startsWith("/task-management")) ||
            (tab.id === "field-visits" && pathname.startsWith("/field-visits")) ||
            (tab.id === "contacts" && pathname.startsWith("/contacts")) ||
            (tab.id === "call-logs" && pathname.startsWith("/call-logs")) ||
            (tab.id === "activity" && pathname.startsWith("/activity")) ||
            (tab.id === "automation" && pathname.startsWith("/automation")) ||
            (tab.id === "reports" && pathname.startsWith("/reports")) ||
            (tab.id === "organizations" && (pathname.startsWith("/organisation") || pathname.startsWith("/organizations")));

          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={[
                "h-8 px-3 rounded-[var(--radius-sm,2px)] text-xs font-semibold inline-flex items-center gap-2 transition-all duration-150",
                isActive
                  ? "bg-white dark:bg-[#0E1C33] text-[#0B5FD3] dark:text-[#4C9BFF] shadow-xs"
                  : "text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)] dark:hover:text-white hover:bg-white/50 dark:hover:bg-[#0E1C33]/50",
              ].join(" ")}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#0B5FD3] dark:text-[#4C9BFF]" : "text-gray-400"}`} />
              <span>{tab.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

