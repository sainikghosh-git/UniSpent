import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  API_BASE_URL: z.string().url().default('http://localhost:4000'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),

  // Neon PostgreSQL
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  MIGRATION_DATABASE_URL: z.string().optional(),
  WORKER_DATABASE_URL: z.string().optional(),

  // Neon Auth
  NEON_AUTH_ISSUER: z.string().url().min(1, 'NEON_AUTH_ISSUER is required'),
  NEON_AUTH_AUDIENCE: z.string().min(1, 'NEON_AUTH_AUDIENCE is required'),
  NEON_AUTH_JWKS_URI: z.string().url().min(1, 'NEON_AUTH_JWKS_URI is required'),

  // Neon Storage
  NEON_STORAGE_BUCKET: z.string().min(1, 'NEON_STORAGE_BUCKET is required').default('unispent-receipts'),
  NEON_STORAGE_ENDPOINT: z.string().url().optional(),
  NEON_STORAGE_ACCESS_KEY_ID: z.string().optional(),
  NEON_STORAGE_SECRET_ACCESS_KEY: z.string().optional(),
  NEON_STORAGE_READ_ID: z.string().optional(),
  NEON_STORAGE_READ_SECRET: z.string().optional(),
  NEON_STORAGE_REGION: z.string().default('ap-southeast-1'),
  RECEIPT_UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(10_485_760),
  RECEIPT_BATCH_MAX: z.coerce.number().int().positive().max(10).default(10),

  // Optional staging gate: when set, /api/v1 requires this shared key (injected by the web proxy).
  STAGING_ACCESS_KEY: z.string().min(32).optional(),

  // Auth configuration
  AUTH_MODE: z.literal('neon').default('neon'),
  NEON_PROJECT_ID: z.string().optional(),

  // Email (Brevo SMTP)
  SMTP_HOST: z.string().default('smtp-relay.brevo.com'),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),
  ADMIN_PROFILE_IDS: z.string().default(''),
  EMAIL_FROM: z.string().email().optional(),

  // Google OAuth (Neon Auth managed)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // AI / OCR (Provider-independent adapter)
  AI_ENABLED: z.stringbool().default(false),
  RECEIPT_HMAC_KEY: z.string().min(32).optional(),
  AI_ENDPOINT: z.url({ protocol: /^https$/ }).optional(),
  AI_PROVIDER: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_DAILY_USER_LIMIT: z.coerce.number().int().positive().default(20),
  AI_GLOBAL_DAILY_BUDGET: z.coerce.number().int().positive().optional(),
  AI_MAX_INPUT_CHARS: z.coerce.number().int().positive().default(2000),

  RATE_LIMIT_AUTH_PER_MINUTE: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_WRITE_PER_MINUTE: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_UPLOAD_PER_HOUR: z.coerce.number().int().positive().default(50),

  // Logging & monitoring
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  SENTRY_DSN: z.string().optional(),
  PUSH_ENABLED: z.stringbool().default(false),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const messages = Object.entries(errors)
      .flatMap(([field, errs]) => errs.map((e) => `${field}: ${e}`))
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${messages}`);
  }

  const config = result.data;
  if (config.NODE_ENV === 'staging') {
    const db = new URL(config.DATABASE_URL);
    if (!config.STAGING_ACCESS_KEY || !config.RECEIPT_HMAC_KEY ||
      db.hostname !== 'ep-twilight-morning-bi3lrazb-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
      db.username !== 'unispent_api' || db.pathname !== '/neondb' || db.searchParams.get('sslmode') !== 'verify-full' ||
      config.NEON_AUTH_JWKS_URI !== 'https://ep-twilight-morning-bi3lrazb.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth/.well-known/jwks.json' ||
      config.APP_URL !== config.ALLOWED_ORIGINS || config.MIGRATION_DATABASE_URL || config.WORKER_DATABASE_URL)
      throw Error('Invalid private staging configuration');
  }
  const issuer = new URL(config.NEON_AUTH_JWKS_URI);
  if (
    issuer.protocol !== 'https:' ||
    issuer.origin !== config.NEON_AUTH_ISSUER ||
    config.NEON_AUTH_AUDIENCE !== issuer.origin ||
    !issuer.pathname.endsWith('/.well-known/jwks.json') ||
    issuer.username ||
    issuer.password ||
    issuer.search ||
    issuer.hash ||
    (config.NODE_ENV !== 'test' && !issuer.hostname.endsWith('.neon.tech'))
  ) {
    throw new Error('Invalid Neon Auth origin or key discovery settings');
  }
  const origins = [config.API_BASE_URL, ...config.ALLOWED_ORIGINS.split(',').map((x) => x.trim())];
  for (const origin of origins) {
    if (
      !z.url().safeParse(origin).success ||
      origin !== new URL(origin).origin ||
      !(
        origin.startsWith('https://') ||
        (['test', 'development'].includes(config.NODE_ENV) &&
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      )
    ) {
      throw new Error('Invalid API or trusted origin');
    }
  }
  cachedEnv = result.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
