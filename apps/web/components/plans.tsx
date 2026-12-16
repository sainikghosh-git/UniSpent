'use client';
import { useState } from 'react';
import {
  Action,
  Read,
  List,
  useRead,
  useAccount,
  useDay,
  useMoney,
  useOptions,
  useWrite,
  type Item,
} from '@/lib/account';
import { label, rupees } from '@/lib/utils';
import { SafeCard, type Safe, type Goal, type Budget, type Overview } from './dashboard';
import { CycleFields, WalletFields, type Cycle } from './setup';
import { Form, Field, Check, Sheet, Empty, Issue } from './ui';
import { methods } from './activity';
type Wallet = Item & {
  balancePaise: string;
  includeInBudget: boolean;
  history: { entryId: string; event: string; effectiveDate: string; deltaPaise: string }[];
};
function Close({
  path,
  x,
  verb = 'archive',
}: {
  path: string;
  x: { id: string; version: number };
  verb?: string;
}) {
  return (
    <Action
      confirm={label(verb) + ' this item?'}
      path={'/' + path + '/' + x.id + '/' + verb}
      body={{ expectedVersion: x.version }}
    >
      {label(verb)}
    </Action>
  );
}
export function Wallets() {
  const w = useWrite(),
    d = useDay(),
    o = useOptions(),
    m = useMoney();
  return (
    <>
      <div className="row">
        <Sheet primary title="New wallet" trigger="Add wallet">
          <Form reset run={(v) => w('/wallets', { ...v, includeInBudget: !!v.includeInBudget })}>
            <WalletFields />
          </Form>
        </Sheet>
        {o.wallets.length > 1 && (
          <Sheet trigger="Transfer" title="Record a transfer">
            <Form
              reset
              submit="Record transfer"
              run={(v) => {
                if (v.fromWalletId === v.toWalletId) throw Error('Choose different wallets.');
                return w('/transfers', v);
              }}
            >
              <p>Record money already moved. No payment is initiated.</p>
              <Field title="From" name="fromWalletId" options={o.wallets} />
              <Field title="To" name="toWalletId" options={o.wallets} />
              <Field title="Amount" name="amountPaise" money />
              <Field title="Date" name="effectiveDate" type="date" max={d} defaultValue={d} />
              <Field title="Note" name="description" optional />
            </Form>
          </Sheet>
        )}
      </div>
      <Issue error={o.error} />
      <Read<Overview> path="/dashboard/overview">
        {(x) => (
          <div className="balance">
            Active balance<h2>{m(x.balancePaise)}</h2>
            <p>Reserved {m(x.reservedPaise)}</p>
          </div>
        )}
      </Read>
      <List<Wallet> path="/wallets?limit=100">
        {(xs) =>
          !xs.length ? (
            <Empty>Start with cash or a manually tracked bank balance.</Empty>
          ) : (
            <div className="gridCards">
              {xs.map((x) => {
                const base = '/wallets/' + x.id;
                return (
                  <div className="card stack" key={x.id}>
                    <small>
                      {label(x.kind)} · {x.status}
                    </small>
                    <h3>{x.name}</h3>
                    <strong className="stat">{m(x.balancePaise)}</strong>
                    <p>{x.includeInBudget ? 'Included in budget' : 'Excluded from budget'}</p>
                    {BigInt(x.balancePaise) < 0n && (
                      <p className="issue">
                        Negative balance. Check the history against your actual balance.
                      </p>
                    )}
                    <div className="row">
                      <Sheet title={x.name + ' history'} trigger="History">
                        <Read<Wallet> path={base}>
                          {(a) => (
                            <>
                              {a.history.map((h) => (
                                <div key={h.entryId} className="spread line">
                                  {h.effectiveDate} · {label(h.event)} <b>{m(h.deltaPaise)}</b>
                                </div>
                              ))}
                              {!a.history.length && <Empty>No postings yet</Empty>}
                            </>
                          )}
                        </Read>
                      </Sheet>
                      {x.status === 'ACTIVE' && (
                        <>
                          <Sheet title="Edit wallet" trigger="Edit">
                            <Form
                              run={(v) =>
                                w(
                                  base,
                                  {
                                    name: v.name,
                                    includeInBudget: !!v.includeInBudget,
                                    expectedVersion: x.version,
                                  },
                                  'PATCH',
                                )
                              }
                            >
                              <Field title="Name" name="name" defaultValue={x.name} />
                              <Check name="includeInBudget" defaultChecked={x.includeInBudget}>
                                Include in budget
                              </Check>
                            </Form>
                          </Sheet>
                          <Sheet title="Reconcile wallet" trigger="Adjust">
                            <Form
                              submit="Record adjustment"
                              run={(v) => {
                                const delta = (v.direction === 'SUBTRACT' ? '-' : '') + v.amount;
                                const negative = BigInt(x.balancePaise) + BigInt(delta) < 0n;
                                if (negative && !confirm('This may leave a negative balance. Continue?'))
                                  throw Error('Adjustment cancelled.');
                                return w(base + '/adjust', {
                                  deltaPaise: delta,
                                  reason: v.reason,
                                  effectiveDate: v.date,
                                  confirmNegative: negative,
                                });
                              }}
                            >
                              <Field title="Direction" options={['ADD', 'SUBTRACT']} name="direction" />
                              <Field title="Difference" name="amount" money />
                              <Field title="Reason" name="reason" />
                              <Field type="date" title="Date" name="date" defaultValue={d} max={d} />
                            </Form>
                          </Sheet>
                          <Close path="wallets" x={x} />
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        }
      </List>
    </>
  );
}
export function Savings() {
  const w = useWrite(),
    m = useMoney(),
    o = useOptions();
  function editor(g?: Goal) {
    return (
      <Sheet primary={!g} trigger={g ? 'Edit' : 'New goal'} title="Savings goal">
        <Form
          run={(v) =>
            w('/savings' + (g ? '/' + g.id : ''), { ...v, expectedVersion: g?.version }, g ? 'PATCH' : 'POST')
          }
        >
          <Field title="Goal" name="label" defaultValue={g?.label} />
          <Field money title="Target" name="targetPaise" defaultValue={g ? rupees(g.targetPaise) : ''} />
          <Field
            title="Target date (optional)"
            type="date"
            name="targetDate"
            optional
            defaultValue={g?.targetDate}
          />
        </Form>
      </Sheet>
    );
  }
  return (
    <>
      <div className="spread">
        <p>Reserving keeps money in your wallet and lowers what’s safe to spend.</p>
        {editor()}
      </div>
      <Issue error={o.error} />
      <List<Goal> path="/savings">
        {(rows) =>
          rows.length ? (
            rows.map((g) => (
              <div key={g.id} className="card stack">
                <h3>
                  {g.label} · {label(g.status)}
                </h3>
                <p>
                  {m(g.reservedPaise)} of {m(g.targetPaise)} · {g.targetDate || 'No deadline'}
                </p>
                {m(g.targetPaise) !== '••••' && (
                  <progress value={Number(g.reservedPaise)} max={Number(g.targetPaise)} />
                )}
                {g.status !== 'ARCHIVED' && (
                  <div className="row">
                    {['reserve', 'release'].map((a) => (
                      <Sheet key={a} trigger={label(a)} title={label(a) + ' funds'}>
                        <Form reset submit={label(a)} run={(v) => w('/savings/' + g.id + '/' + a, v)}>
                          <Field title="Wallet" name="walletId" options={o.wallets} />
                          <Field money title="Amount" name="amountPaise" />
                        </Form>
                      </Sheet>
                    ))}
                    {editor(g)}
                    <Close path="savings" x={g} />
                  </div>
                )}
                <details>
                  <summary>History</summary>
                  {g.history.map((x, i) => (
                    <div key={i} className="spread line">
                      {x.createdAt.slice(0, 10)} · {x.action} ·{' '}
                      {o.wallets.find((y) => y[0] === x.walletId)?.[1]}
                      <b>{m(x.amountPaise)}</b>
                    </div>
                  ))}
                </details>
              </div>
            ))
          ) : (
            <Empty art="goal">Add a goal for your next big purchase.</Empty>
          )
        }
      </List>
    </>
  );
}
export function Budgets() {
  const w = useWrite(),
    o = useOptions(),
    m = useMoney(),
    [after, set] = useState<Safe>();
  function cycle(c?: Cycle) {
    return (
      <Sheet primary={!c} trigger={c ? 'Edit cycle' : 'New cycle'} title="Allowance cycle">
        <Form
          run={(v) =>
            w(
              '/allowance-cycles' + (c ? '/' + c.id : ''),
              { ...v, carryover: !!v.carryover, expectedVersion: c?.version },
              c ? 'PATCH' : 'POST',
            )
          }
        >
          <CycleFields c={c} />
        </Form>
      </Sheet>
    );
  }
  function editor(c: string, b?: Budget) {
    return (
      <Sheet primary={!b} trigger={b ? 'Edit' : 'Set budget'} title="Budget limit">
        <Form
          run={(v) =>
            w(
              '/budgets' + (b ? '/' + b.id : ''),
              {
                ...v,
                alertThresholdPercent: Number(v.alertThresholdPercent),
                expectedVersion: b?.version,
                cycleId: b ? undefined : c,
              },
              b ? 'PATCH' : 'POST',
            )
          }
        >
          {!b && (
            <Field name="categoryId" optional options={o.categories('EXPENSE', 'Overall')} title="Category" />
          )}
          <Field money title="Limit" name="limitPaise" defaultValue={b ? rupees(b.limitPaise) : ''} />
          <Field
            title="Alert at %"
            type="number"
            min={1}
            max={100}
            defaultValue={b?.alertThresholdPercent || 80}
            name="alertThresholdPercent"
          />
        </Form>
      </Sheet>
    );
  }
  return (
    <>
      <Issue error={o.error} />
      <Read<Overview> path="/dashboard/overview">
        {(d) => {
          const c = d.currentCycle;
          return (
            <>
              <div className="columns">
                <SafeCard s={d.safeToSpend} />
                <div className="card stack">
                  <h3>Allowance cycle</h3>
                  {c ? (
                    <>
                      <p>
                        {c.startDate} until {c.endExclusive} · Next {c.nextAllowanceDate || 'unscheduled'}
                      </p>
                      <p>
                        {m(c.receivedPaise)} received · {m(c.expectedPaise)} expected
                      </p>
                      <div className="row">
                        {cycle(c)}
                        <Close path="allowance-cycles" x={c} verb="close" />
                        {editor(c.id)}
                      </div>
                    </>
                  ) : (
                    cycle()
                  )}
                </div>
              </div>
              <div className="gridCards">
                {d.budgets.map((b) => (
                  <div key={b.id} className="card stack">
                    <h3>
                      {b.categoryId
                        ? o.categories().find((x) => x[0] === b.categoryId)?.[1] || 'Category'
                        : 'Overall'}
                    </h3>
                    <p>
                      {m(b.spentPaise)} of {m(b.effectiveLimitPaise)} · Alert at {b.alertThresholdPercent}%
                    </p>
                    {m(b.spentPaise) !== '••••' && (
                      <progress
                        value={Math.max(0, Number(b.spentPaise))}
                        max={Math.max(1, Number(b.effectiveLimitPaise))}
                      />
                    )}{' '}
                    {b.warning && <p className="issue">Budget threshold reached</p>}
                    <div className="row">
                      {editor(b.cycleId, b)}
                      <Close path="budgets" x={b} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="card stack">
                <h3>Can I afford it?</h3>
                <p>
                  Forecast ·{' '}
                  {d.forecast.estimatedDaysRemaining == null
                    ? label(d.forecast.status)
                    : d.forecast.estimatedDaysRemaining + ' days left at the current pace'}
                </p>
                <Form
                  submit="Simulate only"
                  message=""
                  run={async (v) =>
                    set((await w<{ after: Safe }>('/budgets/simulate', v, 'POST', false)).after)
                  }
                >
                  <Field money title="Purchase" name="purchasePaise" />
                </Form>
                {after && (
                  <p role="status">
                    After purchase · {m(after.dailyPaise)} per day · Shortfall {m(after.shortfallPaise)}
                  </p>
                )}
              </div>
            </>
          );
        }}
      </Read>
      <details>
        <summary>Cycle history</summary>
        <List<Cycle> path="/allowance-cycles">
          {(xs) =>
            xs.map((x) => (
              <p key={x.id}>
                {x.startDate} · {x.status} · {m(x.receivedPaise)} received
              </p>
            ))
          }
        </List>
      </details>
    </>
  );
}
type Rule = Item & {
  anchorDate: string;
  nextDueDate: string;
  amountPaise: string;
  cadence: string;
  walletId: string;
  categoryId?: string;
  intervalDays?: number;
};
type Occ = Item & { ruleId: string; dueDate: string; amountPaise: string };
export function Recurring() {
  const w = useWrite(),
    o = useOptions(),
    m = useMoney(),
    d = useDay(),
    p = useAccount(),
    rules = useRead<Rule[]>('/recurring?limit=100',true);
  function editor(r?: Rule) {
    return (
      <Sheet title="Recurring rule" primary={!r} trigger={r ? 'Edit' : 'Add recurring'}>
        <Form
          run={(v) =>
            w(
              '/recurring' + (r ? '/' + r.id : ''),
              {
                ...v,
                intervalDays: v.cadence === 'CUSTOM_DAYS' ? Number(v.intervalDays) : undefined,
                timezone: p.timezone,
                expectedVersion: r?.version,
              },
              r ? 'PATCH' : 'POST',
            )
          }
        >
          <Field name="label" title="Name" defaultValue={r?.label} />
          <Field name="kind" title="Type" options={['EXPENSE', 'INCOME']} defaultValue={r?.kind} />
          <Field name="amountPaise" title="Amount" money defaultValue={r ? rupees(r.amountPaise) : ''} />
          <Field name="walletId" title="Wallet" options={o.wallets} defaultValue={r?.walletId} />
          <Field
            name="categoryId"
            optional
            title="Matching category"
            options={o.categories()}
            defaultValue={r?.categoryId}
          />
          <Field
            name="cadence"
            title="Frequency"
            options={['MONTHLY', 'WEEKLY', 'YEARLY', 'CUSTOM_DAYS']}
            defaultValue={r?.cadence}
          />
          <Field
            name="intervalDays"
            title="Days for custom frequency"
            optional
            type="number"
            min={1}
            max={366}
            defaultValue={r?.intervalDays}
          />
          <Field name="anchorDate" title="Starts" type="date" defaultValue={r?.anchorDate || d} />
        </Form>
      </Sheet>
    );
  }
  return (
    <>
      <div className="spread">
        <p>Plans only. Confirm after an actual payment.</p>
        {editor()}
      </div>
      <Issue error={o.error || rules.error} />
      <List<Rule> path="/recurring?limit=100">
        {(xs) =>
          xs.length ? (
            xs.map((r) => (
              <div className="card spread" key={r.id}>
                <div>
                  <h3>
                    {r.label} · {m(r.amountPaise)}
                  </h3>
                  <p>
                    {r.status} · {r.cadence} · Next {r.nextDueDate}
                  </p>
                </div>
                {r.status !== 'CANCELLED' && (
                  <div className="row">
                    {editor(r)}
                    <Close x={r} path="recurring" verb={r.status === 'PAUSED' ? 'resume' : 'pause'} />
                    <Close x={r} path="recurring" />
                  </div>
                )}
              </div>
            ))
          ) : (
            <Empty>No recurring rules</Empty>
          )
        }
      </List>
      <h2>Schedule & history</h2>
      <List<Occ> path="/recurring/occurrences">
        {(xs) =>
          xs.length ? (
            xs.map((x) => (
              <div key={x.id} className="card spread">
                <div>
                  {rules.data?.data.find((y) => y.id === x.ruleId)?.label} · {x.dueDate} · {m(x.amountPaise)}
                  <small> {x.status}</small>
                </div>
                {['DUE', 'PLANNED'].includes(x.status) && (
                  <div className="row">
                    {x.dueDate <= d && (
                      <Sheet trigger="Confirm" title="Record paid occurrence">
                        <Form
                          run={(v) =>
                            w('/recurring/occurrences/' + x.id + '/confirm', {
                              paymentMethod: v.paymentMethod,
                              isAllowance: !!v.isAllowance,
                            })
                          }
                        >
                          <Field title="Method" name="paymentMethod" options={methods} />
                          {rules.data?.data.find((y) => y.id === x.ruleId)?.kind === 'INCOME' && (
                            <Check name="isAllowance">Allowance</Check>
                          )}
                        </Form>
                      </Sheet>
                    )}
                    <Action path={'/recurring/occurrences/' + x.id + '/skip'} confirm="Skip this occurrence?">
                      Skip
                    </Action>
                  </div>
                )}
              </div>
            ))
          ) : (
            <Empty>No scheduled items yet</Empty>
          )
        }
      </List>
    </>
  );
}
