import type { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FORWARD = [
  'content-type',
  'authorization',
  'cookie',
  'idempotency-key',
  'x-request-id',
  'if-match',
  'if-none-match',
  'origin',
] as const;

const SKIP_RESPONSE = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-length']);

function targetBase(): string {
  const raw = process.env.API_PROXY_TARGET || 'http://localhost:4000';
  const url = new URL(raw);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid API_PROXY_TARGET');
  return url.href.replace(/\/$/, '');
}

async function handle(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  let upstream: Response;
  try {
    const url = new URL(`/api/v1/${path.map(encodeURIComponent).join('/')}`, targetBase());
    url.search = request.nextUrl.search;
    const headers = new Headers();
    for (const name of FORWARD) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const stagingKey = process.env.STAGING_ACCESS_KEY;
    if (stagingKey) headers.set('x-staging-key', stagingKey);
    const hasBody = !['GET', 'HEAD'].includes(request.method);
    upstream = await fetch(url, {
      method: request.method,
      headers,
      redirect: 'manual',
      body: hasBody ? request.body : undefined,
      // Node fetch requires duplex for streaming request bodies.
      ...(hasBody ? { duplex: 'half' } : {}),
    } as RequestInit);
  } catch {
    return Response.json(
      { success: false, error: { code: 'BAD_GATEWAY', message: 'Couldn’t reach UniSpent. Check your connection and retry.' } },
      { status: 502 },
    );
  }
  const headers = new Headers();
  upstream.headers.forEach((value, name) => {
    if (!SKIP_RESPONSE.has(name.toLowerCase()) && name.toLowerCase() !== 'set-cookie') headers.set(name, value);
  });
  for (const cookie of upstream.headers.getSetCookie()) headers.append('set-cookie', cookie);
  headers.set('cache-control', upstream.headers.get('cache-control') || 'no-store');
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
}

export const GET = handle;
export const HEAD = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
