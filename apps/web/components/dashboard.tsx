'use client';
import { DailyBalance } from './daily-balance';
import Link from 'next/link';
import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Plus, CalendarDays } from 'lucide-react';
import { Read, useRead, useAccount, useDay, useMoney, useOptions, type Item } from '@/lib/account';
import { inr, query, shift, label } from '@/lib/utils';
import { Button, CTA, Field, Form, Empty, Issue } from './ui';
import type { Cycle } from './setup';
export type Safe = {
  balancePaise: string;
  fixedPaise: string;
  reservedPaise: string;
  payablePaise: string;
  availablePaise: string;
  dailyPaise: string | null;
  shortfallPaise: string;
  status: string;
  days: number;
  endExclusive?: string;
};
export type Budget = Item & {
  categoryId?: string;
  cycleId: string;
  spentPaise: string;
  limitPaise: string;
  effectiveLimitPaise: string;
  warning: boolean;
  alertThresholdPercent: number;
  active: boolean;
};
export type Goal = Item & {
  hasImage?: boolean;
  priority?: string;
  shoppingUrl?: string;
  targetPaise: string;
  reservedPaise: string;
  targetDate?: string;
  history: { action: string; amountPaise: string; createdAt: string; walletId: string }[];
};
type Point = { amountPaise: string; date: string; incomePaise: string };
type Stats = {
  expensePaise: string;
  incomePaise: string;
  averageDailyPaise: string;
  daily: Point[];
  previous: { expensePaise: string };
  categories: { label: string; categoryId?: string; amountPaise: string }[];
};
export type Overview = Stats & {
  privacyMode: boolean;
  safeToSpend: Safe;
  balancePaise: string;
  reservedPaise: string;
  owedPaise: string;
  owePaise: string;
  currentCycle: Cycle | null;
  distribution: { name: string; walletId: string; balancePaise: string; underfunded: boolean }[];
  forecast: { status: string; averageDailyPaise?: string; estimatedDaysRemaining: number | null };
  budgets: Budget[];
  savings: Goal[];
  alerts: Budget[];
  upcoming: { dueDate: string; label: string; amountPaise: string }[];
  recentTransactions: {
    id: string;
    kind: string;
    effectiveDate: string;
    amountPaise: string;
    description?: string;
  }[];
};
export function SafeCard({ s }: { s: Safe }) {
  const m = useMoney();
  return (
    <DailyBalance>
      {s.dailyPaise === null ? (
        <>
          <h2>{s.status === 'EXPIRED' ? 'Cycle ended' : 'Set up your allowance'}</h2>
          <p>Set your cycle dates to calculate a daily limit. You can still record expenses.</p>
          <Link href="/app/budgets">Plan your next allowance →</Link>
        </>
      ) : (
        <>
          <h2>{m(s.dailyPaise)}</h2>
          <p>
            {s.days} days left · until {s.endExclusive}
          </p>
          {BigInt(s.shortfallPaise) > 0n && <p>Shortfall {m(s.shortfallPaise)}</p>}
        </>
      )}
      <details>
        <summary>How it’s calculated</summary>
        <p>
          Included wallets {m(s.balancePaise)} less fixed costs {m(s.fixedPaise)}, reserves{' '}
          {m(s.reservedPaise)} and payables {m(s.payablePaise)}. Divide the available {m(s.availablePaise)} by
          remaining days, rounded down to paise with a zero floor. Expected income is excluded.
        </p>
      </details>
    </DailyBalance>
  );
}
type Row = { name: string; raw: string; to: string; cap?: string };
const colors = ['#059669', '#4684d6', '#de8b26', '#8e72d3', '#de6172', '#0c939e'];
function Plot({
  title,
  rows,
  kind = 'bars',
  caption,
}: {
  title: string;
  rows: Row[];
  kind?: 'bars' | 'line' | 'pie' | 'progress' | 'calendar';
  caption?: string;
}) {
  const p = useAccount(),
    m = useMoney();
  const data = rows.map((r, i) => ({ ...r, value: Number(r.raw) / 100, fill: colors[i % colors.length] })),
    max = Math.max(1, ...data.map((x) => x.value));
  const chart = kind === 'pie' && data.some((x) => x.value < 0) ? 'bars' : kind;
  const tip = (
    <Tooltip
      content={({ active, payload }) =>
        active && payload?.length ? (
          <div className="card">
            {payload[0].payload.name} · {inr(payload[0].payload.raw)}
          </div>
        ) : null
      }
    />
  );
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--edge)" />
      <XAxis
        dataKey="name"
        tick={{ fontSize: 11, fill: 'var(--sub)' }}
        minTickGap={32}
        tickFormatter={(s) => (/^\d{4}-/.test(s) ? s.slice(5) : s)}
      />
      <YAxis
        width={46}
        tick={{ fontSize: 11, fill: 'var(--sub)' }}
        tickFormatter={(n) => Intl.NumberFormat('en-IN', { notation: 'compact' }).format(n)}
      />
      {tip}
    </>
  );
  return (
    <article className="card stack plot">
      <h3>{title}</h3>
      {p.privacyMode ? (
        <p>Amounts hidden in privacy mode</p>
      ) : !rows.length ? (
        <Empty art="graph">
          {caption || 'No records yet'}.{' '}
          <Link
            href={
              kind === 'progress' ? (title.includes('Savings') ? '/app/savings' : '/app/budgets') : '/app/add'
            }
          >
            Get started →
          </Link>
        </Empty>
      ) : (
        <>
          {caption && <small>{caption}</small>}
          {chart === 'progress' ? (
            rows.map((r, i) => (
              <Link key={i} href={r.to}>
                {r.name} · {m(r.raw)} / {m(r.cap)}
                <progress
                  aria-label={r.name}
                  value={Math.max(0, Number(r.raw))}
                  max={Math.max(1, Number(r.cap))}
                />
              </Link>
            ))
          ) : chart === 'calendar' ? (
            <div className="heat">
              {data.map((x, i) => (
                <Link
                  key={i}
                  href={x.to}
                  title={x.name + ' · ' + m(x.raw)}
                  aria-label={x.name + ' · ' + m(x.raw)}
                  style={{
                    gridColumnStart: i ? undefined : String(((new Date(x.name).getUTCDay() + 6) % 7) + 1),
                    background:
                      'color-mix(in srgb,#10b981 ' + Math.max(4, (x.value / max) * 88) + '%,#eff6f4)',
                  }}
                >
                  {x.name.slice(-2)}
                </Link>
              ))}
            </div>
          ) : chart === 'pie' && !data.some((x) => x.value) ? (
            <p>No positive amounts yet</p>
          ) : (
            <div className="chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={1}
                initialDimension={{ width: 280, height: 214 }}
              >
                {chart === 'pie' ? (
                  <PieChart>
                    <Pie
                      data={data}
                      dataKey="value"
                      innerRadius="58%"
                      outerRadius="90%"
                      paddingAngle={2}
                      isAnimationActive={false}
                    />
                    {tip}
                  </PieChart>
                ) : chart === 'line' ? (
                  <LineChart data={data}>
                    {axes}
                    <Line
                      type="linear"
                      dataKey="value"
                      stroke="#10b981"
                      dot={rows.length < 12}
                      strokeWidth={3}
                      isAnimationActive={false}
                    />
                  </LineChart>
                ) : (
                  <BarChart data={data}>
                    {axes}
                    <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={52} isAnimationActive={false} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
          {chart === 'pie' && (
            <div className="row">
              {data.map((x, i) => (
                <Link href={x.to} key={i}>
                  <span style={{ color: x.fill }}>●</span> {x.name} {m(x.raw)}
                </Link>
              ))}
            </div>
          )}
          <details>
            <summary>View data & explore</summary>
            <div className="table">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <Link href={r.to}>{r.name} →</Link>
                      </td>
                      <td>
                        {m(r.raw)}
                        {r.cap ? ' / ' + m(r.cap) : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </article>
  );
}
function Charts({ d, filters }: { d: Overview; filters: Record<string, string> }) {
  const cat = useRead<Item[]>('/categories?limit=100', true),
    m = useMoney(),
    tx = (v = {}) => '/app/transactions' + query({ ...filters, ...v }),
    daily = d.daily.map((x) => ({
      name: x.date,
      raw: x.amountPaise,
      to: tx({ startDate: x.date, endExclusive: shift(x.date, 1) }),
    }));
  let sum = 0n;
  const pace = d.forecast.averageDailyPaise;
  return (
    <>
      <div className="spread">
        <h2>Financial insights</h2>
        <CTA to="/app/reports" secondary>
          Reports
        </CTA>
      </div>
      <small>
        Period filters apply to spending. Plans, balances and forecasts reflect the whole account.
      </small>
      <div className="columns">
        <Plot
          title="Category breakdown"
          kind="pie"
          rows={d.categories.map((x) => ({
            name: x.label,
            raw: x.amountPaise,
            to: tx({ categoryId: x.categoryId }),
          }))}
        />
        <Plot
          title="Daily spending"
          rows={daily}
          caption={'Average ' + m(d.averageDailyPaise) + ' per day'}
        />
        <Plot
          title="Spending trend"
          kind="line"
          caption="Cumulative net spending"
          rows={daily.map((x) => ({ ...x, raw: String((sum += BigInt(x.raw))) }))}
        />
        <Plot
          title="Income vs expenses"
          caption={'Previous period spending ' + m(d.previous.expensePaise)}
          rows={[
            { name: 'Income', raw: d.incomePaise, to: tx({ kind: 'INCOME' }) },
            { name: 'Expenses', raw: d.expensePaise, to: tx({ kind: 'EXPENSE' }) },
          ]}
        />
        <Plot
          title="Budget progress"
          kind="progress"
          rows={d.budgets.map((x) => ({
            name: x.categoryId
              ? cat.data?.data.find((c) => c.id === x.categoryId)?.label || 'Category'
              : 'Overall',
            raw: x.spentPaise,
            cap: x.effectiveLimitPaise,
            to: '/app/budgets',
          }))}
        />
        <Plot
          title="Savings progress"
          kind="progress"
          rows={d.savings
            .filter((x) => x.status !== 'ARCHIVED')
            .map((x) => ({ name: x.label, raw: x.reservedPaise, cap: x.targetPaise, to: '/app/savings' }))}
        />
        <Plot
          title="Spending calendar"
          kind="calendar"
          caption="Monday to Sunday · darker means higher spend"
          rows={daily}
        />
        <Plot
          title="Spending forecast"
          kind="line"
          caption={
            d.forecast.status === 'READY'
              ? (d.forecast.estimatedDaysRemaining ?? 'Unknown') +
                ' days at current pace · projected available funds'
              : label(d.forecast.status)
          }
          rows={
            pace && d.forecast.status === 'READY'
              ? Array.from({ length: Math.min(d.safeToSpend.days, 30) + 1 }, (_, i) => ({
                  name: 'Day ' + i,
                  raw: String(BigInt(d.safeToSpend.availablePaise) - BigInt(pace) * BigInt(i)),
                  to: '/app/budgets',
                }))
              : []
          }
        />
        <Plot
          title="Wallet distribution"
          kind="pie"
          rows={d.distribution.map((x) => ({
            name: x.name,
            raw: x.balancePaise,
            to: tx({ walletId: x.walletId }),
          }))}
        />
        <Plot
          title="Shared expenses"
          rows={[
            { name: 'You owe', raw: d.owePaise, to: '/app/splits' },
            { name: 'Owed to you', raw: d.owedPaise, to: '/app/splits' },
          ]}
        />
      </div>
    </>
  );
}
export default function Dashboard({ analytics = false }: { analytics?: boolean }) {
  const p = useAccount(),
    m = useMoney(),
    day = useDay(),
    o = useOptions(),
    [filters, set] = useState<Record<string, string>>({
      startDate: shift(day, -29),
      endExclusive: shift(day, 1),
    });
  return (
    <>
      <div className="spread">
        <h2>
          {analytics ? (
            'Spending analytics'
          ) : (
            <>
              Hi, {p.displayName || 'there'} <span aria-hidden="true">👋</span>
            </>
          )}
        </h2>
        <CTA to="/app/add">
          <Plus />
          Add transaction
        </CTA>
      </div>
      <div className="row tabs">
        {[1, 7, 30, 90].map((n) => (
          <Button
            key={n}
            variant={
              filters.startDate === shift(day, 1 - n) && filters.endExclusive === shift(day, 1)
                ? 'primary'
                : 'outline'
            }
            onClick={() => set({ ...filters, startDate: shift(day, 1 - n), endExclusive: shift(day, 1) })}
          >
            {n === 1 ? 'Today' : n + ' days'}
          </Button>
        ))}
        <small>
          {filters.startDate} – {shift(filters.endExclusive, -1)}
        </small>
      </div>
      <details>
        <summary>Custom dates, wallet & category</summary>
        <Issue error={o.error} />
        <Form
          key={query(filters)}
          submit="Apply filters"
          message=""
          run={(v) => {
            if (v.startDate >= v.endExclusive) throw Error('Select a valid period.');
            set(v);
          }}
        >
          <div className="filters">
            <Field name="startDate" title="From" type="date" defaultValue={filters.startDate} />
            <Field
              name="endExclusive"
              title="Until (exclusive)"
              type="date"
              defaultValue={filters.endExclusive}
            />
            <Field
              title="Wallet"
              name="walletId"
              options={[['', 'All wallets'], ...o.wallets]}
              optional
              defaultValue={filters.walletId}
            />
            <Field
              title="Category"
              name="categoryId"
              options={o.categories(undefined, 'All categories')}
              optional
              defaultValue={filters.categoryId}
            />
          </div>
        </Form>
      </details>
      <Read<Overview> path={(analytics ? '/analytics/overview' : '/dashboard/overview') + query(filters)}>
        {(d) => (
          <>
            {!d.distribution.length && (
              <div className="stack">
                <CTA to="/app/wallets">Create your first wallet</CTA>
                <small>
                  Expecting an existing wallet?{' '}
                  <Link href="/app/settings">Check your account in Settings</Link> before adding it again.
                </small>
              </div>
            )}
            <div className="columns">
              <SafeCard s={d.safeToSpend} />
              <div className="card columns totals">
                {[
                  ['Current balance', d.balancePaise],
                  ['Reserved', d.reservedPaise],
                  ['Income', d.incomePaise],
                  ['Personal spending', d.expensePaise],
                ].map(([n, v]) => (
                  <div key={n}>
                    <small>{n}</small>
                    <div className="stat">{m(v)}</div>
                  </div>
                ))}
              </div>
            </div>
            {!!d.alerts.length && (
              <Link href="/app/budgets" className="issue">
                {d.alerts.length} budget alerts · Review limits
              </Link>
            )}
            {d.distribution.some((x) => x.underfunded) && (
              <Link href="/app/savings" className="issue">
                A wallet no longer covers its reserves
              </Link>
            )}
            {analytics ? (
              <Read<Stats> path="/analytics/weekly-recap">
                {(r) => (
                  <div className="card">
                    Last seven complete days · Spent {m(r.expensePaise)} · Income {m(r.incomePaise)} · Prior
                    week {m(r.previous.expensePaise)}
                  </div>
                )}
              </Read>
            ) : (
              <div className="columns">
                <div className="card">
                  <div className="spread">
                    <h3>Recent activity</h3>
                    <Link href="/app/transactions">View all →</Link>
                  </div>
                  {d.recentTransactions.slice(0, 4).map((x) => (
                    <Link href={'/app/transactions?id=' + x.id} className="line spread" key={x.id}>
                      {x.description || label(x.kind)} <b>{m(x.amountPaise)}</b>
                    </Link>
                  ))}
                  {!d.recentTransactions.length && <Empty>No entries this period. {d.distribution.length > 0 && <Link href="/app/add">Record an expense or income</Link>}</Empty>}
                </div>
                <div className="card">
                  <div className="spread">
                    <h3>Upcoming bills</h3>
                    <Link aria-label="Recurring commitments" href="/app/recurring">
                      <CalendarDays />
                    </Link>
                  </div>
                  {d.upcoming.slice(0, 4).map((x, i) => (
                    <div key={i} className="line spread">
                      {x.label} · {x.dueDate}
                      <b>{m(x.amountPaise)}</b>
                    </div>
                  ))}
                  {!d.upcoming.length && (
                    <Empty art="clock">
                      No commitments due soon. <Link href="/app/recurring">Plan a bill</Link>
                    </Empty>
                  )}
                </div>
              </div>
            )}
            {!analytics && (
              <div className="card stack">
                <div className="spread">
                  <h3>Weekly review</h3>
                  <Link href="/app/analytics">Open analytics →</Link>
                </div>
                <Read<Stats> path="/analytics/weekly-recap">
                  {(r) => (
                    <p>
                      Last seven complete days · Spent {m(r.expensePaise)} · Income {m(r.incomePaise)}
                    </p>
                  )}
                </Read>
                <div className="row">
                  <CTA to="/app/add?mode=entry" secondary>
                    Smart Entry
                  </CTA>
                  <CTA to="/app/add?mode=scan" secondary>
                    Smart Scan
                  </CTA>
                  <CTA to="/app/savings" secondary>
                    Savings goals
                  </CTA>
                  <CTA to="/app/notifications" secondary>
                    Reminders
                  </CTA>
                </div>
              </div>
            )}
            <Charts d={d} filters={filters} />
          </>
        )}
      </Read>
    </>
  );
}
