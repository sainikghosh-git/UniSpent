// No credentials. Check both service availability and the two independent access barriers.
const web = 'https://unispent-staging-git-staging-shoorveer.vercel.app';
const api = 'https://unispent-api-staging.onrender.com';
for (const [base, path, status] of [
  [api, '/health', 200], [api, '/ready', 200], [api, '/api/v1/me', 403],
  [web, '/', 302], [web, '/api/v1/me', 302],
]) {
  try {
    const r = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(75000) });
    await r.body?.cancel();
    const redirect = r.headers.get('location');
    const ok = r.status === status && (base !== web ||
      (redirect && new URL(redirect).origin === 'https://vercel.com'));
    console.log(base === web ? 'Preview' : 'API', path, r.status, ok ? 'OK' : 'FAILED');
    if (!ok) process.exitCode = 1;
  } catch {
    console.error('Staging probe failed', path);
    process.exitCode = 1;
  }
}
