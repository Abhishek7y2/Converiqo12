import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import bcrypt from 'bcryptjs';
import { prisma } from './database';

interface LoggerLike {
  info: (msg: string) => void;
  warn: (msg: string) => void;
  error: (err: unknown, msg?: string) => void;
}

const BOOTSTRAP_LOCK_ID = 948201;

function resolveBackendRoot(): string {
  const candidates = [
    path.resolve(__dirname, '../..'),
    process.cwd(),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'prisma', 'schema.prisma'))) {
      return dir;
    }
  }
  return process.cwd();
}

function runPrismaCli(args: string[], backendRoot: string): void {
  const prismaEntry = path.join(backendRoot, 'node_modules', 'prisma', 'build', 'index.js');
  if (fs.existsSync(prismaEntry)) {
    execFileSync(process.execPath, [prismaEntry, ...args], {
      cwd: backendRoot,
      stdio: 'inherit',
      env: process.env,
    });
    return;
  }

  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  execFileSync(npxCmd, ['prisma', ...args], {
    cwd: backendRoot,
    stdio: 'inherit',
    env: process.env,
  });
}

async function hasCoreTables(): Promise<boolean> {
  const probes = [
    'SELECT 1 FROM "tenants" LIMIT 1',
    'SELECT 1 FROM "users" LIMIT 1',
    'SELECT 1 FROM "leads" LIMIT 1',
    'SELECT 1 FROM "voice_agents" LIMIT 1',
    'SELECT 1 FROM "inbox_conversations" LIMIT 1',
    'SELECT 1 FROM "workflow_outbox" LIMIT 1',
    'SELECT 1 FROM "knowledge_index_jobs" LIMIT 1',
    'SELECT 1 FROM "knowledge_crawl_jobs" LIMIT 1',
    'SELECT 1 FROM "whatsapp_accounts" LIMIT 1',
    'SELECT 1 FROM "whatsapp_phone_numbers" LIMIT 1',
    'SELECT 1 FROM "whatsapp_conversations" LIMIT 1',
    'SELECT 1 FROM "whatsapp_messages" LIMIT 1',
    'SELECT 1 FROM "whatsapp_templates" LIMIT 1',
    'SELECT 1 FROM "whatsapp_campaigns" LIMIT 1',
    'SELECT 1 FROM "whatsapp_flows" LIMIT 1',
    'SELECT 1 FROM "provider_credentials" LIMIT 1',
  ];
  for (const sql of probes) {
    try {
      await prisma.$queryRawUnsafe(sql);
    } catch {
      return false;
    }
  }
  return true;
}

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inDollarBlock = false;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next2 = sql.slice(i, i + 2);

    if (!inSingleQuote && next2 === '$$') {
      inDollarBlock = !inDollarBlock;
      current += '$$';
      i++;
      continue;
    }

    if (!inDollarBlock && ch === "'") {
      inSingleQuote = !inSingleQuote;
      current += ch;
      continue;
    }

    if (!inDollarBlock && !inSingleQuote && ch === ';') {
      const trimmed = current.trim();
      if (trimmed.length > 0 && !trimmed.split('\n').every((l) => l.trim() === '' || l.trim().startsWith('--'))) {
        statements.push(trimmed);
      }
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail.length > 0 && !tail.split('\n').every((l) => l.trim() === '' || l.trim().startsWith('--'))) {
    statements.push(tail);
  }
  return statements;
}

