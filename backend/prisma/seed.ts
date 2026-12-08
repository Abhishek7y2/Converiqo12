import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Converiqo Enterprise production database...');

  // 1. Ensure Default Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'converiqo-technologies' },
    update: {},
    create: {
      name: 'Converiqo Enterprise Technologies',
      slug: 'converiqo-technologies',
      subdomain: 'app',
      status: 'ACTIVE',
      subscriptionTier: 'ENTERPRISE',
      telephonyBalance: 1000,
      whatsappBalance: 500,
    },
  });

  console.log(`Tenant verified: ${tenant.name} (${tenant.id})`);

  // 2. Ensure Enterprise Administrator User
  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD;
  const seedUserPassword = process.env.SEED_USER_PASSWORD;
  const seedMemberPassword = process.env.SEED_MEMBER_PASSWORD;
  if (!seedAdminPassword || !seedUserPassword || !seedMemberPassword) {
    throw new Error('SEED_ADMIN_PASSWORD, SEED_USER_PASSWORD, and SEED_MEMBER_PASSWORD must be set to run seed.ts');
  }
  const passwordHash = await bcrypt.hash(seedAdminPassword, 12);
  const adminUser = await prisma.user.upsert({
    where: { email: 'abhishek.yadav@mobiloittegroup.com' },
    update: {
      passwordHash,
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

  console.log(`Admin User verified: ${adminUser.email} (${adminUser.id})`);

  // 3. Ensure Default Roles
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

  // 4. Ensure Permissions and Assign to SuperAdmin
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

  // 5. Ensure TenantMembership for Admin User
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

  // 5b. Ensure Operations Lead (User) & Client Specialist (Member) accounts
  const secondaryAccounts = [
    {
      email: 'operations@converiqo.ai',
      password: seedUserPassword,
      firstName: 'Operations',
      lastName: 'Lead',
      phone: '+919876543211',
      roleName: 'SalesManager',
    },
    {
      email: 'support@converiqo.ai',
      password: seedMemberPassword,
      firstName: 'Client',
      lastName: 'Specialist',
      phone: '+919876543212',
      roleName: 'SupportSpecialist',
    },
  ];

  for (const acc of secondaryAccounts) {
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
      update: { status: 'ACTIVE' },
      create: {
        tenantId: tenant.id,
        userId: usr.id,
        status: 'ACTIVE',
        isOwner: false,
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
  }

  // 6. Ensure Default Sales Pipeline and Stages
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
      where: {
        pipelineId: pipeline.id,
        code: s.code,
      },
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

  // 7. Ensure Demo Deals exist for Kanban Board
  const existingDealsCount = await prisma.deal.count({
    where: { tenantId: tenant.id, deletedAt: null },
  });

  if (existingDealsCount === 0) {
    const stages = await prisma.pipelineStage.findMany({
      where: { pipelineId: pipeline.id },
    });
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
    console.log(`Seeded ${demoDeals.length} initial enterprise deals!`);
  }

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
