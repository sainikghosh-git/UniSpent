import { it, expect } from 'vitest';
import type { AddressInfo } from 'node:net';

// Explicit opt-in. No recipient, outbound mail or OAuth account access.
it.skipIf(process.env.TEST_NEON_AUTH !== '1')(
  'live Neon rejection, discovery, Google initiation and Express boundaries',
  async () => {
    const apiOrigin = 'http://localhost:4000';
    const issuer = 'https://ep-royal-forest-bixbnngq.neonauth.c-5.ap-southeast-1.aws.neon.tech';
    const uri = issuer + '/neondb/auth/.well-known/jwks.json';
    const u = new URL(process.env.DATABASE_URL!);
    if (
      u.hostname !== 'ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
      u.username !== 'unispent_api' ||
      u.pathname !== '/neondb' ||
      u.searchParams.get('sslmode') !== 'verify-full' ||
      process.env.NEON_AUTH_JWKS_URI !== uri ||
      process.env.NEON_AUTH_ISSUER !== issuer
    )
      throw Error('Development only');
    const keys = await fetch(uri).then((r) => r.json());
    expect(keys.keys.some((k: { alg: string }) => k.alg === 'EdDSA')).toBe(true);
    const { createApp } = await import('../src/app');
    const app = createApp();
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/v1';
      async function post(path: string, body: object) {
        return fetch(base + '/auth/' + path, {
          method: 'POST',
          headers: { Origin: apiOrigin, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      }
      const email = crypto.randomUUID() + '@example.invalid';
      expect((await fetch(base + '/ready')).status).toBe(200);
      expect(
        (await fetch(base + '/me', { headers: { cookie: '__Secure-neon-auth.session_token=invalid' } }))
          .status,
      ).toBe(401);
      expect((await post('login', { email, password: crypto.randomUUID() })).status).toBe(401);
      expect((await post('verify-email', { token: 'invalid' })).status).toBe(401);
      expect((await post('verify-email', { email, otp: '000000' })).status).toBe(401);
      expect(
        (await post('reset-password', { email, otp: '000000', password: crypto.randomUUID() })).status,
      ).toBe(401);
      const google = await post('google', {});
      expect(google.status).toBe(200);
      expect(
        google.headers.getSetCookie().some((c) => c.startsWith('__Secure-neon-auth.session_challenge=')),
      ).toBe(true);
      const target = new URL((await google.json()).data.url);
      expect(target.origin).toBe(issuer);
      const redirect = await fetch(target, { redirect: 'manual' });
      expect(redirect.status).toBe(302);
      const oauth = new URL(redirect.headers.get('location')!);
      expect(oauth.origin).toBe('https://accounts.google.com');
      expect(oauth.searchParams.has('state')).toBe(true);
    } finally {
      server.close();
      await (await import('../src/config/prisma')).disconnectPrisma();
    }
  },
  60000,
);
