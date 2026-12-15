// Run interactively only, after confirming Brevo in development. Never record stdin.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';

const db = new URL(process.env.DATABASE_URL);
if (
  !process.stdin.isTTY ||
  db.hostname !== 'ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
  db.username !== 'unispent_api' ||
  db.pathname !== '/neondb' ||
  db.searchParams.get('sslmode') !== 'verify-full' ||
  process.env.NEON_AUTH_ISSUER !==
    'https://ep-royal-forest-bixbnngq.neonauth.c-5.ap-southeast-1.aws.neon.tech' ||
  process.env.NEON_AUTH_JWKS_URI !== process.env.NEON_AUTH_ISSUER + '/neondb/auth/.well-known/jwks.json'
) {
  throw Error('Interactive development terminal only');
}
const { createApp } = await import('../dist/app.js');
const { disconnectPrisma } = await import('../dist/config/prisma.js');
const server = createApp().listen(0, '127.0.0.1');
await once(server, 'listening');
const rl = createInterface({
  input: process.stdin,
  output: new Writable({
    write(_chunk, _enc, done) {
      done();
    },
  }),
  terminal: true,
});
async function hidden(label) {
  process.stdout.write(label + ' (hidden) ');
  const value = await rl.question('');
  console.log();
  return value.trim();
}
let stage;
async function call(path, body, status, cookie = '') {
  stage = path;
  const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
    method: body ? 'POST' : 'GET',
    body: JSON.stringify(body),
    redirect: 'manual',
    headers: { Origin: 'http://localhost:4000', 'Content-Type': 'application/json', cookie },
  });
  console.log(path, r.status);
  if (r.status !== status) throw Error();
  return r.headers
    .getSetCookie()
    .find((x) => x.startsWith('__Secure-neon-auth.session_token='))
    ?.split(';')[0];
}
try {
  const email = await hidden('Fresh controlled test inbox, creates a development account');
  const password = randomBytes(24).toString('hex');
  await call('auth/register', { name: 'Mail acceptance', email, password }, 202);
  await call('auth/login', { email, password }, 401);
  if ((await hidden('After first verification email arrives type received')) !== 'received') throw Error();
  await call('auth/resend', { email }, 202);
  await call('auth/verify-email', { email, otp: await hidden('Latest verification code') }, 200);
  const old = await call('auth/login', { email, password }, 200);
  await call('me', undefined, 200, old);
  await call('auth/forgot-password', { email }, 202);
  const replacement = randomBytes(24).toString('hex');
  await call('auth/reset-password', { email, otp: await hidden('Reset code'), password: replacement }, 200);
  await call('me', undefined, 401, old);
  const current = await call('auth/login', { email, password: replacement }, 200);
  await call('me', undefined, 200, current);
  await call('auth/logout', { all: true }, 200, current);
  await call('me', undefined, 401, current);
  console.log('Delivery, password reset and session denial verified.');
} catch {
  console.error('Acceptance stopped at', stage ?? 'input', 'without recording sensitive values.');
  process.exitCode = 1;
} finally {
  rl.close();
  server.close();
  await disconnectPrisma();
}
