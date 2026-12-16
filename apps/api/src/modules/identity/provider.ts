import type { Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import { getEnv } from '../../config/env.js';
import { AppError, Throttled } from '../../middleware/errorHandler.js';

const env = getEnv();
const jwks = new URL(env.NEON_AUTH_JWKS_URI);
const base = jwks.href.replace(/\/\.well-known\/jwks\.json$/, '');
const keys = createRemoteJWKSet(jwks, { timeoutDuration: 5000 });
export const sessionName = '__Secure-neon-auth.session_token';
export const challenges = ['__Secure-neon-auth.session_challenge', '__Secure-neon-auth.session_challange'];
export const denied = () => new AppError('UNAUTHORIZED', 'Invalid or expired credentials', 401);
export const unavailable = () => new AppError('AUTH_UNAVAILABLE', 'Authentication service unavailable', 503);

export function cookie(req: Request, names = [sessionName]) {
  const pairs = (req.headers.cookie ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => names.some((n) => s.startsWith(n + '=')) && /^[!-~]+$/.test(s));
  if (!pairs.length || new Set(pairs.map((p) => p.split('=')[0])).size !== pairs.length) throw denied();
  return pairs.join('; ');
}

export function relay(res: Response, response: globalThis.Response, names = [sessionName]) {
  let found = false;
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0]!;
    if (!names.some((n) => pair.startsWith(n + '=')) || pair.endsWith('=')) continue;
    // Preserve provider persistence without turning a browser-session cookie into a persistent one.
    const max = /;\s*Max-Age=(-?\d+)(?:;|$)/i.exec(line);
    const expires = /;\s*Expires=([^;]+)/i.exec(line);
    const seconds = max ? Number(max[1]) : expires ? Math.floor((Date.parse(expires[1]!) - Date.now()) / 1000) : NaN;
    if (seconds <= 0) continue;
    const ttl = Number.isFinite(seconds) ? Math.min(seconds, 604800) : 0;
    res.append(
      'Set-Cookie',
      pair + '; Path=/; Secure; HttpOnly; SameSite=Lax' + (ttl ? '; Max-Age=' + ttl : ''),
    );
    found = true;
  }
  return found;
}

export async function neon(path: string, body?: object, cookies?: string) {
  if (
    jwks.protocol !== 'https:' ||
    jwks.origin !== env.NEON_AUTH_ISSUER ||
    base === jwks.href ||
    !jwks.hostname.endsWith('.neon.tech')
  )
    throw unavailable();
  let response;
  try {
    response = await fetch(base + '/' + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
      headers: {
        Origin: env.NODE_ENV === 'staging' ? env.APP_URL : env.API_BASE_URL,
        'Content-Type': 'application/json',
        ...(cookies ? { Cookie: cookies } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw unavailable();
  }
  if (response.status === 429) throw new Throttled('provider', response.headers.get('retry-after'));
  if (response.status >= 500 || response.status === 404 || response.status === 402) throw unavailable();
  return response;
}

const claims = z.object({
  sub: z.string().min(1),
  email: z.email(),
  emailVerified: z.boolean(),
  isAnonymous: z.literal(false).optional(),
  role: z.string().optional(),
});
export async function verifyToken(token: string, resolver: JWTVerifyGetKey = keys) {
  try {
    const { payload } = await jwtVerify(token, resolver, {
      issuer: env.NEON_AUTH_ISSUER,
      audience: env.NEON_AUTH_AUDIENCE,
      algorithms: ['EdDSA'],
      requiredClaims: ['exp', 'iat', 'sub'],
      maxTokenAge: '15m',
    });
    if (payload.exp! - payload.iat! > 900) throw denied();
    const parsed = claims.parse(payload);
    if (parsed.role === 'anonymous') throw denied();
    return parsed;
  } catch {
    throw denied();
  }
}

const session = z.object({
  session: z.object({ createdAt:z.coerce.date().optional(),userId: z.string(), expiresAt: z.coerce.date() }),
  user: z.object({
    id: z.string().min(1),
    name: z.string().optional(),
    email: z.email(),
    emailVerified: z.boolean(),
    banned: z.boolean().nullish(),
    isAnonymous: z.boolean().nullish(),
  }),
});

export async function identify(req: Request, res: Response) {
  const cookies = cookie(req);
  // Never send Neon's session_data cache. A JWT alone can outlive logout or a reset.
  const r = await neon('get-session?disableCookieCache=true', undefined, cookies);
  if (!r.ok) throw denied();
  const live = session.safeParse(await r.json().catch(() => null));
  if (!live.success) throw denied();
  const { user, session: current } = live.data;
  if (
    user.banned ||
    user.isAnonymous ||
    current.userId !== user.id ||
    current.expiresAt.getTime() <= Date.now()
  )
    throw denied();
  let token = r.headers.get('set-auth-jwt');
  if (req.headers.authorization !== undefined) {
    token = /^Bearer ([\w.-]+)$/.exec(req.headers.authorization)?.[1] ?? '';
    if (!token) throw denied();
  }
  if (!token) {
    const t = await neon('token', undefined, cookies);
    if (!t.ok) throw denied();
    token = z.object({ token: z.string() }).safeParse(await t.json().catch(() => null)).data?.token ?? null;
  }
  if (!token) throw denied();
  const verified = await verifyToken(token);
  if (verified.sub !== user.id || verified.email.toLowerCase() !== user.email.toLowerCase()) throw denied();
  if (!verified.emailVerified || !user.emailVerified) {
    throw new AppError('EMAIL_UNVERIFIED', 'Verified email required', 403);
  }
  req.authenticatedAt = current.createdAt;
  relay(res, r);
  return {
    issuer: env.NEON_AUTH_ISSUER,
    subject: verified.sub,
    email: verified.email.toLowerCase(),
    displayName: user.name?.trim().slice(0, 100) || null,
  };
}
