import type { Cycle } from '@/components/setup';
import { z } from 'zod';
const base = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api/v1';
export type Profile = {
  id: string;
  accountHint: string;
  setupDraft?: {
    step: number;
    cycle?: Partial<Cycle>;
    wallets: {
      name: string;
      kind: string;
      openingBalancePaise: string;
      effectiveDate: string;
      includeInBudget: boolean;
    }[];
  };
  displayName: string | null;
  onboardingComplete: boolean;
  theme: string;
  privacyMode: boolean;
  timezone: string;
  lifestyle?: string;
  aiConsent: boolean;
  emailNotifications: boolean;
  retainReceipts: boolean;
  notificationPreferences: Record<string, boolean>;
  suggestedCategories: string[];
};
export type Envelope<T> = {
  data: T;
  pagination?: { hasMore: boolean; nextCursor: string | null };
  unreadCount?: number;
};
export type Payload = Record<string, unknown> | FormData;
export class Fault extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public until?: number,
  ) {
    super(message);
  }
}
// Store only deadlines, never credentials, paths or account identifiers.
function bucket(path: string, method: string) {
  if (path.startsWith('/auth/')) return 'auth';
  if (method === 'GET') return 'read';
  return 'write';
}
export function deadline(scope: string) {
  return Number(sessionStorage.getItem('wait:' + scope)) || 0;
}
function limited(until?: number, code?: string) {
  return new Fault(
    429,
    code === 'QUOTA_EXCEEDED'
      ? 'The daily processing limit has been reached. You can still add a transaction manually.'
      : 'This action is temporarily unavailable. Wait before trying again. Your request won’t be resent automatically.',
    code,
    until,
  );
}
export async function request<T>(
  path: string,
  method = 'GET',
  body?: Payload,
  key?: string,
  signal?: AbortSignal,
  binary = false,
) {
  if (!navigator.onLine) throw Error('You’re offline. Reconnect before continuing.');
  const scope = bucket(path, method);
  const group = ['/receipts/parse', '/ai/parse-expense'].includes(path)
    ? 'ai'
    : body instanceof FormData
      ? 'upload'
      : scope;
  const wait = Math.max(deadline(scope), deadline(group), deadline('provider'));
  if (wait > Date.now()) throw limited(wait);
  const multi = body instanceof FormData;
  const res = await fetch(base + path, {
    method,
    cache: 'no-store',
    credentials: 'include',
    signal,
    headers: {
      ...(!multi && body ? { 'Content-Type': 'application/json' } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: multi ? body : body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Fault(0, 'Couldn’t reach UniSpent. Check your connection and retry.');
  });
  if (res.ok && binary) return { data: (await res.blob()) as T };
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/') && path != '/me')
      window.dispatchEvent(new Event('expired'));
    const messages: Record<number, string> = {
      400: 'Check the fields and try again.',
      401: path.startsWith('/auth/')
        ? 'Check your credentials or request a fresh code. Verify your email before signing in.'
        : 'Please sign in again.',
      403: 'You don’t have permission. Check your consent settings or sign in again.',
      404: 'This item is missing or private.',
      409: 'This change conflicts with the current record. Refresh before retrying.',
      413: 'The file is too large.',
      415: 'This file type isn’t supported.',
      422: 'Check amounts, dates and required fields.',
      410: 'This download expired. Prepare a new file to continue.',
      503: 'This service is temporarily unavailable.',
    };
    const code = typeof json?.error?.code === 'string' ? json.error.code : '';
    if (res.status === 429) {
      const delay = res.headers.get('Retry-After');
      const end =
        delay && /^\d+$/.test(delay)
          ? Date.now() + Number(delay) * 1000
          : delay?.endsWith(' GMT')
            ? Date.parse(delay)
            : NaN;
      const until = Number.isFinite(end) && end > Date.now() ? end : undefined;
      const source = res.headers.get('X-RateLimit-Scope') || scope;
      if (until && ['auth', 'read', 'write', 'provider', 'ai', 'upload'].includes(source))
        sessionStorage.setItem('wait:' + source, String(Math.max(until, deadline(source))));
      throw limited(until, code);
    }
    if (path === '/me' && [502, 503, 504].includes(res.status))
      throw new Fault(res.status, 'We couldn’t check your session. Wait a moment and try again.', code);
    const hints: Record<string, string> = {
      INSUFFICIENT_FUNDS:
        'The selected wallet cannot cover this amount. Choose another wallet or reduce the amount.',
      INSUFFICIENT_FUNDS_FOR_RESERVATION:
        'Choose a smaller reserve or a wallet with enough unreserved funds.',
      POSSIBLE_DUPLICATE: 'A similar entry exists. Check your history before allowing a duplicate.',
      DUPLICATE_RECEIPT: 'This receipt has already been recorded. Review your transactions.',
      NONZERO_BALANCE: 'Transfer the remaining balance before archiving this wallet.',
      PAYMENT_NOT_CONFIRMED: 'Check the payment status. Failed or pending payments cannot be recorded.',
      REAUTHENTICATE: 'Sign out and sign back in before requesting deletion.',
    };
    throw new Fault(
      res.status,
      (Object.hasOwn(hints, code) ? hints[code] : undefined) ||
        messages[res.status] ||
        'We couldn’t confirm this request. Check activity before retrying.',
      code,
    );
  }
  return z
    .object({
      success: z.literal(true),
      data: z.union([z.array(z.object({}).passthrough()), z.object({}).passthrough()]),
      pagination: z.object({ hasMore: z.boolean(), nextCursor: z.string().nullable() }).optional(),
      unreadCount: z.number().optional(),
    })
    .parse(json) as Envelope<T>;
}
