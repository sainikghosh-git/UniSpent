'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';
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
function Export({ personal = false }: { personal?: boolean }) {
  const w = useWrite(),
    [job, set] = useState<Job>(),
    [filter, preview] = useState<Values>(),
    d = useDay(),
    o = useOptions(),
    m = useMoney();
  return (
    <div className="card stack">
      <h3>{personal ? 'Personal data · JSON' : 'Export a report'}</h3>
      {!personal && (
        <>
          <Issue error={o.error} />
          <Form
            message=""
            submit="Preview report"
            run={(v) => {
              if (v.startDate >= v.endExclusive) throw Error('Choose an end after the start.');
              set(undefined);
              preview(v);
            }}
          >
            <div className="columns">
              <Field title="Scope" name="scope" options={['TRANSACTIONS', 'ANALYTICS']} />
              <Field title="Format" name="format" options={['PDF', 'CSV']} />
              <Field title="From" type="date" name="startDate" defaultValue={shift(d, -29)} />
              <Field title="Until (exclusive)" type="date" name="endExclusive" defaultValue={shift(d, 1)} />
              <Field title="Wallet" name="walletId" optional options={[['', 'All'], ...o.wallets]} />
              <Field title="Category" name="categoryId" optional options={o.categories(undefined, 'All')} />
            </div>
          </Form>
        </>
      )}
      {filter && (
        <Read<{ expensePaise: string; incomePaise: string }>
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
            <p>
              {filter.format} · {filter.scope} · {filter.startDate} until {filter.endExclusive}. Ledger totals
              · Income {m(x.incomePaise)} · Spending {m(x.expensePaise)}
            </p>
          )}
        </Read>
      )}
      {(personal || filter) && (
        <Form
          key={JSON.stringify(filter)}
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
      )}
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
export function Reports() {
  return <Export />;
}
export function Settings() {
  const p = useAccount(),
    w = useWrite(),
    [sound, set] = useState(false);
  useEffect(() => set(localStorage.getItem('sounds') === 'yes'), []);
  return (
    <>
      <div className="gridCards">
        <div className="card stack">
          <h3>Profile · INR</h3>
          <Form run={(v) => w('/me', v, 'PATCH')}>
            <Field
              title="Display name"
              name="displayName"
              maxLength={100}
              defaultValue={p.displayName || ''}
            />
            <Field title="Lifestyle" name="lifestyle" options={lifestyles} defaultValue={p.lifestyle} />
            <Field title="Time zone" name="timezone" defaultValue={p.timezone} />
          </Form>
        </div>
        <div className="card stack">
          <h3>Appearance</h3>
          <Form
            submit="Save preferences"
            run={(v) =>
              w(
                '/me',
                {
                  theme: v.theme,
                  privacyMode: !!v.privacyMode,
                  aiConsent: !!v.aiConsent,
                  retainReceipts: !!v.retainReceipts,
                },
                'PATCH',
              )
            }
          >
            <Field title="Theme" name="theme" options={['LIGHT', 'DARK', 'SYSTEM']} defaultValue={p.theme} />
            <Check
              checked={sound}
              onChange={(e) => {
                set(e.target.checked);
                localStorage.setItem('sounds', e.target.checked ? 'yes' : 'no');
              }}
            >
              Interaction sounds on this device
            </Check>
            <Check name="privacyMode" defaultChecked={p.privacyMode}>
              Mask balances and charts
            </Check>
            <Check name="retainReceipts" defaultChecked={p.retainReceipts}>
              Allow private original uploads
            </Check>
            <Check name="aiConsent" defaultChecked={p.aiConsent}>
              Allow external AI assistance when available
            </Check>
            <small>
              External AI is pending review. Originals still require individual confirmation. Privacy mode
              hides summaries. Editing and exporting can reveal amounts.
            </small>
          </Form>
        </div>
        <div className="card stack">
          <h3>Notification preferences</h3>
          <Form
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
            <small>Delivery requires configured mail and scheduling services.</small>
          </Form>
        </div>
      </div>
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
                          run={(v) => w('/categories/' + c.id, { ...v, expectedVersion: c.version }, 'PATCH')}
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
      <div className="card stack">
        <h3>Account security</h3>
        <div className="row">
          <CTA to="/forgot-password" secondary>
            Reset password
          </CTA>
          <Logout />
          <Logout all />
        </div>
      </div>
      <Export personal />
      <div className="card stack">
        <h3>Request account deletion</h3>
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
    </>
  );
}
type Notice = Item & { title: string; readAt?: string; type: string; createdAt: string };
export function Notifications() {
  const [filter, set] = useState('ALL');
  return (
    <>
      <div className="spread">
        <Field
          title="Show on page"
          options={['ALL', 'UNREAD', 'READ']}
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
        <Action path="/notifications/read-all">Mark all read</Action>
        <CTA to="/app/settings" secondary>
          Preferences
        </CTA>
      </div>
      <List<Notice> path="/notifications">
        {(xs) => {
          const rows = xs.filter((x) => filter === 'ALL' || !!x.readAt === (filter === 'READ'));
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
      <div className="card stack">
        <h3>Getting started</h3>
        <p>
          Set a cycle in Smart budgets. Add real opening balances in My wallets, then record purchases in Add
          transaction. Use a single bank wallet for linked UPI purchases.
        </p>
        <CTA to="/how-it-works" secondary>
          Read the guide
        </CTA>
      </div>
      <FAQ />
      <div className="card stack">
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
