import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { generateKeyPair, SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';

const liveDb = process.env.TEST_NEON_DB === '1';
const issuer = 'https://fixture.neon.tech';
const origin = 'http://localhost:4000';
const sid = '__Secure-neon-auth.session_token';
const ids = [randomUUID(), randomUUID()];
const emails = ids.map((id) => id + '@example.invalid');
const keypair = await generateKeyPair('EdDSA');
const localFetch = globalThis.fetch;
const seen: string[] = [];
const revoked = new Set<string>();
let server: Server, api: string, db: PrismaClient;
let verify: typeof import('../src/modules/identity/provider').verifyToken;
const actor = (index: number) => ({
  id: ids[index],
  name: 'Fixture',
  email: emails[index],
  emailVerified: true,
});
async function sign(index = 0, extra: Record<string, unknown> = {}) {
  return new SignJWT({
    sub: ids[index],
    iss: issuer,
    aud: issuer,
    email: emails[index],
    emailVerified: true,
    exp: Math.floor(Date.now() / 1000) + 600,
    ...extra,
  })
    .setProtectedHeader({ alg: 'EdDSA' })
    .setIssuedAt()
    .sign(keypair.privateKey);
}
const req = async (
  path: string,
  body?: object,
  index = 0,
  method = body ? 'POST' : 'GET',
  headers: Record<string, string> = {},
) => {
  const r = await localFetch(api + path, {
    method,
    headers: {
      origin,
      'content-type': 'application/json',
      cookie: sid + '=' + index,
      'Idempotency-Key': randomUUID(),
      ...headers,
    },
    body: JSON.stringify(body),
    redirect: 'manual',
  });
  return { status: r.status, headers: r.headers, body: await r.json().catch(() => null) };
};
beforeAll(async () => {
  if (liveDb) {
    const u = new URL(process.env.DATABASE_URL!);
    if (
      u.hostname !== 'ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
      u.username !== 'unispent_api' ||
      u.pathname !== '/neondb' ||
      u.searchParams.get('sslmode') !== 'verify-full'
    )
      throw Error('Development only');
  } else process.env.DATABASE_URL = 'postgresql://localhost/unused';
  Object.assign(process.env, {
    NODE_ENV: 'test',
    LOG_LEVEL: 'fatal',
    NEON_AUTH_ISSUER: issuer,
    NEON_AUTH_AUDIENCE: issuer,
    NEON_AUTH_JWKS_URI: issuer + '/neondb/auth/.well-known/jwks.json',
    RATE_LIMIT_AUTH_PER_MINUTE: '40',
    RATE_LIMIT_WRITE_PER_MINUTE: '100',
  });
  vi.doMock('jose', async () => ({
    ...(await vi.importActual<typeof import('jose')>('jose')),
    createRemoteJWKSet: () => async () => keypair.publicKey,
  }));
  const { createApp } = await import('../src/app');
  verify = (await import('../src/modules/identity/provider')).verifyToken;
  db = (await import('../src/config/prisma')).prisma;
  if (!liveDb) vi.spyOn(db.authThrottle, 'deleteMany').mockResolvedValue({ count: 0 });
  if (!liveDb) vi.spyOn(db, '$queryRaw').mockResolvedValue([{ hits: 1 }]);
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (!url.startsWith(issuer + '/neondb/auth/')) throw Error('Unexpected destination');
    const path = new URL(url).pathname.split('/auth/')[1]!;
    seen.push(path);
    const payload = JSON.parse(String(init.body || '{}'));
    const cookie = (init.headers as Record<string, string>).Cookie || '';
    const index = Number(cookie.split('=')[1]);
    const json = (data: unknown, headers: Record<string, string> = {}) => Response.json(data, { headers });
    if (payload.password === 'limited' || payload.password === 'unknown-limit')
      return new Response(null, {
        status: 429,
        headers: payload.password === 'limited' ? { 'Retry-After': '17' } : {},
      });
    if (payload.otp === '000000' || payload.password === 'wrong' || path === 'verify-email')
      return new Response(null, { status: 401 });
    if (path === 'sign-in/email')
      return json({ token: 'never-return' }, { 'Set-Cookie': sid + '=0; Max-Age=2000' });
    if (path === 'sign-in/social')
      return json(
        { url: issuer + '/neondb/auth/sign-in/social/init' },
        { 'Set-Cookie': '__Secure-neon-auth.session_challenge=random; Max-Age=600' },
      );
    if (path === 'get-session') {
      if (index === 3) return json({ user: actor(0), session: { userId: ids[0], expiresAt: new Date(0) } });
      if (cookie.includes('challenge')) return json({}, { 'Set-Cookie': sid + '=0; Max-Age=2000' });
      if (revoked.has(cookie)) return json(null);
      const user = actor(index === 2 ? 0 : index);
      if (index === 2) user.emailVerified = false;
      return json(
        { user, session: { userId: user.id, expiresAt: new Date(Date.now() + 60000) } },
        { 'set-auth-jwt': await sign(index === 2 ? 0 : index) },
      );
    }
    if (path === 'sign-out' || path === 'revoke-sessions') revoked.add(cookie);
    return json({ success: true });
  });
  await new Promise<void>((resolve) => {
    server = createApp().listen(0, liveDb ? '::1' : '127.0.0.1', resolve);
  });
  api = (liveDb ? 'http://[::1]:' : 'http://127.0.0.1:') + (server.address() as AddressInfo).port + '/api/v1';
});
afterAll(async () => {
  vi.unstubAllGlobals();
  server?.close();
  if (liveDb && db) {
    const where = { issuer, subject: { in: ids } };
    await db.profile.updateMany({ where, data: { status: 'DISABLED' } });
  }
  await db?.$disconnect();
}, 30000);
describe('JWT and managed auth protocol with synthetic Neon responses', () => {
  it('valid signature, expiry, audience and issuer', async () => {
    expect((await verify(await sign())).sub).toBe(ids[0]);
    for (const extra of [
      { iss: 'wrong' },
      { aud: 'wrong' },
      { sub: '' },
      { exp: 1 },
      { exp: undefined },
      { isAnonymous: true },
    ]) {
      await expect(verify(await sign(0, extra))).rejects.toMatchObject({ statusCode: 401 });
    }
    for (const value of ['bad', (await sign()).slice(0, -6) + 'abcdef'])
      await expect(verify(value)).rejects.toMatchObject({ statusCode: 401 });
  });
  it('rejects bearer alone, mismatched subjects and unverified identities', async () => {
    expect(
      (await req('/me', undefined, 0, 'GET', { cookie: '', authorization: 'Bearer ' + (await sign()) }))
        .status,
    ).toBe(401);
    expect(
      (await req('/me', undefined, 0, 'GET', { authorization: 'Bearer ' + (await sign(1)) })).status,
    ).toBe(401);
    expect((await req('/me', undefined, 3)).status).toBe(401);
    expect((await req('/me', undefined, 2)).status).toBe(403);
    expect(
      (
        await req('/me', undefined, 0, 'GET', {
          authorization: 'Bearer ' + (await sign(0, { emailVerified: false })),
        })
      ).status,
    ).toBe(403);
  });
  it('passes provider cooldowns through without guessing unknown delays', async () => {
    for (const password of ['limited', 'unknown-limit']) {
      const response = await req('/auth/login', { email: emails[0], password });
      expect(response.status).toBe(429);
      expect(response.headers.get('retry-after')).toBe(password === 'limited' ? '17' : null);
    }
  });
  it('requires trusted JSON writes, rejects identity injection and redacts secrets', async () => {
    expect((await req('/auth/login', {}, 0, 'POST', { origin: 'https://evil.invalid' })).status).toBe(403);
    expect(
      (
        await req('/auth/google', undefined, 0, 'GET', {
          'Sec-Fetch-Site': 'cross-site',
          'Sec-Fetch-Mode': 'navigate',
        })
      ).status,
    ).toBe(403);
    const r = await req('/auth/register', { userId: 'never-return', password: 'never-return' });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).not.toContain('never-return');
    expect(r.body.requestId).toBeTruthy();
  });
  it('relays provider persistence bounded to one week, preserving ephemeral sessions', async () => {
    const { relay } = await import('../src/modules/identity/provider');
    for (const [attrs, expected] of [
      ['Expires=' + new Date(Date.now() + 9 * 86400000).toUTCString(), 604800],
      ['Max-Age=90', 90],
      ['Secure', null],
      ['Max-Age=0', 0],
    ] as const) {
      const append = vi.fn();
      const result = relay(
        { append } as unknown as import('express').Response,
        new Response(null, { headers: { 'Set-Cookie': sid + '=fixture; ' + attrs } }),
      );
      expect(result).toBe(expected !== 0);
      if (!result) continue;
      const value = append.mock.calls[0]![1];
      expect(value).toContain('Path=/; Secure; HttpOnly; SameSite=Lax');
      if (expected) expect(value).toContain('Max-Age=' + expected);
      else expect(value).not.toContain('Max-Age');
    }
  });
  it('register, login, bad credentials and HTTP-only cookie', async () => {
    const input = { email: emails[0], password: 'never-return' };
    expect((await req('/auth/register', { ...input, name: 'Test' })).status).toBe(202);
    expect((await req('/auth/login', { ...input, password: 'wrong' })).status).toBe(401);
    const login = await req('/auth/login', input);
    expect(login.status).toBe(200);
    expect(login.headers.get('set-cookie')).toContain('Secure; HttpOnly; SameSite=Lax');
    expect(login.headers.get('cache-control')).toBe('no-store');
    expect(JSON.stringify(login.body)).not.toContain('never-return');
  });
  it('verification, invalid/expired proof, resend and reset', async () => {
    const email = emails[0];
    expect((await req('/auth/resend', { email })).status).toBe(202);
    expect((await req('/auth/verify-email', { email, otp: '123456' })).status).toBe(200);
    for (const token of ['expired', 'invalid'])
      expect((await req('/auth/verify-email', { token })).status).toBe(401);
    expect((await req('/auth/forgot-password', { email })).status).toBe(202);
    for (const otp of ['123456', '000000'])
      expect((await req('/auth/reset-password', { email, otp, password: 'never-return' })).status).toBe(
        otp === '000000' ? 401 : 200,
      );
    expect(seen).toContain('email-otp/request-password-reset');
  });
  it('Google challenge and bound verifier, no client redirects', async () => {
    expect((await req('/auth/google', { callbackURL: 'https://evil.invalid' })).status).toBe(400);
    const r = await req('/auth/google', {});
    const path = '/auth/callback?neon_auth_session_verifier=fixture';
    expect((await req(path)).status).toBe(401);
    const callback = await req(path, undefined, 0, 'GET', {
      cookie: r.headers.get('set-cookie')!.split(';')[0]!,
    });
    expect(callback.headers.get('location')).toBe('http://localhost:3000/auth/callback');
  });
});
describe.skipIf(!liveDb)('real development PostgreSQL, synthetic managed identities', () => {
  it('atomic first use, defaults, profile edits and subject conflicts', async () => {
    const [a, b] = await Promise.all([req('/me'), req('/me')]);
    expect(a.status).toBe(200);
    expect(b.body.data.id).toBe(a.body.data.id);
    expect((await req('/categories')).body.data).toHaveLength(18);
    expect((await req('/me', { userId: ids[1] }, 0, 'PATCH')).status).toBe(400);
    expect((await req('/me', { privacyMode: true, theme: 'SYSTEM' }, 0, 'PATCH')).body.data.privacyMode).toBe(
      true,
    );
    const original = emails[1];
    emails[1] = emails[0]!;
    try {
      expect((await req('/me', undefined, 1)).status).toBe(403);
    } finally {
      emails[1] = original!;
    }
    expect((await req('/me', undefined, 1)).body.data.privacyMode).toBe(false);
  }, 40000);
  it('onboarding is replay safe, rejects financial batches', async () => {
    const input = { profile: { displayName: 'Test', lifestyle: 'PG' }, wallets: [] };
    const headers = { 'Idempotency-Key': randomUUID() };
    expect((await req('/onboarding', { ...input, wallets: [{}] })).status).toBe(400);
    for (let i = 0; i < 2; i++)
      expect((await req('/onboarding', input, 0, 'POST', headers)).body.data.onboardingComplete).toBe(true);
    expect((await req('/me')).body.data.suggestedCategories).toContain('Hostel & rent');
    expect(
      (await req('/onboarding', { ...input, profile: { displayName: 'Other' } }, 0, 'POST', headers)).status,
    ).toBe(409);
  }, 25000);
  it('scoped category reads, uniqueness, versions and archive', async () => {
    const input = { label: 'Notes', kind: 'EXPENSE' };
    const r = await req('/categories', input);
    expect(r.status).toBe(201);
    const path = '/categories/' + r.body.data.id;
    expect((await req('/categories', { ...input, label: 'notes' })).status).toBe(409);
    expect((await req(path, undefined, 1)).status).toBe(404);
    const edit = { label: 'Books', expectedVersion: 1 };
    expect((await req(path, edit, 1, 'PATCH')).status).toBe(404);
    expect((await req(path, edit, 0, 'PATCH')).body.data.version).toBe(2);
    expect((await req(path, edit, 0, 'PATCH')).status).toBe(409);
    expect((await req(path + '/archive', { expectedVersion: 2 })).body.data.status).toBe('ARCHIVED');
  }, 30000);
  it('disabled users denied', async () => {
    await db.profile.update({ where: { subject: ids[1] }, data: { status: 'DISABLED' } });
    expect((await req('/me', undefined, 1)).status).toBe(403);
  }, 15000);
});
it('logout and session revocation defeat a residual valid JWT', async () => {
  for (const index of [0, 1]) {
    const jwt = await sign(index);
    expect((await req('/auth/logout', { all: index === 1 }, index)).status).toBe(200);
    expect((await req('/me', undefined, index, 'GET', { authorization: 'Bearer ' + jwt })).status).toBe(401);
  }
}, 15000);
it.skipIf(liveDb)(
  'throttles repeated requests',
  async () => {
    let status = 0;
    for (let i = 0; i < 42 && status !== 429; i++) status = (await req('/auth/login', {})).status;
    expect(status).toBe(429);
  },
  25000,
);
it('redacts credentials from structured security logs', async () => {
  const { redact } = await import('../src/config/logger');
  const { default: pino } = await import('pino');
  let result = '';
  const logger = pino(
    { redact },
    {
      write(line: string) {
        result += line;
      },
    },
  );
  const marker = 'sensitive-fixture';
  logger.warn({
    req: {
      headers: { cookie: marker, authorization: marker },
      body: { otp: marker, password: marker },
      url: marker,
      query: { token: marker },
    },
    res: { headers: { 'set-cookie': marker } },
    email: marker,
    identity: { token: marker, password: marker },
  });
  expect(result).toContain('[REDACTED]');
  expect(result).not.toContain(marker);
});
