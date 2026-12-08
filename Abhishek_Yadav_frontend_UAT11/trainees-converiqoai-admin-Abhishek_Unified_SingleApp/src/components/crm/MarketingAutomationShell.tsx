'use client';

import React, { type ReactNode } from 'react';
import {
  EnterprisePageHeader,
} from '@/components/enterprise';
import type { RecordType } from '@/components/ui/chip/Chip';
import MarketingNavigationTabs from '@/components/crm/MarketingNavigationTabs';

export type MarketingAutomationShellProps = {
  /** Page title under the Marketing Automation eyebrow */
  title: ReactNode;
  recordIcon?: ReactNode;
  recordType?: RecordType;
  actions?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Canonical Marketing Automation list layout (matches Lead Management):
 * EnterprisePageHeader → sticky ModuleBar tabs → page body.
 * Use on list pages only — omit on /new and /[id] workspaces.
 */
export default function MarketingAutomationShell({
  title,
  recordIcon,
  recordType = 'dashboard',
  actions,
  meta,
  children,
  className = '',
}: MarketingAutomationShellProps) {
  return (
    <div
      className={[
        'relative min-h-0 w-full min-w-0 max-w-full overflow-x-hidden',
        'bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-gray-900',
        className,
      ].join(' ')}
    >
      <EnterprisePageHeader
        eyebrow="Marketing Automation"
        title={title}
        recordType={recordType}
        recordIcon={recordIcon}
        meta={meta}
        className="w-full min-w-0 max-w-full mb-3"
        actions={actions}
      />
      <MarketingNavigationTabs className="mb-3 -mx-2 sm:-mx-3" />
      <div className="w-full min-w-0 max-w-full space-y-3">{children}</div>
    </div>
  );
}
