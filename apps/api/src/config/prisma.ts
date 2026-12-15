import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { logger } from './logger.js';
import { getEnv } from './env.js';

declare global { var prisma: PrismaClient | undefined; }
function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: getEnv().DATABASE_URL, connectionTimeoutMillis: 12000 }, { schema: 'unispent' });
  return new PrismaClient({ adapter });
}
export const prisma: PrismaClient = globalThis.prisma ?? createPrismaClient();
if (process.env['NODE_ENV'] !== 'production') { globalThis.prisma = prisma; }
logger.info('Prisma client initialized');
export async function disconnectPrisma(): Promise<void> { await prisma.$disconnect(); }
