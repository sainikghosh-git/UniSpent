import { it, expect, vi } from 'vitest';
it('queues bounded Brevo retries with a stable deduplication key, never includes private content and honors opt-out', async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 201 }));
  const opted = { emailNotifications: true };
  const event = {
    id: 'fixture',
    aggregateId: 'synthetic',
    attempts: 0,
    createdAt: new Date(),
    nextAttempt: new Date(),
    status: 'PENDING',
  };
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  const fixture = 'https://fixture.invalid';
  vi.stubEnv('NODE_ENV', 'test')
    .stubEnv('DATABASE_URL', 'postgresql://localhost/unavailable')
    .stubEnv('NEON_AUTH_ISSUER', fixture)
    .stubEnv('NEON_AUTH_AUDIENCE', fixture)
    .stubEnv('NEON_AUTH_JWKS_URI', fixture + '/.well-known/jwks.json')
    .stubEnv('LOG_LEVEL', 'fatal')
    .stubEnv('BREVO_API_KEY', 'fixture')
    .stubEnv('EMAIL_FROM', 'fixture@example.invalid');
  vi.doMock('../src/config/prisma', () => ({
    prisma: {
      outboxEvent: { findMany: async () => [event], updateMany },
      notification: {
        findUnique: async () => ({
          payload: { description: 'private detail' },
          owner: { preferences: opted, email: 'receiver@example.invalid', status: 'ACTIVE' },
        }),
      },
    },
  }));
  vi.stubGlobal('fetch', send);
  try {
    const { deliver } = await import('../src/modules/finance/jobs');
    await deliver();
    expect(updateMany.mock.lastCall![0].data.status).toBe('PENDING');
    event.attempts++;
    await deliver();
    expect(updateMany.mock.lastCall![0].data.status).toBe('COMPLETED');
    opted.emailNotifications = false;
    await deliver();
    expect(send).toHaveBeenCalledTimes(2);
    for (const [, options] of send.mock.calls) {
      expect(JSON.parse(options.body).headers.idempotencyKey).toBe(event.id);
      expect(options.body).not.toContain('private detail');
    }
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