async function applyMigrationsResiliently(backendRoot: string, log: LoggerLike): Promise<void> {
  const migrationsDir = path.join(backendRoot, 'prisma', 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    log.warn(`[Bootstrap] Migrations directory not found at ${migrationsDir}`);
    return;
  }

  const dirs = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const dir of dirs) {
    const sqlPath = path.join(migrationsDir, dir, 'migration.sql');
    if (!fs.existsSync(sqlPath)) continue;

    let rawSql = fs.readFileSync(sqlPath, 'utf8');
    // If pgvector is not available in staging Postgres, allow knowledge_chunks without vector(768)
    const statements = splitSqlStatements(rawSql);
    for (const stmt of statements) {
      try {
        await prisma.$executeRawUnsafe(stmt);
      } catch (err: any) {
        const msg = String(err?.message || '').toLowerCase();
        const code = String(err?.meta?.code || err?.code || '');

        // Ignore idempotent "already exists" errors
        if (
          code === '42P07' ||
          code === '42710' ||
          code === '42701' ||
          msg.includes('already exists')
        ) {
          continue;
        }

        // If pgvector extension is unavailable on staging DB, strip vector column/index and retry table creation
        if (
          msg.includes('extension "vector"') ||
          msg.includes('type "vector"') ||
          msg.includes('vector_cosine_ops')
        ) {
          if (/CREATE\s+TABLE\s+"knowledge_chunks"/i.test(stmt)) {
            const withoutVectorCol = stmt.replace(/^\s*"embedding"\s+vector\(\d+\)\s*,?\s*$/gim, '');
            await prisma.$executeRawUnsafe(withoutVectorCol).catch(() => {});
          }
          continue;
        }

        log.warn(`[Bootstrap] Non-fatal SQL notice in ${dir}: ${String(err?.message || err).slice(0, 180)}`);
      }
    }
  }
  await ensureKnowledgeIndexJobsTable(log);
  log.info('[Bootstrap] Resilient SQL migration pass completed.');
}

async function ensureKnowledgeIndexJobsTable(log: LoggerLike): Promise<void> {
  const statements = [
    `DO $$ BEGIN
       CREATE TYPE "KnowledgeIndexJobStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');
     EXCEPTION
       WHEN duplicate_object THEN NULL;
     END $$;`,
    `CREATE TABLE IF NOT EXISTS "knowledge_index_jobs" (
       "id" TEXT NOT NULL,
       "tenantId" TEXT NOT NULL,
       "documentId" TEXT NOT NULL,
       "status" "KnowledgeIndexJobStatus" NOT NULL DEFAULT 'PENDING',
       "attemptCount" INTEGER NOT NULL DEFAULT 0,
       "maxAttempts" INTEGER NOT NULL DEFAULT 5,
       "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
       "leaseToken" TEXT,
       "leaseExpiresAt" TIMESTAMP(3),
       "chunkOptions" JSONB,
       "lastError" TEXT,
       "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
       "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
       CONSTRAINT "knowledge_index_jobs_pkey" PRIMARY KEY ("id")
     );`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_index_jobs_documentId_key" ON "knowledge_index_jobs"("documentId");`,
    `CREATE INDEX IF NOT EXISTS "knowledge_index_jobs_status_availableAt_idx" ON "knowledge_index_jobs"("status", "availableAt");`,
    `CREATE INDEX IF NOT EXISTS "knowledge_index_jobs_status_leaseExpiresAt_idx" ON "knowledge_index_jobs"("status", "leaseExpiresAt");`,
    `DO $$ BEGIN
       ALTER TABLE "knowledge_index_jobs"
         ADD CONSTRAINT "knowledge_index_jobs_tenantId_fkey"
         FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
     EXCEPTION
       WHEN duplicate_object THEN NULL;
     END $$;`,
    `DO $$ BEGIN
       ALTER TABLE "knowledge_index_jobs"
         ADD CONSTRAINT "knowledge_index_jobs_documentId_fkey"
         FOREIGN KEY ("documentId") REFERENCES "knowledge_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
     EXCEPTION
       WHEN duplicate_object THEN NULL;
     END $$;`,
  ];

  for (const stmt of statements) {
    try {
      await prisma.$executeRawUnsafe(stmt);
    } catch (err: any) {
      log.warn(`[Bootstrap] Non-fatal notice ensuring knowledge_index_jobs: ${String(err?.message || err).slice(0, 180)}`);
    }
  }
}

