'use client';

import React, { useMemo } from 'react';
import ModuleBar, { type ModuleBarTab } from '@/layout/ModuleBar';
import { useRouteProtection } from '@/hooks/useRouteProtection';

/** Canonical Lead Management module tabs (sidebar order). Hrefs unchanged for RBAC. */
export const LEAD_MANAGEMENT_TABS: ModuleBarTab[] = [
  { name: 'Lead Management', href: '/crm-leads' },
  { name: 'Conversation History', href: '/session-history' },
  { name: 'Website Analytics', href: '/unified-session-analysis' },
  { name: 'Agent Profile', href: '/agent-profile' },
  { name: 'Live Chat Handoff', href: '/live-agent' },
  { name: 'CRM Configuration', href: '/crm-settings' },
  { name: 'Drip Marketing', href: '/crm-drip' },
  { name: 'Archived Leads', href: '/crm-trash' },
];

function normalizeRoute(route: string): string {
  if (!route) return '';
  const trimmed = route.trim();
  if (trimmed === '/') return '/';
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

function isRouteAccessible(href: string, accessibleRoutes: string[]): boolean {
  if (!accessibleRoutes?.length) return false;
  const target = normalizeRoute(href);
  return accessibleRoutes.some((route) => {
    const r = normalizeRoute(route);
    return r === target || r.startsWith(`${target}/`) || target.startsWith(`${r}/`);
  });
}

export default function LeadManagementNavigationTabs({
  className = '',
}: {
  className?: string;
}) {
  const { accessibleRoutes } = useRouteProtection();

  const tabs = useMemo(() => {
    const permitted = LEAD_MANAGEMENT_TABS.filter((tab) =>
      isRouteAccessible(tab.href, accessibleRoutes)
    );
    // While routes are loading / empty, still show canonical tabs so the header is stable.
    return permitted.length > 0 ? permitted : LEAD_MANAGEMENT_TABS;
  }, [accessibleRoutes]);

  return (
    <ModuleBar
      className={className}
      moduleName="Leads"
      tabs={tabs}
      ariaLabel="Lead Management Tabs"
    />
  );
}
