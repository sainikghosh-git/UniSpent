'use client';
import { createContext, useContext, useRef, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { request, Fault, type Profile, type Payload } from './api';
import { inr, label, query, today } from './utils';
import { Form, Issue, Loading, LoadingRows, type Option } from '@/components/ui';
import { theme } from '@/components/providers';
import Link from 'next/link';
import { CircleCheck, X } from 'lucide-react';
import { feedback, type Notice } from './feedback';

const Announce = createContext<(notice: Notice) => void>(() => {});
function Feedback({ children }: { children: ReactNode }) {
  const [notice, show] = useState<Notice>();
  const [hover, setHover] = useState(false);
  const [focused, setFocus] = useState(false);
  const paused = hover || focused;
  const { privacyMode } = useAccount();
  useEffect(() => {
    if (!notice || paused) return;
    const timer = setTimeout(() => show(undefined), 8000);
    return () => clearTimeout(timer);
  }, [notice, paused]);
  function dismiss() {
    show(undefined);
    setHover(false);
    setFocus(false);
  }
  return (
    <Announce.Provider value={show}>
      {children}
      <div aria-live="polite" aria-atomic="true">
        {notice && (
          <aside
            className="confirmation"
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') dismiss();
            }}
          >
            <CircleCheck aria-hidden="true" />
            <div>
              <strong>{notice.title}</strong>
              {!privacyMode && <NoticeDetail notice={notice} />}
              {(notice.activity || notice.walletId) && (
                <Link onClick={dismiss} href={notice.activity ? '/app/transactions' : '/app/wallets'}>
                  {notice.activity ? 'View activity' : 'View wallets'}
                </Link>
              )}
            </div>
            <button type="button" aria-label="Dismiss confirmation" onClick={dismiss}>
              <X />
            </button>
          </aside>
        )}
      </div>
    </Announce.Provider>
  );
}

function NoticeDetail({ notice: n }: { notice: Notice }) {
  const q = useRead<Item[]>(n.walletId ? '/wallets?limit=100' : '', true);
  const wallet = (id?: string) => q.data?.data.find((w) => w.id === id);
  const source = wallet(n.walletId);
  const balance = n.balance && !q.isFetching && !q.isError && !q.isStale && source?.balancePaise;
  return (
    <>
      <div>
        {n.detail}
        {n.walletId && <> {source?.name || 'your wallet'}</>}
        {n.destination && <> to {wallet(n.destination)?.name || 'the destination wallet'}</>}
      </div>
      {balance && (
        <div>
          Current balance <b>{inr(balance)}</b>
        </div>
      )}
    </>
  );
}

