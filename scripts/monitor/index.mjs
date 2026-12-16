// No credentials. Check both service availability and the two independent access barriers.
const web = 'https://unispent-staging-git-staging-shoorveer.vercel.app';
const api = 'https://unispent-api-staging.onrender.com';
export async function probe() {
  let healthy = true;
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
      if (!ok) healthy = false;
    } catch {
      console.error('Staging probe failed', path);
      healthy = false;
    }
  }
  return healthy;
}

// Neon strips incoming client x-neon-* headers before dispatching trigger deliveries.
export default {
  async fetch(request) {
    const id = request.headers.get('x-neon-trigger-invocation-id');
    if (process.env.NEON_BRANCH_ID !== 'br-odd-salad-bitx6m07' ||
        request.method !== 'POST' || new URL(request.url).pathname !== '/availability' || !id)
      return new Response(null, {status:401});
    const event = await request.json().catch(()=>null);
    if (event?.version !== 1 || event.invocation_id !== id || event.trigger?.type !== 'schedule' ||
        event.trigger.name !== 'unispent-availability' || !Number.isFinite(Date.parse(event.data?.scheduled_at)))
      return new Response(null, {status:403});
    const ok = await probe();
    console[ok ? 'info' : 'error'](ok ? 'unispent-availability-ok' : 'unispent-availability-failed');
    return new Response(null, {status:ok ? 204 : 503});
  },
};
