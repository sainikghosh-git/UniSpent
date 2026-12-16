import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { getEnv } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError, Throttled } from '../../middleware/errorHandler.js';
import { challenges, cookie, denied, neon, relay, sessionName, unavailable } from './provider.js';

const env = getEnv();
const router = Router();
const email = z.email().max(254).toLowerCase();
const password = z.string().min(8).max(128);
const otp = z.string().regex(/^\d{6}$/);
const token = z.string().min(1).max(4096);
const callbackURL = (env.NODE_ENV === 'staging' ? env.APP_URL : env.API_BASE_URL) + '/api/v1/auth/callback';

async function throttle(key: string, max: number) {
  const bucket = createHash('sha256').update(key).digest('hex');
  const [row] = await prisma.$queryRaw<{ hits: number; wait: number }[]>`
    INSERT INTO unispent."AuthThrottle" AS a VALUES (${bucket}, 1, now()+interval '1 minute')
    ON CONFLICT (bucket) DO UPDATE SET
      hits = CASE WHEN a.expires <= now() THEN 1 ELSE a.hits+1 END,
      expires = CASE WHEN a.expires <= now() THEN excluded.expires ELSE a.expires END
    RETURNING hits, ceil(extract(epoch from (expires - now())))::int AS wait`;
  if (!row || row.hits > max) throw new Throttled('auth', row?.wait.toString());
  if (Math.random() < 0.02) await prisma.authThrottle.deleteMany({ where: { expires: { lt: new Date() } } });
}

router.use(async (req, _res, next) => {
  await throttle('ip:' + (req.stagingClient ?? req.ip), env.RATE_LIMIT_AUTH_PER_MINUTE);
  if (typeof req.body?.email === 'string') {
    await throttle('account:' + email.parse(req.body.email), env.RATE_LIMIT_AUTH_PER_MINUTE);
  }
  next();
});

async function ensureAccepted(r: globalThis.Response) {
  if (r.ok) return;
  const code = z.object({ code: z.string() }).safeParse(await r.json().catch(() => null)).data?.code;
  if (
    !code ||
    ![
      'USER_ALREADY_EXISTS',
      'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
      'USER_NOT_FOUND',
      'EMAIL_ALREADY_VERIFIED',
      'USER_ALREADY_VERIFIED',
    ].includes(code)
  )
    throw unavailable();
}

const accepted = { success: true, data: { status: 'ACCEPTED' } };
const ok = { success: true, data: { status: 'OK' } };
router.post('/register', async (req, res) => {
  if (env.NODE_ENV === 'staging') throw new AppError('FORBIDDEN', 'Staging registration is closed', 403);
  const input = z.strictObject({ email, password, name: z.string().trim().min(1).max(100) }).parse(req.body);
  const r = await neon('sign-up/email', input);

  await ensureAccepted(r);
  res.status(202).json(accepted);
});
router.post('/login', async (req, res) => {
  const input = z.strictObject({ email, password: z.string().min(1).max(128) }).parse(req.body);
  const r = await neon('sign-in/email', input);
  if (!r.ok) throw denied();
  if (!relay(res, r)) throw unavailable();
  res.json(ok);
});
router.post('/resend', async (req, res) => {
  const input = z.strictObject({ email }).parse(req.body);
  const r = await neon('email-otp/send-verification-otp', { ...input, type: 'email-verification' });
  await ensureAccepted(r);
  res.status(202).json(accepted);
});
router.post('/verify-email', async (req, res) => {
  const input = z.union([z.strictObject({ email, otp }), z.strictObject({ token })]).parse(req.body);
  const r =
    'token' in input
      ? await neon('verify-email?token=' + encodeURIComponent(input.token))
      : await neon('email-otp/verify-email', input);
  if (!r.ok) throw denied();
  res.json(ok);
});
router.post('/forgot-password', async (req, res) => {
  const r = await neon('email-otp/request-password-reset', z.strictObject({ email }).parse(req.body));
  await ensureAccepted(r);
  res.status(202).json(accepted);
});
router.post('/reset-password', async (req, res) => {
  const input = z.strictObject({ email, otp, password }).parse(req.body);
  const r = await neon('email-otp/reset-password', input);
  if (!r.ok) throw denied();
  res.clearCookie(sessionName, { secure: true, httpOnly: true, sameSite: 'lax' }).json(ok);
});
router.route('/google').get(google).post(google);
async function google(req: Request, res: Response) {
  if (req.method === 'POST') z.strictObject({}).parse(req.body);
  else if (
    !['none', 'same-origin'].includes(req.get('Sec-Fetch-Site') ?? '') ||
    req.get('Sec-Fetch-Mode') !== 'navigate'
  ) {
    throw new AppError('FORBIDDEN', 'Start Google sign-in from this site', 403);
  }
  const r = await neon('sign-in/social', { provider: 'google', callbackURL, disableRedirect: true });
  const url = z.object({ url: z.url() }).safeParse(await r.json().catch(() => null)).data?.url;
  if (!r.ok || !url || new URL(url).origin !== env.NEON_AUTH_ISSUER || !relay(res, r, challenges))
    throw unavailable();
  if (req.method === 'GET') res.redirect(303, url);
  else res.json({ success: true, data: { url } });
}
router.get('/callback', async (req, res) => {
  const verifier = token.parse(req.query.neon_auth_session_verifier);
  const r = await neon(
    'get-session?neon_auth_session_verifier=' + encodeURIComponent(verifier),
    undefined,
    cookie(req, challenges),
  );
  for (const name of challenges) res.clearCookie(name, { secure: true, httpOnly: true, sameSite: 'lax' });
  if (!r.ok || !relay(res, r)) throw denied();
  const trusted = env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim()).includes(env.APP_URL);
  res.redirect(303, trusted ? env.APP_URL + '/auth/callback' : '/api/v1/me');
});
router.post('/logout', async (req, res) => {
  const { all } = z.strictObject({ all: z.boolean().default(false) }).parse(req.body ?? {});
  const cookies = cookie(req);
  const r = await neon(all ? 'revoke-sessions' : 'sign-out', {}, cookies);
  if (!r.ok) throw denied();
  res.clearCookie(sessionName, { secure: true, httpOnly: true, sameSite: 'lax' }).json(ok);
});
export default router;
