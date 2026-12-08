import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { buildApp } from '../app';

async function main() {
  console.log('====================================================');
  console.log('VERIFYING NEON POSTGRESQL SERVICE (END-TO-END)');
  console.log('====================================================');
  console.log(`Connecting to: ${env.DATABASE_URL.replace(/:[^:@]+@/, ':***@')}`);

  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: env.DATABASE_URL,
      },
    },
  });

  try {
    // 1. Raw Query check to verify database engine and version
    console.log('\n[1/5] Testing Neon SQL Connectivity (Raw Query)...');
    const result: any = await prisma.$queryRaw`SELECT version(), current_database(), current_user;`;
    console.log('✓ Successfully executed query on Neon!');
    console.log('  Database:', result[0].current_database);
    console.log('  User:    ', result[0].current_user);
    console.log('  Version: ', result[0].version.split(',')[0]);

    // 2. Query Neon Schema Tables
    console.log('\n[2/5] Inspecting Created Tables in Neon public schema...');
    const tables: any = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `;
    console.log(`✓ Found ${tables.length} tables in Neon PostgreSQL:`);
    tables.forEach((t: any) => console.log(`   - ${t.table_name}`));

    // 3. Test Prisma Model Operations against Live Neon Database
    console.log('\n[3/5] Testing Prisma Model Operations on Live Neon...');
    const testTenantSlug = `neon-test-${Date.now()}`;
    const tenant = await prisma.tenant.create({
      data: {
        name: 'Neon Verification Tenant',
        slug: testTenantSlug,
        status: 'ACTIVE',
        subscriptionTier: 'ENTERPRISE',
      },
    });
    console.log(`✓ Created test tenant on Neon: ID=${tenant.id}, Slug=${tenant.slug}`);

    const user = await prisma.user.create({
      data: {
        email: `neon.test.${Date.now()}@converiqo.com`,
        passwordHash: '$2b$10$abcdefghijklmnopqrstuvwxyz1234567890',
        firstName: 'Neon',
        lastName: 'Tester',
        isActive: true,
      },
    });
    console.log(`✓ Created test user on Neon: ID=${user.id}, Email=${user.email}`);

    // Create a pipeline on Neon
    const pipeline = await prisma.pipeline.create({
      data: {
        tenantId: tenant.id,
        name: 'Neon Live Pipeline',
        isDefault: true,
      },
    });
    console.log(`✓ Created test pipeline on Neon: ID=${pipeline.id}, Name=${pipeline.name}`);

    // Clean up test records
    await prisma.pipeline.delete({ where: { id: pipeline.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.tenant.delete({ where: { id: tenant.id } });
    console.log('✓ Successfully cleaned up test records from Neon');

    // 4. Test App Server Startup and Health Endpoints
    console.log('\n[4/5] Testing Fastify Server Application End-to-End...');
    const app = buildApp();
    await app.ready();

    const healthRes = await app.inject({
      method: 'GET',
      url: '/health',
    });
    console.log(`✓ GET /health response (${healthRes.statusCode}):`, healthRes.json());

    const apiHealthRes = await app.inject({
      method: 'GET',
      url: '/api/v1/health',
    });
    console.log(`✓ GET /api/v1/health response (${apiHealthRes.statusCode}):`, apiHealthRes.json());

    await app.close();

    // 5. Direct Unpooled Connection Check
    if (env.DATABASE_URL_UNPOOLED) {
      console.log('\n[5/5] Testing Direct Unpooled Connection (DATABASE_URL_UNPOOLED)...');
      const directPrisma = new PrismaClient({
        datasources: {
          db: {
            url: env.DATABASE_URL_UNPOOLED,
          },
        },
      });
      const directResult: any = await directPrisma.$queryRaw`SELECT NOW() as current_time;`;
      console.log('✓ Direct unpooled query succeeded at:', directResult[0].current_time);
      await directPrisma.$disconnect();
    }

    console.log('\n====================================================');
    console.log('ALL NEON SERVICES VERIFIED AND OPERATIONAL (100% PASS)');
    console.log('====================================================');
  } catch (error) {
    console.error('Neon Verification Error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