const Account = createContext<Profile | null>(null);
// Public navigation needs only the verified destination. No profile or credential is persisted.
export function useDestination(enabled = true) {
  const q = useQuery({
    queryKey: ['session-destination'],
    enabled,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: (query) =>
      !(query.state.error instanceof Fault && query.state.error.status === 429),
    queryFn: async () => {
      try {
        const { data } = await request<Profile>('/me');
        return data.onboardingComplete ? '/app' : '/onboarding';
      } catch (error) {
        if (error instanceof Fault && error.status === 401) return null;
        throw error;
      }
    },
  });
  const { refetch } = q;
  useEffect(() => {
    if (!enabled) return;
    const restore = (e: StorageEvent) => {
      if (e.key === 'session-change') void refetch();
    };
    window.addEventListener('storage', restore);
    return () => window.removeEventListener('storage', restore);
  }, [enabled, refetch]);
  return {
    destination: q.error ? null : q.data,
    checking: enabled && !q.isFetchedAfterMount,
    error: q.error,
    refetch,
  };
}
export function Guard({ children, setup = false }: { children: ReactNode; setup?: boolean }) {
  const cache = useQueryClient();
  useEffect(() => {
    function sessionChanged(e: StorageEvent) {
      if (e.key === 'session-change') {
        cache.clear();
        location.reload();
      }
    }
    window.addEventListener('storage', sessionChanged);
    return () => window.removeEventListener('storage', sessionChanged);
  }, [cache]);
  const q = useQuery({
    queryKey: ['me'],
    // Keep one live check in flight across Strict Mode's immediate remount.
    queryFn: () => request<Profile>('/me'),
    staleTime: 0,
    refetchOnWindowFocus: (query) =>
      !(query.state.error instanceof Fault && query.state.error.status === 429),
    retry: false,
  });
  const user = q.data?.data,
    first = useRef<string | null>(null);
  useEffect(() => {
    if (q.error instanceof Fault && q.error.status === 401) {
      cache.clear();
      location.replace('/session-expired');
      return;
    }
    if (!q.isFetchedAfterMount || !user) return;
    if (first.current && first.current !== user.id) {
      cache.clear();
      location.reload();
      return;
    }
    first.current = user.id;
    theme(user.theme);
    if (user.onboardingComplete === setup) location.replace(setup ? '/app' : '/onboarding');
  }, [q.error, q.isFetchedAfterMount, user, setup, cache]);
  if (q.error)
    return (
      <main className="narrow">
        <Issue error={q.error} retry={() => void q.refetch()} />
      </main>
    );
  if (
    !q.isFetchedAfterMount ||
    !user ||
    user.onboardingComplete === setup ||
    (first.current && first.current !== user.id)
  )
    return (
      <main className="narrow">
        <LoadingRows />
      </main>
    );
  return (
    <Account.Provider value={user}>
      <Feedback key={user.id}>{children}</Feedback>
    </Account.Provider>
  );
}
export function useAccount() {
  const p = useContext(Account);
  if (!p) throw Error('Session required');
  return p;
}
export function useRead<T>(path: string, all = false) {
  const p = useAccount();
  return useQuery({
    queryKey: [p.id, path, all],
    queryFn: async ({ signal }) => {
      const first = await request<T>(path, 'GET', undefined, undefined, signal);
      let cursor = first.pagination?.nextCursor;
      const seen = new Set<string>();
      while (all && cursor && Array.isArray(first.data)) {
        if (seen.has(cursor)) throw Error('Could not load the remaining options. Please retry.');
        seen.add(cursor);
        const page = await request<unknown[]>(
          path + (path.includes('?') ? '&' : '?') + 'cursor=' + encodeURIComponent(cursor),
          'GET',
          undefined,
          undefined,
          signal,
        );
        first.data.push(...page.data);
        cursor = page.pagination?.nextCursor;
      }
      return first;
    },
    enabled: Boolean(path),
  });
}
export function useWrite() {
  const cache = useQueryClient(),
    p = useAccount(),
    announce = useContext(Announce),
    keys = useRef(new Map<string, string>());
  return async function write<T = Record<string, unknown>>(
    path: string,
    body: Payload = {},
    method = 'POST',
    refresh = true,
  ) {
    const fingerprint =
      method +
      path +
      JSON.stringify(
        body instanceof FormData
          ? [...body].map(([k, v]) => [k, v instanceof File ? [v.size, v.lastModified, v.name] : v])
          : body,
      );
    const key = keys.current.get(fingerprint) ?? crypto.randomUUID();
    keys.current.set(fingerprint, key);
    const result = await request<T>(path, method, body, key);
    keys.current.delete(fingerprint);
    if (refresh) {
      if (path === '/me' || path === '/onboarding') cache.setQueryData(['me'], result);
      else void cache.invalidateQueries({ queryKey: [p.id] });
    }
    if (refresh && !(body instanceof FormData)) {
      const notice = feedback(path, method, result.data, body);
      if (notice) announce(p.privacyMode ? { title: notice.title } : notice);
    }
    return result.data;
  };
}
export function useMoney() {
  const { privacyMode } = useAccount();
  return (n?: string | bigint | null) => (privacyMode ? '••••' : inr(n));
}
export function useDay() {
  return today(useAccount().timezone);
}
export type Item = {
  id: string;
  label: string;
  kind: string;
  balancePaise?: string;
  name: string;
  status: string;
  archived?: boolean;
  version: number;
};
export function choices(rows?: Item[], blank?: string): Option[] {
  return [
    ...(blank ? [['', blank] as [string, string]] : []),
    ...(rows || [])
      .filter((x) => !x.archived && x.status !== 'ARCHIVED')
      .map((x) => [x.id, x.label || x.name || label(x.kind)] as [string, string]),
  ];
}
export function useOptions() {
  const w = useRead<Item[]>('/wallets?limit=100', true),
    c = useRead<Item[]>('/categories?limit=100', true);
  const wallets = choices(w.data?.data);
  return {
    wallets,
    walletChoices: wallets.length === 1 ? wallets : [['', 'Choose a wallet'] as Option, ...wallets],
    balances: w.data?.data,
    categoryRows: c.data?.data,
    categories: (kind?: string, blank = 'No category') =>
      choices(
        c.data?.data.filter((x) => !kind || x.kind === kind),
        blank,
      ),
    error: w.error || c.error,
    loading: w.isLoading || c.isLoading,
  };
}
export function Read<T>({ path, children }: { path: string; children: (data: T) => ReactNode }) {
  const q = useRead<T>(path, path.includes('/members?'));
  return q.error ? (
    <Issue error={q.error} retry={() => void q.refetch()} />
  ) : q.data ? (
    <>{children(q.data.data)}</>
  ) : path.startsWith('/dashboard/') ? (
    <LoadingRows />
  ) : (
    <Loading />
  );
}
export function List<T>({ path, children }: { path: string; children: (rows: T[]) => ReactNode }) {
  const [cursors, set] = useState<string[]>([]),
    cursor = cursors.at(-1),
    q = useRead<T[]>(path + (cursor ? (path.includes('?') ? '&' : '?') + query({ cursor }).slice(1) : '')),
    next = q.data?.pagination?.nextCursor;
  return (
    <div className="stack">
      {q.error ? (
        <Issue error={q.error} retry={() => void q.refetch()} />
      ) : q.data ? (
        children(q.data.data)
      ) : (
        <Loading />
      )}
      <div className="row">
        {(cursor || next) && <small aria-live="polite">Page {cursors.length + 1}</small>}
        {cursor && (
          <button className="btn outlineBtn" onClick={() => set(cursors.slice(0, -1))}>
            Previous
          </button>
        )}
        {next && (
          <button className="btn outlineBtn" onClick={() => set([...cursors, next])}>
            Next page
          </button>
        )}
      </div>
    </div>
  );
}
export function Action({
  path,
  body = {},
  method,
  children,
  confirm,
}: {
  path: string;
  body?: Payload;
  method?: string;
  children: ReactNode;
  confirm?: string;
}) {
  const write = useWrite();
  return (
    <Form
      submit={children}
      message=""
      run={() => {
        if (!confirm || window.confirm(confirm)) return write(path, body, method);
      }}
    />
  );
}
