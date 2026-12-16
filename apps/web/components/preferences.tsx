'use client';
import {
  CircleUserRound,
  Palette,
  Bell,
  Tags,
  ShieldCheck,
  FileDown,
  Trash2,
  ChevronRight,
  FileText,
  Table2,
  ChartNoAxesCombined,
  Wallet,
  ArrowUpRight,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import {
  Guard,
  Action,
  List,
  Read,
  useOptions,
  useAccount,
  useDay,
  useMoney,
  useWrite,
  type Item,
} from '@/lib/account';
import { request } from '@/lib/api';
import { query, shift, label } from '@/lib/utils';
import { Field, Form, Sheet, Check, CTA, Empty, Issue, type Values } from './ui';
import { lifestyles } from './setup';
import { Logout } from './shell';
import { FAQ, Contact } from './marketing';
type Job = { format: string; id: string; expiresAt: string };
function Download({ filter }: { filter?: Values }) {
  const w = useWrite(),
    [job, set] = useState<Job>();
  const personal = !filter;
  return (
    <div className="stack">
      <Form
        submit="Prepare download"
        message=""
        run={async () =>
          set(
            await w<Job>(
              '/reports/exports',
              {
                ...(personal ? { scope: 'PERSONAL_DATA', format: 'JSON' } : filter),
                confirmUnmasked: true,
              },
              'POST',
              false,
            ),
          )
        }
      >
        <Check required>
          I understand the file includes unmasked private data. It reflects records at download time.
        </Check>
      </Form>
      {job && (
        <Form
          submit={'Download ' + job.format}
          message="File sent to your browser."
          run={async () => {
            const { data } = await request<Blob>(
              '/reports/exports/' + job.id + '/download',
              'GET',
              undefined,
              undefined,
              undefined,
              true,
            );
            const a = document.createElement('a'),
              url = URL.createObjectURL(data);
            a.download = 'unispent.' + job.format.toLowerCase();
            a.href = url;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 30000);
          }}
        >
          <small>Available until {new Date(job.expiresAt).toLocaleString()}</small>
        </Form>
      )}
    </div>
  );
}

