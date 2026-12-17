'use client';
import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Bell,
  Wallet,
  ChartPie,
  Target,
  Users,
  CalendarClock,
  ShieldCheck,
  ChartLine,
  Check,
  CheckCheck,
  ArrowUpRight,
  SlidersHorizontal,
  BellRing,
  BellOff,
  RefreshCw,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAccount, useDay, useRead, useWrite } from '@/lib/account';
import { shift } from '@/lib/utils';
import { Issue, LoadingRows, Select } from './ui';
const kinds = {
  BUDGET_THRESHOLD: [
    'Budgets',
    ChartPie,
    'Budget alert',
    'Spending has reached your alert threshold.',
    'budgets',
    'Review budget',
  ],
  SAVINGS_GOAL: [
    'Savings',
    Target,
    'Savings reserved',
    'Your latest contribution is reflected in your goal.',
    'savings',
    'View progress',
  ],
  ALLOWANCE_RECEIVED: [
    'Allowance',
    Wallet,
    'Allowance received',
    'Your wallet activity has been updated.',
    'transactions',
    'View activity',
  ],
  EXPECTED_ALLOWANCE: [
    'Reminders',
    CalendarClock,
    'Allowance reminder',
    'Check your expected allowance date.',
    'budgets',
    'Check cycle',
  ],
  BILL_DUE: [
    'Reminders',
    CalendarClock,
    'Recurring reminder',
    'Review the next item on your schedule.',
    'recurring',
    'View schedule',
  ],
  INVITATION: [
    'Shared expenses',
    Users,
    'Invitation update',
    'Review your invitations and connections.',
    'friends',
    'View friends',
  ],
  GROUP_UPDATE: [
    'Shared expenses',
    Users,
    'Shared activity',
    'There’s a new update in your shared expenses.',
    'splits',
    'View groups',
  ],
  SETTLEMENT_RECEIVED: [
    'Shared expenses',
    Users,
    'Settlement received',
    'Review the update to your shared balance.',
    'splits',
    'Review split',
  ],
  SETTLEMENT_SENT: [
    'Shared expenses',
    Users,
    'Settlement sent',
    'Your settlement has been recorded.',
    'splits',
    'Review split',
  ],
  ACCOUNT_UPDATE: [
    'Account',
    ShieldCheck,
    'Account setup complete',
    'You can adjust your profile and preferences at any time.',
    'settings',
    'View settings',
  ],
  WEEKLY_RECAP: [
    'Reports',
    ChartLine,
    'Weekly recap ready',
    'See how your spending changed over the past week.',
    'analytics',
    'View analytics',
  ],
} as const;
type Notice = {
  id: string;
  type: keyof typeof kinds;
  payload?: { kind?: string; invitationId?: string };
  readAt: string | null;
  createdAt: string;
};
const categories = [...new Set(Object.values(kinds).map((x) => x[0]))];
function describe(x: Notice) {
  if (x.type === 'GROUP_UPDATE' && x.payload?.invitationId) return kinds.INVITATION;
  return (
    kinds[
      x.type === 'BILL_DUE' && x.payload?.kind === 'EXPECTED_ALLOWANCE' ? 'EXPECTED_ALLOWANCE' : x.type
    ] ?? kinds.ACCOUNT_UPDATE
  );
}
const feed = '/notifications?limit=100',
  preview = '/notifications?limit=5';
