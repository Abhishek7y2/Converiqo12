'use client';

import React, { useMemo } from 'react';
import ModuleBar, { type ModuleBarTab } from '@/layout/ModuleBar';
import { useRouteProtection } from '@/hooks/useRouteProtection';

/** Canonical Marketing Automation tabs (CEO order). Hrefs unchanged for RBAC. */
export const MARKETING_AUTOMATION_TABS: ModuleBarTab[] = [
  { name: 'Campaigns', href: '/crm-campaigns' },
  { name: 'Campaign Users', href: '/crm-campaign-users' },
  { name: 'Segments', href: '/crm-segments' },
  { name: 'Templates', href: '/crm-email-templates' },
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

export default function MarketingNavigationTabs({
  className = '',
}: {
  className?: string;
}) {
  const { accessibleRoutes } = useRouteProtection();

  const tabs = useMemo(() => {
    const permitted = MARKETING_AUTOMATION_TABS.filter((tab) =>
      isRouteAccessible(tab.href, accessibleRoutes)
    );
    // While routes are loading / empty, still show canonical tabs so the header is stable.
    return permitted.length > 0 ? permitted : MARKETING_AUTOMATION_TABS;
  }, [accessibleRoutes]);

  return (
    <ModuleBar
      className={['sticky top-0 z-20', className].filter(Boolean).join(' ')}
      moduleName="Marketing"
      tabs={tabs}
      ariaLabel="Marketing Automation Tabs"
    />
  );
}