type Summary = {
  incomePaise: string;
  expensePaise: string;
  refundPaise: string;
  categories: { label: string; amountPaise: string }[];
};
export function Reports() {
  const [filter, preview] = useState<Values>(),
    [scope, choose] = useState('TRANSACTIONS'),
    [format, select] = useState('PDF'),
    d = useDay(),
    o = useOptions(),
    m = useMoney();
  const daily = scope === 'ANALYTICS';
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (filter) {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [filter]);
  return (
    <>
      <div className="reportLead spread">
        <div>
          <h2>Financial reports</h2>
          <p>Review a period, then download a private copy in INR.</p>
        </div>
        <Link href="/app/settings?section=data" className="row">
          Personal data export <ArrowUpRight />
        </Link>
      </div>
      <div className="reportGrid">
        <div className="card stack" onChange={() => preview(undefined)}>
          <Issue error={o.error} />
          <Form
            message=""
            submit="Preview report"
            run={(v) => {
              if (
                v.startDate > v.through ||
                Date.parse(v.through) - Date.parse(v.startDate) >= 3660 * 86400000
              )
                throw Error('Choose a period of 1 to 3,660 days.');
              const { through, ...rest } = v;
              preview({ ...rest, scope, format, endExclusive: shift(through, 1) });
            }}
          >
            <fieldset className="stack">
              <legend>Report type</legend>
              {(
                [
                  ['TRANSACTIONS', FileText, 'Transactions', 'Each active entry and its gross amount.'],
                  ['ANALYTICS', ChartNoAxesCombined, 'Daily summary', 'Income and net expenses by day.'],
                ] as const
              ).map(([id, Icon, title, hint]) => (
                <button
                  type="button"
                  className="reportChoice"
                  key={id}
                  aria-pressed={id === scope}
                  onClick={() => {
                    if (id !== scope) {
                      choose(id);
                      preview(undefined);
                    }
                  }}
                >
                  <Icon />
                  <span>
                    <strong>{title}</strong>
                    <small>{hint}</small>
                  </span>
                </button>
              ))}
            </fieldset>
            <div className="columns">
              <Field title="From" type="date" name="startDate" defaultValue={shift(d, -29)} />
              <Field title="Through" type="date" name="through" defaultValue={d} />
              <Field title="Wallet" name="walletId" optional options={[['', 'All wallets'], ...o.wallets]} />
              <Field
                title="Category"
                name="categoryId"
                optional
                options={o.categories(undefined, 'All categories')}
              />
            </div>
            <Field
              title="File format"
              name="format"
              options={['PDF', 'CSV']}
              value={format}
              onChange={(e) => select(e.target.value)}
            />
            <small>
              {format === 'PDF'
                ? 'Printable totals and numeric rows.'
                : daily
                  ? 'Daily totals for a spreadsheet.'
                  : 'Spreadsheet with wallet IDs, descriptions, notes and payment methods.'}
            </small>
          </Form>
        </div>
        <div className="stack">
          <div
            tabIndex={-1}
            ref={panel}
            aria-label="Report preview"
            role="region"
            className="card stack reportPreview"
          >
            <h3 className="row">
              {format === 'PDF' ? <FileText /> : <Table2 />} {daily ? 'Daily summary' : 'Transactions'} ·{' '}
              {format}
            </h3>
            {filter ? (
              <Read<Summary>
                key={JSON.stringify(filter)}
                path={
                  '/analytics/trends' +
                  query({
                    startDate: filter.startDate,
                    endExclusive: filter.endExclusive,
                    walletId: filter.walletId,
                    categoryId: filter.categoryId,
                  })
                }
              >
                {(x) => (
                  <>
                    <small>
                      {filter.startDate} – {shift(filter.endExclusive, -1)} · inclusive
                    </small>
                    <dl>
                      {[
                        ['Income', x.incomePaise],
                        ['Net expenses', x.expensePaise],
                        ['Refunds', x.refundPaise],
                      ].map(([name, value]) => (
                        <div className="spread line" key={name}>
                          <dt>{name}</dt>
                          <dd>{m(value)}</dd>
                        </div>
                      ))}
                    </dl>
                    {x.categories.length > 0 && (
                      <details>
                        <summary>Net expenses by category</summary>
                        {x.categories.map((c, i) => (
                          <div className="spread line" key={i}>
                            {c.label}
                            <strong>{m(c.amountPaise)}</strong>
                          </div>
                        ))}
                      </details>
                    )}
                    <Download filter={filter} />
                  </>
                )}
              </Read>
            ) : (
              <>
                <p>
                  Preview income, net expenses and refunds here before exporting. Category totals appear when
                  spending is recorded.
                </p>
                <small>Both dates are included. You can narrow the report to a wallet or category.</small>
              </>
            )}
          </div>
          <Link className="card reportShortcut" href="/app/budgets">
            <Wallet />
            <span>
              <strong>Budget progress</strong>
              <small>Compare spending with your limits</small>
            </span>
            <ChevronRight />
          </Link>
        </div>
      </div>
    </>
  );
}
const sections = [
  ['profile', 'Profile', CircleUserRound, 'Student details and financial preferences'],
  ['appearance', 'Appearance & privacy', Palette, 'Display, device sounds and receipt storage'],
  ['notifications', 'Notifications', Bell, 'Choose the updates you want to receive'],
  ['categories', 'Categories', Tags, 'Organize expenses and income'],
  ['security', 'Security', ShieldCheck, 'Password, sign-in and active sessions'],
  ['data', 'Export my data', FileDown, 'Download your personal records'],
  ['deletion', 'Account deletion', Trash2, 'Request a review of your account'],
] as const;
export function Settings() {
  const p = useAccount(),
    w = useWrite(),
    [sound, set] = useState(false),
    params = useSearchParams();
  const [section, title, Icon, description] =
    sections.find(([id]) => params.get('section') === id) ?? sections[0];
  useEffect(() => set(localStorage.getItem('sounds') === 'yes'), []);
  return (
    <div className="settingsLayout">
      <label className="sectionSelect">
        Settings section
        <select
          value={section}
          onChange={(e) => window.history.pushState(null, '', '?section=' + e.target.value)}
        >
          {sections.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <nav aria-label="Settings sections">
        {sections.map(([key, name, I]) => (
          <Link
            key={key}
            href={'/app/settings?section=' + key}
            aria-current={key === section ? 'page' : undefined}
          >
            <I />
            {name}
          </Link>
        ))}
      </nav>
      <div className="settingsPane stack enter" key={section}>
        <div className="settingTitle">
          <Icon />
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        </div>
        {section === 'profile' && (
          <div className="card stack">
            <Form submit="Save profile" message="Profile saved." run={(v) => w('/me', v, 'PATCH')}>
              <Field
                title="Display name"
                name="displayName"
                maxLength={100}
                defaultValue={p.displayName || ''}
              />
              <Field
                title="Student lifestyle"
                name="lifestyle"
                options={lifestyles.map((x) => [x, x === 'PG' ? 'PG' : label(x)])}
                defaultValue={p.lifestyle}
              />
              <h3 className="line">Financial preferences</h3>
              <div className="spread">
                Currency <strong>INR · Indian rupee</strong>
              </div>
              <Field title="Time zone" name="timezone" defaultValue={p.timezone} />
              <small>Used for daily spending and allowance dates. For India, use Asia/Kolkata.</small>
            </Form>
            <Link className="row" href="/app/budgets">
              Manage allowance and budgets <ArrowUpRight />
            </Link>
          </div>
        )}
        {section === 'appearance' && (
          <div className="card stack">
            <Form
              submit="Save preferences"
              message="Preferences saved."
              run={(v) =>
                w(
                  '/me',
                  {
                    theme: v.theme,
                    privacyMode: !!v.privacyMode,
                    retainReceipts: !!v.retainReceipts,
                    aiConsent: !!v.aiConsent,
                  },
                  'PATCH',
                )
              }
            >
              <Field
                title="Theme"
                name="theme"
                options={['LIGHT', 'DARK', 'SYSTEM']}
                defaultValue={p.theme}
              />
              <Check
                checked={sound}
                onChange={(e) => {
                  set(e.target.checked);
                  localStorage.setItem('sounds', e.target.checked ? 'yes' : 'no');
                }}
              >
                Interaction sounds on this device
              </Check>
              <small>Sound changes take effect immediately.</small>
              <Check key={String(p.privacyMode)} name="privacyMode" defaultChecked={p.privacyMode}>
                Mask balances and charts
              </Check>
              <small>Editing and exporting can still reveal amounts.</small>
              <h3>Receipts and Smart Entry</h3>
              <Check name="retainReceipts" defaultChecked={p.retainReceipts}>
                Allow private original uploads
              </Check>
              <Check name="aiConsent" defaultChecked={p.aiConsent}>
                Allow external AI assistance when available
              </Check>
              <small>Originals require individual confirmation. External AI is pending review.</small>
            </Form>
          </div>
        )}
        {section === 'notifications' && (
          <div className="card stack">
            <Form
              submit="Save notifications"
              message="Notification preferences saved."
              run={(v) =>
                w(
                  '/me',
                  {
                    emailNotifications: !!v.email,
                    notificationPreferences: Object.fromEntries(
                      Object.keys(p.notificationPreferences).map((k) => [k, !!v[k]]),
                    ),
                  },
                  'PATCH',
                )
              }
            >
              {Object.entries(p.notificationPreferences).map(([k, x]) => (
                <Check key={k} name={k} defaultChecked={x}>
                  {label(k)}
                </Check>
              ))}
              <Check name="email" defaultChecked={p.emailNotifications}>
                Email updates
              </Check>
              <small>Email delivery requires configured mail and scheduling services.</small>
            </Form>
          </div>
        )}
        {section === 'categories' && (
          <div className="card stack">
            <div className="spread">
              <h3>Categories</h3>
              <Sheet primary trigger="Add category" title="Add category">
                <Form reset run={(v) => w('/categories', v)}>
                  <Field name="kind" title="Type" options={['EXPENSE', 'INCOME']} />
                  <Field name="label" title="Category" maxLength={100} />
                  <p>Suggestions · {p.suggestedCategories.join(', ') || 'Choose your own labels'}</p>
                </Form>
              </Sheet>
            </div>
            <List<Item> path="/categories?limit=100">
              {(xs) =>
                xs.length ? (
                  xs.map((c) => (
                    <div key={c.id} className="spread line">
                      <span>
                        {c.label} · {label(c.kind)}
                      </span>
                      {c.archived ? (
                        'Archived'
                      ) : (
                        <div className="row">
                          <Sheet title="Edit category" trigger="Edit">
                            <Form
                              run={(v) =>
                                w('/categories/' + c.id, { ...v, expectedVersion: c.version }, 'PATCH')
                              }
                            >
                              <Field title="Label" name="label" defaultValue={c.label} />
                            </Form>
                          </Sheet>
                          <Action
                            path={'/categories/' + c.id + '/archive'}
                            body={{ expectedVersion: c.version }}
                            confirm="Archive category?"
                          >
                            Archive
                          </Action>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <Empty>Add your first category</Empty>
                )
              }
            </List>
          </div>
        )}
        {section === 'security' && (
          <div className="card stack">
            <h3>Connected accounts</h3>
            <p>
              Google sign-in is managed by the identity provider. Linked account details are unavailable here.
            </p>
            <CTA to="/forgot-password" secondary>
              Reset password
            </CTA>
            <h3>Sessions</h3>
            <div className="row">
              <Logout />
              <Logout all />
            </div>
          </div>
        )}
        {section === 'data' && (
          <div className="card stack">
            <h3>Personal data · JSON</h3>
            <p>Includes profile, financial history, preferences and shared records. Keep the file private.</p>
            <Download />
            <Link href="/app/reports" className="row">
              PDF and CSV reports <ArrowUpRight />
            </Link>
          </div>
        )}
        {section === 'deletion' && (
          <div className="card stack removal">
            {' '}
            <p>
              Sign in again within five minutes of requesting. This revokes sessions and blocks access pending
              review. Final retention and erasure decisions are pending.
            </p>
            <Sheet title="Confirm deletion request" trigger="Request deletion">
              <Form
                submit="Revoke access and request deletion"
                message=""
                run={async () => {
                  const data = await w<{ status: string }>('/account', { confirm: true }, 'DELETE', false);
                  if (data.status === 'PENDING') {
                    localStorage.setItem('session-change', crypto.randomUUID());
                    location.replace('/deletion-pending');
                  }
                }}
              >
                <Check required>I understand I will lose access.</Check>
                <Field title="Type DELETE" pattern="DELETE" name="confirm" />
              </Form>
            </Sheet>
          </div>
        )}
      </div>
    </div>
  );
}
type Notice = Item & { title: string; readAt?: string; type: string; createdAt: string };
export function Notifications() {
  const [filter, set] = useState('ALL');
  return (
    <>
      <div className="spread">
        <Field
          title="Show notifications"
          options={['ALL', 'UNREAD', 'READ']}
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
        <Action path="/notifications/read-all">Mark all read</Action>
        <CTA to="/app/settings?section=notifications" secondary>
          Preferences
        </CTA>
      </div>
      <List<Notice> key={filter} path={'/notifications?state=' + filter}>
        {(xs) => {
          const rows = xs;
          return rows.length ? (
            rows.map((x) => (
              <div key={x.id} className="card spread">
                <div>
                  <Link
                    href={
                      '/app/' +
                      ((
                        {
                          WEEKLY_RECAP: 'analytics',
                          BILL_DUE: 'recurring',
                          GROUP_UPDATE: 'friends',
                          BUDGET_THRESHOLD: 'budgets',
                          ALLOWANCE_RECEIVED: 'transactions',
                        } as Record<string, string>
                      )[x.type] || 'splits')
                    }
                  >
                    {x.title} →
                  </Link>
                  <p>{new Date(x.createdAt).toLocaleString()}</p>
                </div>
                {x.readAt ? 'Read' : <Action path={'/notifications/' + x.id + '/read'}>Mark read</Action>}
              </div>
            ))
          ) : (
            <Empty>No matching notifications</Empty>
          );
        }}
      </List>
    </>
  );
}
export function Help() {
  return (
    <>
      <FAQ help />
      <div className="card stack" id="feedback">
        <h2>Feedback & support</h2>
        <Contact privatePage />
      </div>
    </>
  );
}
export function Admin() {
  return (
    <Guard>
      <main id="main" className="narrow">
        <h1>Operations</h1>
        <CTA to="/app" secondary>
          Back to dashboard
        </CTA>
        <Read<Record<string, number>> path="/admin/metrics">
          {(data) => (
            <>
              <div className="card">
                {Object.entries(data).map(([k, v]) => (
                  <div key={k} className="spread line">
                    {k.replace(/([A-Z])/g, ' $1')}
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              <h2>Feedback</h2>
              <List<Item & { message: string; type: string }> path="/admin/feedback">
                {(xs) =>
                  xs.length ? (
                    xs.map((x) => (
                      <div key={x.id} className="card">
                        <small>
                          {x.status} · {x.type}
                        </small>
                        <p>{x.message}</p>
                      </div>
                    ))
                  ) : (
                    <Empty>No feedback</Empty>
                  )
                }
              </List>
            </>
          )}
        </Read>
      </main>
    </Guard>
  );
}
