import { prisma } from './config/prisma';
import { tick, deliver } from './modules/finance/jobs';
import { getEnv } from './config/env';
async function run() {
  const u = new URL(getEnv().DATABASE_URL);
  if (
    u.hostname !== 'ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
    u.username !== 'unispent_api' ||
    u.searchParams.get('sslmode') !== 'verify-full'
  )
    throw Error('Development only');
  let cursor: string | undefined;
  for (;;) {
    const users: { id: string }[] = await prisma.profile.findMany({
      where: { id: { gt: cursor }, status: 'ACTIVE' },
      orderBy: { id: 'asc' },
      select: { id: true },
      take: 50,
    });
    if (!users.length) break;
    for (const u of users)
      try {
        await tick(u.id);
      } catch {
        process.exitCode = 1;
      }
    cursor = users.at(-1)!.id;
  }
  await deliver();
}
void run()
  .catch(() => {
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
