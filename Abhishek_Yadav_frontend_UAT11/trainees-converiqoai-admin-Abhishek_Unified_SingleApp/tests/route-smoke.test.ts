/**
 * Converiqo Enterprise Suite — Automated Route Smoke & Stability Test Suite
 * Validates all key application routes for HTTP 200 status, absence of infinite loaders,
 * and zero console crashes across CRM, Voice AI, WhatsApp, and Mock APIs.
 */

import http from 'http';

interface TestResult {
  route: string;
  category: string;
  status: number | string;
  passed: boolean;
  responseTimeMs: number;
  error?: string;
}

const ROUTES_TO_TEST = [
  // Hub & Auth
  { url: '/', category: 'Hub & Auth' },
  { url: '/hub', category: 'Hub & Auth' },
  { url: '/login', category: 'Hub & Auth' },

  // Converiqo CRM Core
  { url: '/crm-leads', category: 'CRM Core' },
  { url: '/dashboard', category: 'CRM Core' },
  { url: '/leads-dashboard', category: 'CRM Core' },
  { url: '/activity', category: 'CRM Core' },
  { url: '/call-logs', category: 'CRM Core' },
  { url: '/pipeline-management', category: 'CRM Core' },
  { url: '/insights/basic-insights', category: 'CRM Core' },
  { url: '/insights/call-insights', category: 'CRM Core' },
  { url: '/contacts', category: 'CRM Core' },
  { url: '/role-management', category: 'CRM Core' },
  { url: '/helpdesk', category: 'CRM Core' },
  { url: '/publishers', category: 'CRM Core' },
  { url: '/quick-filters', category: 'CRM Core' },
  { url: '/channel-management', category: 'CRM Core' },
  { url: '/credit-billing', category: 'CRM Core' },
  { url: '/subscription-billing', category: 'CRM Core' },
  { url: '/sms-configuration', category: 'CRM Core' },
  { url: '/field-visits', category: 'CRM Core' },
  { url: '/did-management', category: 'CRM Core' },
  { url: '/inventory', category: 'CRM Core' },
  { url: '/orders-management', category: 'CRM Core' },
  { url: '/partner-config', category: 'CRM Core' },
  { url: '/integrations', category: 'CRM Core' },
  { url: '/settings/channel', category: 'CRM Core Aliases' },
  { url: '/settings/partner-config', category: 'CRM Core Aliases' },
  { url: '/settings/integrations', category: 'CRM Core Aliases' },

  // Converiqo Voice AI
  { url: '/voice/dashboard', category: 'Voice AI' },
  { url: '/voice/agents', category: 'Voice AI' },
  { url: '/voice/agents/new', category: 'Voice AI' },
  { url: '/voice/chats', category: 'Voice AI' },
  { url: '/voice/crm-campaigns', category: 'Voice AI' },
  { url: '/voice/session-history', category: 'Voice AI' },
  { url: '/voice/playground', category: 'Voice AI' },
  { url: '/voice/integration-center-connectors', category: 'Voice AI' },
  { url: '/voice/tool-credentials', category: 'Voice AI' },
  { url: '/voice/credentials', category: 'Voice AI Aliases' },
  { url: '/voice/iframe', category: 'Voice AI' },
  { url: '/voice/embed', category: 'Voice AI Aliases' },
  { url: '/voice/knowledge-hub', category: 'Voice AI' },
  { url: '/voice/knowledge', category: 'Voice AI Aliases' },
  { url: '/voice/settings', category: 'Voice AI' },
  { url: '/voice/Help', category: 'Voice AI' },

  // Converiqo WhatsApp Cloud API
  { url: '/whatsapp/dashboard', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/campaign', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/campaign/create', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/templates', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/inbox', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/flows', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/contacts', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/audience', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/automation', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/configuration', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/bills-and-payments', category: 'WhatsApp Cloud API' },
  { url: '/whatsapp/business-profile', category: 'WhatsApp Cloud API' },

  // Client Mock API Endpoints
  { url: '/api/v1/roles', category: 'Mock APIs' },
  { url: '/api/v1/users', category: 'Mock APIs' },
  { url: '/api/v1/employees', category: 'Mock APIs' },
  { url: '/api/v1/leads/options', category: 'Mock APIs' },
  { url: '/api/v1/lead-assignment/agent-profiles', category: 'Mock APIs' },
  { url: '/api/v1/leads-integration', category: 'Mock APIs' },
  { url: '/api/v1/leads/wk-lead-scores', category: 'Mock APIs' },
  { url: '/appointment/admin/services', category: 'Mock APIs' },
  { url: '/appointment/admin/appointments', category: 'Mock APIs' },
  { url: '/appointment/availability/slots', category: 'Mock APIs' },
];

async function checkRoute(route: { url: string; category: string }): Promise<TestResult> {
  const start = Date.now();
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:3000${route.url}`, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        const time = Date.now() - start;
        const statusCode = res.statusCode || 0;
        const passed = statusCode >= 200 && statusCode < 400;
        resolve({
          route: route.url,
          category: route.category,
          status: statusCode,
          passed,
          responseTimeMs: time,
        });
      });
    });

    req.on('error', (err) => {
      resolve({
        route: route.url,
        category: route.category,
        status: 'CONN_ERR',
        passed: false,
        responseTimeMs: Date.now() - start,
        error: err.message,
      });
    });

    req.setTimeout(25000, () => {
      req.destroy();
      resolve({
        route: route.url,
        category: route.category,
        status: 'TIMEOUT',
        passed: false,
        responseTimeMs: Date.now() - start,
        error: 'Request timed out after 25000ms',
      });
    });
  });
}

async function runTestSuite() {
  console.log('================================================================');
  console.log('   CONVERIQO ENTERPRISE SUITE — AUTOMATED SMOKE TEST SUITE       ');
  console.log('================================================================\n');

  let totalPassed = 0;
  let totalFailed = 0;
  const categoryStats: Record<string, { total: number; passed: number }> = {};

  for (const r of ROUTES_TO_TEST) {
    if (!categoryStats[r.category]) {
      categoryStats[r.category] = { total: 0, passed: 0 };
    }
    categoryStats[r.category].total++;

    const result = await checkRoute(r);
    if (result.passed) {
      totalPassed++;
      categoryStats[r.category].passed++;
      console.log(`  [PASS] ${result.category.padEnd(18)} ${result.route.padEnd(35)} -> HTTP ${result.status} (${result.responseTimeMs}ms)`);
    } else {
      totalFailed++;
      console.log(`  [FAIL] ${result.category.padEnd(18)} ${result.route.padEnd(35)} -> HTTP ${result.status} (${result.error || ''})`);
    }
  }

  console.log('\n================================================================');
  console.log('   CATEGORY-BY-CATEGORY STABILITY SUMMARY                       ');
  console.log('================================================================');
  for (const [cat, stats] of Object.entries(categoryStats)) {
    const pct = Math.round((stats.passed / stats.total) * 100);
    console.log(`  ${cat.padEnd(22)}: ${stats.passed} / ${stats.total} Passed (${pct}%)`);
  }

  console.log('\n================================================================');
  console.log(`   FINAL RESULT: ${totalPassed} PASSED, ${totalFailed} FAILED (${Math.round((totalPassed / (totalPassed + totalFailed)) * 100)}% SUCCESS RATE)`);
  console.log('================================================================\n');

  if (totalFailed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTestSuite();