async function ensureSeedData(log: LoggerLike): Promise<void> {
  // Fast check: skip seeding only if a tenant and all primary login accounts are valid
  const [existingTenant, existingAdmin, existingOps, existingSupport, existingAbhi1] = await Promise.all([
    prisma.tenant.findFirst({
      where: { OR: [{ slug: 'converiqo-technologies' }, { subdomain: 'app' }] },
    }).catch(() => null),
    prisma.user.findUnique({
      where: { email: 'abhishek.yadav@mobiloittegroup.com' },
      include: { memberships: true },
    }).catch(() => null),
    prisma.user.findUnique({
      where: { email: 'operations@converiqo.ai' },
      include: { memberships: true },
    }).catch(() => null),
    prisma.user.findUnique({
      where: { email: 'support@converiqo.ai' },
      include: { memberships: true },
    }).catch(() => null),
    prisma.user.findUnique({
      where: { email: 'abhi7y1@gmail.com' },
      include: { memberships: true },
    }).catch(() => null),
  ]);

  if (
    existingTenant &&
    existingAdmin?.isActive &&
    existingAdmin.memberships.length > 0 &&
    existingOps?.isActive &&
    existingOps.memberships.length > 0 &&
    existingSupport?.isActive &&
    existingSupport.memberships.length > 0 &&
    existingAbhi1?.isActive &&
    existingAbhi1.memberships.length > 0
  ) {
    // Existing seeded users already active; never overwrite passwords on restart.
    return;
  }

  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD;
  const seedUserPassword = process.env.SEED_USER_PASSWORD;
  const seedMemberPassword = process.env.SEED_MEMBER_PASSWORD;
  if (!seedAdminPassword || !seedUserPassword || !seedMemberPassword) {
    log.info('[Bootstrap] Skipping user seed (SEED_ADMIN_PASSWORD / SEED_USER_PASSWORD / SEED_MEMBER_PASSWORD not set).');
    return;
  }

  log.info('[Bootstrap] Seeding initial enterprise tenant, roles, login users, and default pipeline...');

  let tenant =
    existingTenant ||
    (await prisma.tenant.findFirst({ orderBy: { createdAt: 'asc' } }).catch(() => null));

  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: {
        name: 'ORBIT Enterprise Technologies',
        slug: 'converiqo-technologies',
        subdomain: 'app',
        status: 'ACTIVE',
        subscriptionTier: 'ENTERPRISE',
        telephonyBalance: 1000,
        whatsappBalance: 500,
      },
    });
  }

  const passwordHash = await bcrypt.hash(seedAdminPassword, 12);
  const adminUser = await prisma.user.upsert({
    where: { email: 'abhishek.yadav@mobiloittegroup.com' },
    update: {
      isActive: true,
    },
    create: {
      email: 'abhishek.yadav@mobiloittegroup.com',
      passwordHash,
      firstName: 'Abhishek',
      lastName: 'Yadav',
      phone: '+919876543210',
      isActive: true,
    },
  });

  const roles = [
    { name: 'SuperAdmin', description: 'Full enterprise administrative access', isSystem: true },
    { name: 'SalesManager', description: 'Pipeline oversight and deal management', isSystem: true },
    { name: 'FieldExecutive', description: 'Direct field visits and customer verification', isSystem: true },
    { name: 'SupportSpecialist', description: 'Omnichannel customer helpdesk resolution', isSystem: true },
  ];

  const createdRoles: Record<string, any> = {};
  for (const r of roles) {
    const role = await prisma.role.upsert({
      where: {
        tenantId_name: {
          tenantId: tenant.id,
          name: r.name,
        },
      },
      update: {},
      create: {
        tenantId: tenant.id,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
      },
    });
    createdRoles[r.name] = role;
  }

  const permissions = [
    '*',
    'leads:read', 'leads:write',
    'accounts:read', 'accounts:write',
    'contacts:read', 'contacts:write',
    'pipelines:read', 'pipelines:write',
    'deals:read', 'deals:write',
    'journey:read', 'journey:write',
    'finance:read', 'finance:write',
    'knowledge:read', 'knowledge:write',
    'whatsapp:read', 'whatsapp:write',
    'voice:read', 'voice:write',
    'appointments:read', 'appointments:write',
  ];

  for (const code of permissions) {
    const parts = code.split(':');
    const resource = parts[0] || 'all';
    const action = parts[1] || 'all';

    const perm = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: {
        code,
        resource,
        action,
        description: `Permission for ${code}`,
      },
    });

    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: createdRoles['SuperAdmin'].id,
          permissionId: perm.id,
        },
      },
      update: {},
      create: {
        roleId: createdRoles['SuperAdmin'].id,
        permissionId: perm.id,
      },
    });
  }

  const membership = await prisma.tenantMembership.upsert({
    where: {
      tenantId_userId: {
        tenantId: tenant.id,
        userId: adminUser.id,
      },
    },
    update: {
      status: 'ACTIVE',
      isOwner: true,
    },
    create: {
      tenantId: tenant.id,
      userId: adminUser.id,
      status: 'ACTIVE',
      isOwner: true,
    },
  });

  // Assign SuperAdmin role to membership
  await prisma.membershipRole.upsert({
    where: {
      membershipId_roleId: {
        membershipId: membership.id,
        roleId: createdRoles['SuperAdmin'].id,
      },
    },
    update: {},
    create: {
      membershipId: membership.id,
      roleId: createdRoles['SuperAdmin'].id,
    },
  });

  // 5b. Ensure Operations Lead (User), Client Specialist (Member), and abhi7y1/2/3 login accounts
  const secondaryAccounts = [
    {
      email: 'operations@converiqo.ai',
      password: seedUserPassword,
      firstName: 'Operations',
      lastName: 'Lead',
      phone: '+919876543211',
      roleName: 'SalesManager',
      isOwner: false,
    },
    {
      email: 'support@converiqo.ai',
      password: seedMemberPassword,
      firstName: 'Client',
      lastName: 'Specialist',
      phone: '+919876543212',
      roleName: 'SupportSpecialist',
      isOwner: false,
    },
    {
      email: 'abhi7y1@gmail.com',
      password: seedAdminPassword,
      firstName: 'Abhishek',
      lastName: 'Admin',
      phone: '+919876543213',
      roleName: 'SuperAdmin',
      isOwner: true,
    },
    {
      email: 'abhi7y2@gmail.com',
      password: seedUserPassword,
      firstName: 'Abhishek',
      lastName: 'User',
      phone: '+919876543214',
      roleName: 'SalesManager',
      isOwner: false,
    },
    {
      email: 'abhi7y3@gmail.com',
      password: seedMemberPassword,
      firstName: 'Abhishek',
      lastName: 'Member',
      phone: '+919876543215',
      roleName: 'SupportSpecialist',
      isOwner: false,
    },
  ];

  for (const acc of secondaryAccounts) {
    try {
      const hash = await bcrypt.hash(acc.password, 12);
      const usr = await prisma.user.upsert({
        where: { email: acc.email },
        update: { passwordHash: hash, isActive: true },
        create: {
          email: acc.email,
          passwordHash: hash,
          firstName: acc.firstName,
          lastName: acc.lastName,
          phone: acc.phone,
          isActive: true,
        },
      });

      const mem = await prisma.tenantMembership.upsert({
        where: {
          tenantId_userId: {
            tenantId: tenant.id,
            userId: usr.id,
          },
        },
        update: { status: 'ACTIVE', isOwner: acc.isOwner },
        create: {
          tenantId: tenant.id,
          userId: usr.id,
          status: 'ACTIVE',
          isOwner: acc.isOwner,
        },
      });

      await prisma.membershipRole.upsert({
        where: {
          membershipId_roleId: {
            membershipId: mem.id,
            roleId: createdRoles[acc.roleName].id,
          },
        },
        update: {},
        create: {
          membershipId: mem.id,
          roleId: createdRoles[acc.roleName].id,
        },
      });
    } catch (accErr) {
      log.warn(`[Bootstrap] Failed to ensure account ${acc.email}: ${(accErr as Error).message}`);
    }
  }

  let pipeline = await prisma.pipeline.findFirst({
    where: { tenantId: tenant.id, isDefault: true },
  });

  if (!pipeline) {
    pipeline = await prisma.pipeline.create({
      data: {
        tenantId: tenant.id,
        name: 'Enterprise Standard Sales Pipeline',
        isDefault: true,
      },
    });
  }

  const defaultStages = [
    { name: 'New Leads', code: 'new_leads', order: 1, probability: 10, isWon: false, isLost: false, color: '#3B82F6' },
    { name: 'Contacted', code: 'contacted', order: 2, probability: 25, isWon: false, isLost: false, color: '#6366F1' },
    { name: 'Meeting Scheduled', code: 'meeting_scheduled', order: 3, probability: 50, isWon: false, isLost: false, color: '#8B5CF6' },
    { name: 'Proposal Sent', code: 'proposal_sent', order: 4, probability: 70, isWon: false, isLost: false, color: '#EC4899' },
    { name: 'Negotiation', code: 'negotiation', order: 5, probability: 85, isWon: false, isLost: false, color: '#F59E0B' },
    { name: 'Closed Won', code: 'closed_won', order: 6, probability: 100, isWon: true, isLost: false, color: '#10B981' },
    { name: 'Closed Lost', code: 'closed_lost', order: 7, probability: 0, isWon: false, isLost: true, color: '#EF4444' },
  ];

  for (const s of defaultStages) {
    const existingStage = await prisma.pipelineStage.findFirst({
      where: { pipelineId: pipeline.id, code: s.code },
    });
    if (!existingStage) {
      await prisma.pipelineStage.create({
        data: {
          tenantId: tenant.id,
          pipelineId: pipeline.id,
          name: s.name,
          code: s.code,
          order: s.order,
          probability: s.probability,
          isWon: s.isWon,
          isLost: s.isLost,
          color: s.color,
        },
      });
    }
  }

  const existingDealsCount = await prisma.deal.count({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  if (existingDealsCount === 0 && process.env.SEED_DEMO_DATA === 'true') {
    const stages = await prisma.pipelineStage.findMany({ where: { pipelineId: pipeline.id } });
    const stageMap = new Map(stages.map((s) => [s.code, s.id]));
    const demoDeals = [
      {
        title: 'Acme Corp Enterprise Suite',
        companyName: 'Acme Corp',
        leadName: 'John Doe',
        amount: 250000,
        currency: '₹',
        stageCode: 'new_leads',
        priority: 'High',
        probability: 10,
        ownerName: 'Abhishek Yadav',
        notes: 'Inbound inquiry for enterprise WhatsApp and Voice AI',
      },
      {
        title: 'FinTech Global Unified Inbound',
        companyName: 'FinTech Global',
        leadName: 'Sarah Jenkins',
        amount: 180000,
        currency: '₹',
        stageCode: 'contacted',
        priority: 'Normal',
        probability: 25,
        ownerName: 'Abhishek Yadav',
        notes: 'Initial discovery call completed',
      },
      {
        title: 'HealthPlus AI Patient Voice Suite',
        companyName: 'HealthPlus Healthcare',
        leadName: 'Dr. Rajesh Sharma',
        amount: 450000,
        currency: '₹',
        stageCode: 'meeting_scheduled',
        priority: 'Urgent',
        probability: 50,
        ownerName: 'Abhishek Yadav',
        notes: 'Demo scheduled for executive leadership',
      },
      {
        title: 'Starlight Retail Omnichannel CRM',
        companyName: 'Starlight Retail',
        leadName: 'Anita Desai',
        amount: 120000,
        currency: '₹',
        stageCode: 'proposal_sent',
        priority: 'High',
        probability: 70,
        ownerName: 'Abhishek Yadav',
        notes: 'Commercial proposal delivered',
      },
      {
        title: 'Nexus Telecom Autonomous AI Agents',
        companyName: 'Nexus Telecom',
        leadName: 'Vikram Malhotra',
        amount: 750000,
        currency: '₹',
        stageCode: 'closed_won',
        priority: 'Urgent',
        probability: 100,
        ownerName: 'Abhishek Yadav',
        notes: 'Contract signed and payment scheduled',
      },
    ];

    for (const d of demoDeals) {
      const stageId = stageMap.get(d.stageCode) || stages[0].id;
      const weightedAmount = Math.round(d.amount * (d.probability / 100));
      await prisma.deal.create({
        data: {
          tenantId: tenant.id,
          pipelineId: pipeline.id,
          stageId,
          title: d.title,
          companyName: d.companyName,
          leadName: d.leadName,
          amount: d.amount,
          currency: d.currency,
          probability: d.probability,
          weightedAmount,
          priority: d.priority as any,
          ownerName: d.ownerName,
          notes: d.notes,
          version: 1,
        },
      });
    }
  }

  log.info('[Bootstrap] Database seed verified & completed.');
}

/**
 * Enterprise-grade startup bootstrap:
 * 1. Acquires a PostgreSQL advisory lock to prevent concurrent worker races.
 * 2. Reconciles missing schema tables via `prisma migrate deploy`, falling back to
 *    safe non-destructive `prisma db push --skip-generate` if staging has a partial schema (P3005/P3009).
 * 3. Runs idempotent seed in an isolated block so auth & core data are always ready.
 */
export async function ensureDatabaseReady(log: LoggerLike): Promise<void> {
  const backendRoot = resolveBackendRoot();
  let lockAcquired = false;

  try {
    const lockRes = await prisma
      .$queryRawUnsafe<Array<{ acquired: boolean }>>(
        `SELECT pg_try_advisory_lock(${BOOTSTRAP_LOCK_ID}) AS acquired`
      )
      .catch(() => [{ acquired: true }]);
    lockAcquired = Boolean(lockRes?.[0]?.acquired);
    if (!lockAcquired) {
      log.info('[Bootstrap] Another instance holds the startup lock; skipping duplicate bootstrap.');
      return;
    }

    const tablesReady = await hasCoreTables();
    if (!tablesReady) {
      log.warn(`[Bootstrap] Missing core database tables detected (root=${backendRoot}). Running prisma migrate deploy...`);
      try {
        runPrismaCli(['migrate', 'deploy'], backendRoot);
        log.info('[Bootstrap] Prisma migrations deployed successfully.');
      } catch (migrateErr) {
        log.warn(
          `[Bootstrap] prisma migrate deploy failed (${(migrateErr as Error).message}); falling back to safe prisma db push --skip-generate...`
        );
        try {
          runPrismaCli(['db', 'push', '--skip-generate'], backendRoot);
          log.info('[Bootstrap] Prisma schema pushed safely via db push.');
        } catch (pushErr) {
          log.warn(
            `[Bootstrap] prisma db push failed (${(pushErr as Error).message}); running resilient SQL migration fallback...`
          );
          await applyMigrationsResiliently(backendRoot, log);
        }
      }
      await ensureKnowledgeIndexJobsTable(log);
    }

    try {
      await ensureSeedData(log);
    } catch (seedErr) {
      log.error(seedErr, '[Bootstrap] Auto-seed encountered an error');
    }
  } catch (err) {
    log.error(err, '[Bootstrap] Unexpected startup bootstrap error');
  } finally {
    if (lockAcquired) {
      await prisma
        .$queryRawUnsafe(`SELECT pg_advisory_unlock(${BOOTSTRAP_LOCK_ID})`)
        .catch(() => {});
    }
  }
}
