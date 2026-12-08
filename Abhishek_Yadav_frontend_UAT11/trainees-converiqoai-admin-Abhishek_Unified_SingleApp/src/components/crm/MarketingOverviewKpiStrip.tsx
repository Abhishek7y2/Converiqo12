'use client';

import React from 'react';
import { MetricTile } from '@/components/enterprise';

export type MarketingOverviewKpis = {
  total?: number;
  active?: number;
  running?: number;
  voice?: number;
  whatsapp?: number;
  email?: number;
  paused?: number;
  scheduled?: number;
  failed?: number;
  users_total?: number;
  users_promoted?: number;
  segments_reachable?: number;
  outreach_sent?: number;
  outreach_delivered?: number;
  responded?: number;
  qualified?: number;
  response_rate?: number;
  audience_targeted?: number;
};

function fmt(n: number | undefined | null): string {
  if (n == null || !Number.isFinite(Number(n))) return '0';
  return Math.trunc(Number(n)).toLocaleString('en-US');
}

function fmtRate(n: number | undefined | null): string {
  if (n == null || !Number.isFinite(Number(n))) return '0%';
  const v = Number(n);
  return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}%`;
}

/** Channel mix + ops status (paused / scheduled / failed) for CXO Channel distribution tile. */
function channelDistributionLabel(k: MarketingOverviewKpis): string {
  const v = Number(k.voice || 0);
  const w = Number(k.whatsapp || 0);
  const e = Number(k.email || 0);
  const paused = Number(k.paused || 0);
  const scheduled = Number(k.scheduled || 0);
  const failed = Number(k.failed || 0);

  const channelParts = [
    v ? `Voice ${v}` : null,
    w ? `WhatsApp ${w}` : null,
    e ? `Email ${e}` : null,
  ].filter(Boolean);

  const statusParts = [
    `Paused ${paused}`,
    `Scheduled ${scheduled}`,
    `Failed ${failed}`,
  ];

  if (!channelParts.length && Number(k.total || 0) <= 0) {
    return `Paused ${paused} · Scheduled ${scheduled} · Failed ${failed}`;
  }

  const channels = channelParts.length
    ? channelParts.join(' · ')
    : 'No channels yet';
  return `${channels} · ${statusParts.join(' · ')}`;
}

/**
 * CEO MetricTile strip for Marketing Automation landing (Campaigns tab).
 * Enterprise funnel order: audience → outreach → response → qualified → ops → mix.
 * DS MetricTile + ui-metric ink — no ad-hoc accent skins.
 */
export default function MarketingOverviewKpiStrip({
  kpis,
  loading = false,
  className = '',
}: {
  kpis: MarketingOverviewKpis;
  loading?: boolean;
  className?: string;
}) {
  const active = Number(kpis.active ?? kpis.running ?? 0);
  const audience = Number(
    kpis.segments_reachable || kpis.users_total || kpis.audience_targeted || 0
  );
  const outreach = Number(kpis.outreach_sent || kpis.outreach_delivered || 0);
  const promoted = Number(kpis.qualified ?? kpis.users_promoted ?? 0);

  return (
    <div
      className={[
        'grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6',
        className,
      ].join(' ')}
    >
      <MetricTile
        label="Addressable audience"
        unit="Reachable contacts"
        value={fmt(audience)}
        loading={loading}
        href="/crm-leads"
        reportLabel="View users"
      />
      <MetricTile
        label="Total outreach"
        unit="Sent & dialed"
        value={fmt(outreach)}
        loading={loading}
      />
      <MetricTile
        label="Response rate"
        unit="Replies vs delivered"
        value={fmtRate(kpis.response_rate)}
        loading={loading}
      />
      <MetricTile
        label="Qualified leads"
        unit="Promoted to CRM"
        value={fmt(promoted)}
        loading={loading}
      />
      <MetricTile
        label="Active campaigns"
        unit="Running now"
        value={fmt(active)}
        loading={loading}
      />
      <MetricTile
        label="Channel distribution"
        unit={channelDistributionLabel(kpis)}
        value={fmt(Number(kpis.total || 0))}
        loading={loading}
      />
    </div>
  );
}
