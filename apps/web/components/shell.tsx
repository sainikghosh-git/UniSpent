'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Plus,
  Wallet,
  ChartPie,
  ChartNoAxesCombined,
  Target,
  Repeat,
  Users,
  Contact,
  Bell,
  FileDown,
  Settings,
  LifeBuoy,
  Menu,
  X,
  Eye,
  EyeOff,
  LogOut,
} from 'lucide-react';
import { NotificationBell } from './notifications';
import { useQueryClient } from '@tanstack/react-query';
import { Guard, useAccount, useWrite } from '@/lib/account';
import { Brand, Button, Form } from './ui';
import { request } from '@/lib/api';
const menu = [
  ['', 'Dashboard', LayoutDashboard],
  ['transactions', 'Transactions', ArrowLeftRight],
  ['wallets', 'My wallets', Wallet],
  ['budgets', 'Smart budgets', ChartPie],
  ['analytics', 'Analytics', ChartNoAxesCombined],
  ['savings', 'Savings goals', Target],
  ['recurring', 'Recurring', Repeat],
  ['splits', 'Split expenses', Users],
  ['friends', 'Friends', Contact],
  ['notifications', 'Notifications', Bell],
  ['reports', 'Reports', FileDown],
  ['settings', 'Settings', Settings],
  ['help', 'Help & feedback', LifeBuoy],
] as const;
export function Logout({ all = false }) {
  const cache = useQueryClient();
  return (
    <Form
      submit={
        <>
          <LogOut />
          {all ? 'Sign out everywhere' : 'Sign out'}
        </>
      }
      message=""
      run={async () => {
        await request('/auth/logout', 'POST', { all });
        cache.clear();
        localStorage.setItem('session-change', crypto.randomUUID());
        location.replace('/login');
      }}
    />
  );
}
function Frame({ children }: { children: ReactNode }) {
  const path = usePathname(),
    p = useAccount(),
    w = useWrite(),
    [open, set] = useState(false);
  useEffect(() => {
    if (!open) return;
    const wide = matchMedia('(min-width:1001px)');
    const close = () => set(false);
    wide.addEventListener('change', close);
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set(false);
    };
    window.addEventListener('keydown', escape);
    document.querySelector<HTMLButtonElement>('.railClose')?.focus();
    return () => {
      wide.removeEventListener('change', close);
      window.removeEventListener('keydown', escape);
      document.querySelector<HTMLButtonElement>('.dock button')?.focus();
    };
  }, [open]);
  return (
    <div className="shell">
      <aside className={'rail ' + (open ? 'open' : '')}>
        <div className="spread">
          <Brand />
          <Button variant="ghost" className="railClose" onClick={() => set(false)} aria-label="Close menu">
            <X />
          </Button>
        </div>
        <Link
          className="btn primary mt-5 flex items-center justify-center gap-2"
          href="/app/add"
          onClick={() => set(false)}
        >
          <Plus /> Add transaction
        </Link>
        <nav>
          {menu.map(([slug, s, Icon]) => {
            const to = '/app' + (slug ? '/' + slug : '');
            return (
              <Link
                key={slug}
                href={to}
                aria-current={path === to ? 'page' : undefined}
                onClick={() => set(false)}
              >
                <Icon />
                {s}
              </Link>
            );
          })}
        </nav>
        <Logout />
      </aside>
      <div className="workspace" inert={open}>
        <header className="spread bar">
          <div className="mini">
            <Brand />
          </div>
          <h1>
            {menu.find(([s]) => s === path.split('/')[2])?.[1] ||
              (path === '/app' ? 'Dashboard' : 'Add transaction')}
          </h1>
          <div className="row">
            <Form
              message=""
              submit={
                p.privacyMode ? (
                  <>
                    <EyeOff />
                    <span className="sr-only">Show amounts</span>
                  </>
                ) : (
                  <>
                    <Eye />
                    <span className="sr-only">Hide amounts</span>
                  </>
                )
              }
              run={() => w('/me', { privacyMode: !p.privacyMode }, 'PATCH')}
            />
            <NotificationBell />
            <Link
              href="/app/settings"
              title={p.privacyMode ? undefined : p.accountHint}
              aria-label="Profile settings"
              className="avatar"
            >
              {p.displayName?.[0]?.toUpperCase() || 'U'}
            </Link>
          </div>
        </header>
        <main key={path} id="main" className="stack enter">
          {path === '/app/add' && (
            <Link href="/app/transactions" className="mini btn outlineBtn">
              ← Back to activity
            </Link>
          )}
          <h1 className={path === '/app/notifications' ? 'sr-only' : 'mini'}>
            {menu.find(([s]) => s === path.split('/')[2])?.[1] ||
              (path === '/app' ? 'Dashboard' : 'Add transaction')}
          </h1>
          {children}
        </main>
      </div>
      <nav inert={open} className="dock" aria-label="Quick navigation">
        {(
          [
            ['', 'Home', LayoutDashboard],
            ['transactions', 'Activity', ArrowLeftRight],
            ['add', 'Add', Plus],
            ['budgets', 'Budgets', ChartPie],
          ] as const
        ).map(([s, n, I]) => (
          <Link
            key={s}
            aria-current={path === '/app' + (s ? '/' + s : '') ? 'page' : undefined}
            href={'/app' + (s ? '/' + s : '')}
          >
            <I />
            {n}
          </Link>
        ))}
        <button onClick={() => set(!open)} aria-expanded={open}>
          <Menu />
          More
        </button>
      </nav>
    </div>
  );
}
export default function Shell({ children }: { children: ReactNode }) {
  return (
    <Guard>
      <Frame>{children}</Frame>
    </Guard>
  );
}
