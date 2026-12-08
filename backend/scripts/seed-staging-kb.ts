/**
 * Non-production Staging KB Fixture Seeder (Sprint 09.8.1 Phase 2).
 * Strictly local-only: refuses to execute unless DATABASE_URL targets localhost / 127.0.0.1.
 */
import crypto from 'crypto';
import fs from 'fs';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

function makeDeterministicVector(seedText: string, dims = 768): string {
  const hash = crypto.createHash('sha256').update(seedText).digest();
  const vec: number[] = [];
  let sumSq = 0;
  for (let i = 0; i < dims; i++) {
    const raw = (hash[i % hash.length] / 255) * 2 - 1;
    vec.push(raw);
    sumSq += raw * raw;
  }
  const norm = Math.sqrt(sumSq) || 1;
  return `[${vec.map((v) => (v / norm).toFixed(6)).join(',')}]`;
}

async function main() {
  if (fs.existsSync('.env.staging')) {
    const parsed = dotenv.parse(fs.readFileSync('.env.staging'));
    process.env.DATABASE_URL = parsed.DATABASE_URL;
    process.env.DATABASE_URL_UNPOOLED = parsed.DATABASE_URL_UNPOOLED;
  }

  const dbUrl = process.env.DATABASE_URL || '';
  const parsedUrl = new URL(dbUrl);
  if (parsedUrl.hostname !== '127.0.0.1' && parsedUrl.hostname !== 'localhost') {
    throw new Error(`SAFETY ABORT: Refusing to seed non-local host ${parsedUrl.hostname}`);
  }

  const prisma = new PrismaClient();
  const tenantId = 'staging-annapurna-demo';

  await prisma.tenant.upsert({
    where: { id: tenantId },
    update: { name: 'Annapurna Staging Demo', status: 'ACTIVE' },
    create: {
      id: tenantId,
      name: 'Annapurna Staging Demo',
      slug: 'staging-annapurna-demo',
      status: 'ACTIVE',
    },
  });

  const docs = [
    {
      id: 'doc-staging-menu-001',
      fileName: 'annapurna_veg_menu.pdf',
      category: 'Customer Menu',
      chunks: [
        {
          id: 'chk-staging-veg-1',
          heading: 'Vegetarian Menu & Pricing',
          content:
            'Vegetarian Menu: Veg Thali ₹190 (2 rotis, dal, paneer sabzi, rice), Paneer Tikka ₹220, Punjabi Samosa ₹40 (2 pieces, available all day), Veg Noodles ₹160.',
        },
        {
          id: 'chk-staging-hinglish-2',
          heading: 'Hinglish Menu Availability',
          content:
            'Aaj veg mein Veg Thali, Paneer Tikka, Veg Noodles aur garma-garam Samosa ₹40 mein available hai. Delivery 30–40 minutes mein hoti hai.',
        },
      ],
    },
    {
      id: 'doc-staging-faq-002',
      fileName: 'customer_support_faq.pdf',
      category: 'Customer FAQ',
      chunks: [
        {
          id: 'chk-staging-hours-1',
          heading: 'Business Hours & Support (EN/HI)',
          content:
            'Business Hours: Open daily from 10:00 AM to 11:00 PM. Hamara restaurant roz subah 10 baje se raat 11 baje tak khula rehta hai. Support: call or WhatsApp for order help.',
        },
      ],
    },
    {
      id: 'doc-staging-internal-003',
      fileName: 'internal_bill_order_api.md',
      category: 'Internal API',
      metadata: { audience: 'internal', docClass: 'internal_api' },
      chunks: [
        {
          id: 'chk-staging-internal-1',
          heading: 'Internal Order & Bill API Spec',
          content:
            'Bot: Bill API returns exact item subtotal, applicable fees/tax, and grand total. Order API confirms outlet_id.',
        },
      ],
    },
    {
      id: 'doc-staging-support-004',
      fileName: 'support_and_refund_policy.pdf',
      category: 'Customer Support',
      metadata: { audience: 'customer', docClass: 'customer_faq' },
      chunks: [
        {
          id: 'chk-staging-support-1',
          heading: 'Refund & Delivery Support',
          content:
            'Customer Support: For missing items or delayed delivery over 45 minutes, customers receive a full refund or instant replacement. Call support or reply on WhatsApp.',
        },
      ],
    },
    {
      id: 'doc-staging-catalog-005',
      fileName: 'annapurna_full_catalog.pdf',
      category: 'Customer Menu',
      metadata: { audience: 'customer', docClass: 'customer_menu' },
      chunks: Array.from({ length: 115 }, (_, i) => {
        const items = [
          'Paneer Butter Masala ₹240 rich tomato gravy',
          'Paneer Pakora ₹120 crispy evening snack',
          'Paneer Roll ₹140 whole wheat wrap',
          'Veg Biryani ₹210 served with raita',
          'Veg Pulao ₹170 mild aromatic basmati rice',
          'Dal Makhani ₹195 slow cooked black lentils',
          'Aloo Paratha ₹80 served with curd and pickle',
          'Chole Bhature ₹150 punjabi style breakfast',
          'Masala Chai ₹30 freshly brewed ginger cardamom',
          'Gulab Jamun ₹60 two warm pieces',
        ];
        const item = items[i % items.length];
        return {
          id: `chk-staging-cat-${String(i + 1).padStart(3, '0')}`,
          heading: `Catalog Section ${i + 1}`,
          content: `Catalog Item #${i + 1}: ${item}. Freshly prepared vegetarian dish, 100% pure veg kitchen, delivery in 30 minutes.`,
        };
      }),
    },
  ];

  for (const doc of docs) {
    await prisma.knowledgeDocument.upsert({
      where: { id: doc.id },
      update: {
        fileName: doc.fileName,
        category: doc.category,
        status: 'INDEXED',
        stage: 'COMPLETED',
        extractedMetadata: (doc as any).metadata ?? { audience: 'customer' },
      },
      create: {
        id: doc.id,
        tenantId,
        fileName: doc.fileName,
        fileFormat: 'PDF',
        category: doc.category,
        fileSizeBytes: 1024,
        checksumSha256: crypto.createHash('sha256').update(doc.id).digest('hex'),
        storageKey: `tenants/${tenantId}/knowledge/${doc.id}/${doc.fileName}`,
        status: 'INDEXED',
        stage: 'COMPLETED',
        extractedMetadata: (doc as any).metadata ?? { audience: 'customer' },
      },
    });

    for (let idx = 0; idx < doc.chunks.length; idx++) {
      const ch = doc.chunks[idx];
      const vec = makeDeterministicVector(ch.content);
      await prisma.$executeRawUnsafe(
        `INSERT INTO "knowledge_chunks" ("id", "tenantId", "documentId", "chunkIndex", "content", "tokenCount", "charCount", "heading", "metadata", "embedding", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::vector, NOW(), NOW())
         ON CONFLICT ("id") DO UPDATE SET "content" = EXCLUDED."content", "heading" = EXCLUDED."heading", "metadata" = EXCLUDED."metadata", "embedding" = EXCLUDED."embedding", "updatedAt" = NOW()`,
        ch.id,
        tenantId,
        doc.id,
        idx,
        ch.content,
        ch.content.split(/\s+/).length,
        ch.content.length,
        ch.heading,
        JSON.stringify({
          ...((doc as any).metadata ?? { audience: 'customer' }),
          embeddingProvider: 'local-deterministic-test',
          embeddingModel: 'deterministic-hash-768',
        }),
        vec
      );
    }
  }

  const countRes = await prisma.knowledgeChunk.count({ where: { tenantId } });
  console.log(JSON.stringify({ seededTenant: tenantId, chunkCount: countRes, host: parsedUrl.host }));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
