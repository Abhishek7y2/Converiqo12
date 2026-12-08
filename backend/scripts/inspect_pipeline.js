const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const pipelines = await prisma.pipeline.findMany({
    include: { stages: { orderBy: { order: 'asc' } } }
  });
  console.log('Found pipelines:', pipelines.length);
  for (const p of pipelines) {
    console.log(`Pipeline: ${p.name} (tenantId: ${p.tenantId}, id: ${p.id})`);
    console.log(`Stages count: ${p.stages.length}`);
    for (const s of p.stages) {
      console.log(`  - Stage: ${s.name} (${s.code}, id: ${s.id}, order: ${s.order})`);
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
