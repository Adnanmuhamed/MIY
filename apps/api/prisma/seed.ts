import { prisma } from '../src/lib/prisma';

async function main() {
  // Development data only. Never run this against production.
  await prisma.user.upsert({
    where: { phone: '+919999999999' },
    update: {},
    create: { phone: '+919999999999', name: 'Dev User' },
  });
  console.log('Seed complete');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
