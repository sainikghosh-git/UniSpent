import { prisma } from './config/prisma';
import { tick, deliver } from './modules/finance/jobs';
import { getEnv } from './config/env';
import { alerts, checkWorkerTarget, inspectJobs } from './jobs/operations';

async function run() {
  const env = getEnv();
  checkWorkerTarget(env);
  const checkOnly = process.argv.includes('--check');
  if (!checkOnly && (env.NODE_ENV === 'staging' ? process.argv[2] !== '--run-staging' : process.argv.length !== 2))
    throw Error('Explicit staging mode required');
  if (!checkOnly) await processJobs();
  const report = await inspectJobs(prisma);
  console.info(JSON.stringify({ ...report, mailConfigured: !!(env.BREVO_API_KEY && env.EMAIL_FROM) }));
  const flags = alerts(report, process.env);
  if (flags.length) {
    console.error('Worker alerts', flags.join(','));
    process.exitCode = 1;
  }
}

async function processJobs() {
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
        console.error('Worker profile processing failed');
        process.exitCode = 1;
      }
    cursor = users.at(-1)!.id;
  }
  await deliver();
}
void run()
  .catch(() => {
    console.error('Worker configuration, database or batch failure');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