function useFeed() {
  const full = usePathname() === '/app/notifications';
  const q = useRead<Notice[]>(full ? feed : preview, full);
  const items = q.data?.data ?? [];
  return { q, items, count: q.data?.unreadCount ?? items.filter((x) => !x.readAt).length };
}
export function NotificationBell() {
  const { count, q } = useFeed(),
    [open, set] = useState(false),
    root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) set(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        set(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div ref={root} className="noticeDock">
      <button
        ref={trigger}
        className="btn square row relative"
        aria-label={'Notifications' + (q.data ? ', ' + count + ' unread' : '')}
        aria-expanded={open}
        onClick={() => {
          if (!open && q.isStale) void q.refetch();
          set(!open);
        }}
      >
        <Bell />
        {count > 0 && <sup>{count > 99 ? '99+' : count}</sup>}
      </button>
      {open && (
        <section
          aria-label="Recent notifications"
          className="noticePop"
          onClick={(e) => {
            if ((e.target as Element).closest('a')) set(false);
          }}
        >
          <Inbox compact />
          <Link className="noticeEnd" href="/app/notifications">
            View all notifications <ArrowUpRight />
          </Link>
        </section>
      )}
    </div>
  );
}
export function Notifications() {
  return <Inbox />;
}
function Inbox({ compact = false }: { compact?: boolean }) {
  const { q, items, count } = useFeed(),
    { timezone, privacyMode, id } = useAccount(),
    today = useDay(),
    write = useWrite(),
    cache = useQueryClient();
  const [filter, select] = useState('All'),
    [category, pick] = useState(''),
    [busy, set] = useState(''),
    [error, fail] = useState<unknown>();
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }),
    yesterday = shift(today, -1);
  const rows = items
    .filter(
      (x) =>
        (filter === 'All' || (filter === 'Read') === !!x.readAt) &&
        (!category || describe(x)[0] === category),
    )
    .slice(0, compact ? 5 : undefined);
  const groups = ['Today', 'Yesterday', 'Earlier'].map((title) => ({
    title,
    rows: rows.filter((x) => {
      const d = date.format(new Date(x.createdAt));
      return title === (d === today ? 'Today' : d === yesterday ? 'Yesterday' : 'Earlier');
    }),
  }));
  async function read(ref?: string) {
    if (busy) return;
    set(ref || 'all');
    fail(null);
    try {
      await write('/notifications/' + (ref ? ref + '/read' : 'read-all'), {}, 'POST', false);
      await Promise.all([feed, preview].map((path) => cache.invalidateQueries({ queryKey: [id, path] })));
    } catch (e) {
      fail(e);
    } finally {
      set('');
    }
  }
  return (
    <div className={'inbox' + (compact ? ' compact' : '')}>
      <div className="noticeHeading">
        {!compact && (
          <span className="noticeHero">
            <BellRing />
          </span>
        )}
        <div>
          <h2>
            {compact ? 'Notifications' : 'Notification centre'}{' '}
            {q.data && !q.error && <span role="status">{count} unread</span>}
          </h2>
          {!compact && <p>Updates, reminders and activity across your account.</p>}
        </div>
        {!compact && (
          <Link
            aria-label="Notification preferences"
            title="Notification preferences"
            className="btn outlineBtn"
            href="/app/settings?section=notifications"
          >
            <SlidersHorizontal />
            <span>Preferences</span>
          </Link>
        )}
      </div>
      <div className="noticeTools">
        {!compact && (
          <>
            <div className="noticeTabs">
              {['All', 'Unread', 'Read'].map((f) => (
                <button key={f} aria-pressed={f === filter} onClick={() => select(f)}>
                  {f}
                </button>
              ))}
            </div>
            <Select
              aria-label="Notification category"
              value={category}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
          </>
        )}
        <button className="readAll" disabled={!count || !!busy || !!q.error} onClick={() => void read()}>
          <CheckCheck />
          Mark all as read
        </button>
      </div>
      <Issue error={error} />
      {q.error ? (
        <div className="noticeBlank" role="alert">
          <BellOff />
          <h3>Couldn’t load notifications</h3>
          <p>Check your connection and try again.</p>
          <button className="btn outlineBtn" onClick={() => void q.refetch()}>
            <RefreshCw /> Try again
          </button>
        </div>
      ) : !q.data ? (
        <LoadingRows />
      ) : !rows.length ? (
        <div className="noticeBlank">
          <CheckCheck />
          <h3>
            {!items.length
              ? 'You’re all caught up'
              : filter === 'Unread' && !category
                ? 'No unread notifications'
                : 'No matching notifications'}
          </h3>
          <p>
            {items.length
              ? 'Try a different filter to see more activity.'
              : 'New alerts and reminders will appear here.'}
          </p>
          {items.length > 0 && (
            <button
              className="btn outlineBtn"
              onClick={() => {
                select('All');
                pick('');
              }}
            >
              Show all
            </button>
          )}
        </div>
      ) : (
        groups.map(
          ({ title, rows }) =>
            !!rows.length && (
              <section key={title}>
                <h3>{title}</h3>
                {rows.map((x) => {
                  const [kind, Icon, name, description, to, cta] = describe(x);
                  return (
                    <article key={x.id} className={'noticeLine' + (!x.readAt ? ' fresh' : '')}>
                      <span className="noticeIcon" data-kind={privacyMode ? 'Private' : kind}>
                        {privacyMode ? <ShieldCheck /> : <Icon />}
                      </span>
                      <div>
                        <div className="noticeTitle">
                          <strong>{privacyMode ? 'Private update' : name}</strong>
                          {!x.readAt && <span aria-label="Unread" role="img" />}
                        </div>
                        <p>{privacyMode ? 'Open the feature to review this update.' : description}</p>
                        <div className="noticeActions">
                          <Link href={'/app/' + to}>
                            {privacyMode ? 'View update' : cta}
                            <ArrowUpRight />
                          </Link>
                          {!x.readAt && (
                            <button disabled={!!busy} onClick={() => void read(x.id)}>
                              <Check />
                              Mark as read
                            </button>
                          )}
                        </div>
                      </div>
                      <time dateTime={x.createdAt}>
                        {new Date(x.createdAt).toLocaleString('en-IN', {
                          timeZone: timezone,
                          ...(title === 'Earlier' ? { day: 'numeric', month: 'short', year: 'numeric' } : {}),
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </time>
                    </article>
                  );
                })}
              </section>
            ),
        )
      )}
    </div>
  );
}
