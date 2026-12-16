import { describe, it, expect, beforeAll, afterAll } from 'vitest';

process.env.RATE_LIMIT_WRITE_PER_MINUTE = '30';
process.env['NODE_ENV'] = 'test';
process.env['DATABASE_URL'] =
  process.env['DATABASE_URL'] || 'postgresql://user:pass@localhost:5432/test?schema=unispent';
process.env['MIGRATION_DATABASE_URL'] = process.env['DATABASE_URL'];
process.env['WORKER_DATABASE_URL'] = process.env['DATABASE_URL'];
process.env['NEON_AUTH_ISSUER'] = 'https://example.invalid';
process.env['NEON_AUTH_AUDIENCE'] = 'https://example.invalid';
process.env['NEON_AUTH_JWKS_URI'] = 'https://example.invalid/.well-known/jwks.json';

let server: any;
let base: string;
beforeAll(async () => {
  const { createApp } = await import('../src/app.js');
  const app = createApp();
  await new Promise<void>((r) => {
    server = app.listen(0, r);
  });
  base = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterAll(async () => {
  await new Promise<void>((r) => server?.close(r));
});

describe('health', () => {
  it('GET /health returns ok envelope', async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
  });
  it('GET /ready responds (200 or 503 without DB)', async () => {
    const res = await fetch(`${base}/ready`);
    expect([200, 503]).toContain(res.status);
    const body: any = await res.json();
    expect(typeof body.success).toBe('boolean');
  });
  it('unknown route 404 envelope', async () => {
    const res = await fetch(`${base}/nope`);
    expect(res.status).toBe(404);
    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.requestId).toBeTruthy();
  });
});

it('page reads do not consume the mutation quota and both remain bounded', async () => {
  const read = () => fetch(base + '/api/v1/me');
  for (let i = 0; i < 31; i++) expect((await read()).status, 'read ' + (i + 1)).toBe(401);
  const write = () =>
    fetch(base + '/api/v1/wallets', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: '{}',
    });
  for (let i = 0; i < 30; i++) expect((await write()).status).toBe(401);
  const blocked = await write();
  expect(blocked.status).toBe(429);
  expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  const next = await read();
  expect(next.status).toBe(401);
  expect(next.headers.get('x-ratelimit-remaining')).toBe('148');
});
