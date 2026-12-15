import { createApp } from './app.js';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { disconnectPrisma } from './config/prisma.js';

const env = getEnv();

async function start(): Promise<void> {
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Server started');
  });

  const shutdown = (signal: string): void => {
    logger.info({ signal }, 'Shutdown signal received');
    server.close(() => {
      logger.info('HTTP server closed');
      void disconnectPrisma().then(() => process.exit(0), () => process.exit(1));
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('uncaughtException', () => {
    logger.fatal('Uncaught exception');
    shutdown('uncaughtException');
  });
  process.on('unhandledRejection', () => {
    logger.fatal('Unhandled rejection');
    shutdown('unhandledRejection');
  });
}

start().catch(() => {
  logger.fatal('Failed to start server');
  process.exit(1);
});