import type { Request, Response } from 'express';
import { Router } from 'express';
import { prisma } from '../../config/prisma.js';
import { logger } from '../../config/logger.js';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  });
});

router.get('/ready', async (req: Request, res: Response) => {
  const checks = {
    database: false,
    timestamp: new Date().toISOString(),
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch {
    logger.error({ requestId: req.requestId }, 'Readiness check failed: database');
  }

  const healthy = checks.database;
  const statusCode = healthy ? 200 : 503;

  res.status(statusCode).json({
    success: healthy,
    data: {...checks,status:healthy?'ready':'unavailable'},
  });
});

export default router;