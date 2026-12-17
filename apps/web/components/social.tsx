'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { z } from 'zod';
import { Guard, Action, List, Read, useWrite, useOptions, useMoney, useDay, type Item } from '@/lib/account';
import { label, paise } from '@/lib/utils';
import { Form, Field, Sheet, Check, Button, Empty, CTA, Issue, type Option } from './ui';
type Person = Item & {
  displayName: string;
  role: string;
  isSelf: boolean;
  groupId?: string;
  owePaise: string;
  owedPaise: string;
  pendingPaise: string;
};
type Share = { memberId: string; amountPaise: string; paidPaise: string; confirmationStatus: string };
type Bill = Item & {
  payerMemberId: string;
  effectiveDate: string;
  description: string;
  amountPaise: string;
  shares: Share[];
  receiverMemberId: string;
};
function Invitation({ token }: { token: string }) {
  return (
    <div className="row">
      {['accept', 'decline'].map((a) => (
        <Action key={a} confirm={label(a) + ' invitation?'} path={'/invitations/' + a} body={{ token }}>
          {label(a)}
        </Action>
      ))}
    </div>
  );
}
export function InvitePage() {
  const { token } = useParams<{ token: string }>();
  return (
    <Guard>
      <main className="narrow" id="main">
        <h1>Invitation</h1>
        <p>Check the sender in Friends. Only your matching verified account can respond.</p>
        {z.uuid().safeParse(token).success ? (
          <List<Person> path="/friends">
            {(xs) =>
              !xs.some((x) => x.id === token && x.status === 'INCOMING') ? (
                <p>
                  This invitation is expired, already resolved or unavailable on this page. Check all requests
                  in Friends.
                </p>
              ) : (
                xs
                  .filter((x) => x.id === token && x.status === 'INCOMING')
                  .map((x) => (
                    <div key={x.id}>
                      From {x.displayName}
                      <Invitation token={x.id} />
                    </div>
                  ))
              )
            }
          </List>
        ) : (
          <p>Invalid invitation</p>
        )}
        <CTA to="/app/friends">View requests</CTA>
      </main>
    </Guard>
  );
}
function Invite({ base }: { base: string }) {
  const w = useWrite();
  return (
    <Sheet trigger="Invite by email" title="Invite someone">
      <Form
        reset
        message="Invitation recorded. The recipient can check Friends with their verified account."
        run={(v) => w(base + '/invite', v)}
      >
        <Field title="Email" type="email" name="email" />
        <small>Email delivery is unconfirmed.</small>
      </Form>
    </Sheet>
  );
}
export function Friends() {
  const w = useWrite(),
    m = useMoney();
  return (
    <>
      <div className="row">
        <Invite base="/friends" />
        <Sheet title="Guest contact" trigger="Add guest">
          <Form reset run={(v) => w('/friends/guests', v)}>
            <Field title="Guest name" name="displayName" />
          </Form>
        </Sheet>
        <CTA to="/app/splits" secondary>
          Group balances & history
        </CTA>
      </div>
      <List<Person> path="/friends">
        {(xs) =>
          xs.length ? (
            xs.map((x) => (
              <div className="card spread" key={x.id}>
                <div>
                  <h3>{x.displayName}</h3>
                  <p>
                    {label(x.status)} {x.groupId ? '· Group' : ''}
                  </p>
                  {x.owePaise != null && (
                    <p>
                      You owe {m(x.owePaise)} · Owed to you {m(x.owedPaise)}
                    </p>
                  )}
                </div>
                {x.status === 'INCOMING' ? (
                  <Invitation token={x.id} />
                ) : (
                  x.status !== 'OUTGOING' && (
                    <Action path={'/friends/' + x.id} confirm="Remove connection?" method="DELETE">
                      Remove
                    </Action>
                  )
                )}
              </div>
            ))
          ) : (
            <Empty art="pack">No connections or pending requests</Empty>
          )
        }
      </List>
    </>
  );
}
function Split({ members, base, me }: { members: Person[]; base: string; me: Person }) {
  const w = useWrite(),
    o = useOptions(),
    day = useDay(),
    m = useMoney(),
    [mode, set] = useState('EQUAL'),
    [review, show] = useState<{ body: Record<string, unknown>; shares: Share[] }>();
  if (review)
    return (
      <div className="stack">
        <h3>Check every share</h3>
        {review.shares.map((s) => (
          <div className="spread" key={s.memberId}>
            {members.find((x) => x.id === s.memberId)?.displayName}
            <b>{m(s.amountPaise)}</b>
          </div>
        ))}
        <Form
          submit="Record this bill"
          run={async (_, f) => {
            await w(base + '/expenses', review.body);
            f.closest('dialog')?.close();
          }}
        />
        <Button variant="outline" onClick={() => show(undefined)}>
          Start over
        </Button>
      </div>
    );
  return (
    <Form
      submit="Preview shares"
      message=""
      run={async (v) => {
        const shares = members
          .filter((x) => x.isSelf || v[x.id])
          .map((x) => ({
            memberId: x.id,
            ...(mode === 'EQUAL'
              ? {}
              : mode === 'PERCENTAGE'
                ? { basisPoints: Number(paise(v['s' + x.id] || '')) }
                : { amountPaise: paise(v['s' + x.id] || '') }),
          }));
        if (shares.length < 2) throw Error('Select at least one other participant.');
        const body = {
          amountPaise: v.amountPaise,
          mode,
          payerMemberId: me.id,
          walletId: v.walletId,
          categoryId: v.categoryId,
          effectiveDate: v.date,
          description: v.description,
          shares,
        };
        const preview = await w<{ shares: Share[] }>(base + '/expenses/preview', body, 'POST', false);
        show({ body, shares: preview.shares });
      }}
    >
      <p>
        You are the payer. The full amount leaves your tracked wallet. Only your share counts as personal
        spending.
      </p>
      <Issue error={o.error} />
      <Field name="description" title="Bill" />
      <Field name="amountPaise" money title="Total" />
      <Field title="Paid from" name="walletId" options={o.walletChoices} />
      <Field name="categoryId" title="Category" options={o.categories('EXPENSE')} optional />
      <Field name="date" title="Date" type="date" max={day} defaultValue={day} />
      <Field
        title="Split by"
        value={mode}
        options={['EQUAL', 'EXACT', 'PERCENTAGE', 'CUSTOM']}
        onChange={(e) => set(e.target.value)}
      />
      {members.map((x) => (
        <div key={x.id}>
          <Check name={x.id} disabled={x.isSelf} defaultChecked>
            {x.displayName} {x.isSelf ? '(you)' : ''}
          </Check>
          {mode !== 'EQUAL' && (
            <Field
              title={x.displayName + (mode === 'PERCENTAGE' ? ' %' : ' ₹')}
              name={'s' + x.id}
              optional
              inputMode="decimal"
            />
          )}
        </div>
      ))}
    </Form>
  );
}
function Group({ group: g, members }: { group: Item; members: Person[] }) {
  const me = members.find((x) => x.isSelf),
    w = useWrite(),
    d = useDay(),
    m = useMoney(),
    o = useOptions(),
    base = '/groups/' + g.id,
    active = g.status === 'ACTIVE',
    owner = me?.role === 'OWNER',
    name = (id: string) => members.find((x) => x.id === id)?.displayName || 'Past member';
  if (!me) return <p>Membership unavailable.</p>;
  function reason(path: string, b: Bill, a = 'reverse') {
    return (
      <Sheet trigger={label(a)} title={label(a) + ' record'}>
        <Form confirmed={path === '/settlements'} run={(v) => w(path + '/' + b.id + '/' + a, { ...v, expectedVersion: b.version })}>
          <Field title="Reason" name="reason" />
          <Check required>Confirm this change</Check>
        </Form>
      </Sheet>
    );
  }
  return (
    <div className="stack">
      <h2>
        {g.label} · {label(g.status)}
      </h2>
      <Issue error={o.error} />
      {owner && active && (
        <div className="row">
          <Invite base={base} />
          <Sheet trigger="Add contact" title="Invite friend or add guest">
            <List<Person> path="/friends">
              {(xs) => (
                <>
                  {xs
                    .filter((x) => ['GUEST', 'CONNECTED'].includes(x.status))
                    .map((x) => (
                      <Action
                        key={x.id}
                        confirm={'Add ' + x.displayName + '?'}
                        path={base + '/members'}
                        body={x.status === 'GUEST' ? { guestContactId: x.id } : { friendId: x.id }}
                      >
                        {x.displayName} · {label(x.status)}
                      </Action>
                    ))}
                  <CTA to="/app/friends">Manage contacts</CTA>
                </>
              )}
            </List>
          </Sheet>
          <Sheet trigger="Rename" title="Rename group">
            <Form run={(v) => w(base, { ...v, expectedVersion: g.version }, 'PATCH')}>
              <Field title="Group name" name="label" defaultValue={g.label} />
            </Form>
          </Sheet>
          <Action
            path={base + '/archive'}
            body={{ expectedVersion: g.version }}
            confirm="Archive this group?"
          >
            Archive
          </Action>
        </div>
      )}
      <List<Person> path={base + '/balances'}>
        {(xs) =>
          xs.map((x) => (
            <div key={x.id} className="line spread">
              <div>
                <b>
                  {name(x.id)} {x.id === me.id ? '(you)' : ''}
                </b>
                <p>
                  Owes {m(x.owePaise)} · Receivable {m(x.owedPaise)} · Pending {m(x.pendingPaise)}
                </p>
              </div>
              {active &&
                members.find((y) => y.id === x.id)?.role !== 'OWNER' &&
                (owner || me.id === x.id) && (
                  <Action method="DELETE" path={base + '/members/' + x.id} confirm="Remove this membership?">
                    {me.id === x.id ? 'Leave' : 'Remove'}
                  </Action>
                )}
            </div>
          ))
        }
      </List>
      {active && members.length > 1 && (
        <div className="row">
          <Sheet primary title="Split a bill" trigger="New bill">
            <Split base={base} members={members.filter((x) => owner || x.status !== 'GUEST')} me={me} />
          </Sheet>
          <Sheet trigger="Record repayment" title="External repayment">
            <Form
              confirmed submit="Record repayment"
              run={(v) => w('/settlements', { ...v, payerMemberId: me.id, groupId: g.id })}
            >
              <p>
                Only record actual payments toward accepted shares. Partial repayments are allowed. The
                recipient must confirm.
              </p>
              <Field
                name="receiverMemberId"
                title="Paid to"
                options={members
                  .filter((x) => !x.isSelf && x.status === 'ACTIVE')
                  .map((x) => [x.id, x.displayName] as Option)}
              />
              <Field name="walletId" options={o.walletChoices} title="Paid from" />
              <Field name="amountPaise" title="Amount" money />
              <Field name="effectiveDate" title="Date" type="date" max={d} defaultValue={d} />
            </Form>
          </Sheet>
        </div>
      )}
      <h3>Bills</h3>
      <List<Bill> path={base + '/expenses'}>
        {(xs) =>
          xs.length ? (
            xs.map((b) => {
              const mine = b.shares.find((s) => s.memberId === me.id)?.confirmationStatus;
              return (
                <div key={b.id} className="card stack">
                  <b>
                    {b.description || 'Bill'} · {m(b.amountPaise)} · {b.status}
                  </b>
                  <p>
                    {name(b.payerMemberId)} paid on {b.effectiveDate}
                  </p>
                  {b.shares.map((s) => (
                    <div key={s.memberId}>
                      {name(s.memberId)} · {m(s.amountPaise)} · {label(s.confirmationStatus)} · Repaid{' '}
                      {m(s.paidPaise)}
                    </div>
                  ))}
                  {active && b.status === 'ACTIVE' && (
                    <div className="row">
                      {mine === 'PENDING' ? (
                        <>
                          <Sheet title="Accept your share" trigger="Confirm">
                            <Form
                              submit="Accept payable"
                              run={(v) =>
                                w('/shared-expenses/' + b.id + '/confirm', {
                                  ...v,
                                  expectedVersion: b.version,
                                })
                              }
                            >
                              <Field
                                optional
                                title="Category"
                                name="categoryId"
                                options={o.categories('EXPENSE')}
                              />
                            </Form>
                          </Sheet>
                          {reason('/shared-expenses', b, 'dispute')}
                        </>
                      ) : (
                        mine && ['PAYER', 'ACCEPTED'].includes(mine) && reason('/shared-expenses', b)
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <p>No shared bills</p>
          )
        }
      </List>
      <h3>Repayments</h3>
      <List<Bill> path={'/settlements?groupId=' + g.id}>
        {(xs) =>
          xs.length ? (
            xs.map((b) => (
              <div className="card stack" key={b.id}>
                <b>
                  {name(b.payerMemberId)} → {name(b.receiverMemberId)} · {m(b.amountPaise)}
                </b>
                <small>
                  {b.effectiveDate} · {b.status}
                </small>
                {b.status === 'PENDING' && b.receiverMemberId === me.id && (
                  <Form
                    confirmed submit="Confirm received"
                    run={(v) => w('/settlements/' + b.id + '/confirm', { ...v, expectedVersion: b.version })}
                  >
                    <Field title="Received into" name="walletId" options={o.walletChoices} />
                  </Form>
                )}
                {active &&
                  ['PENDING', 'CONFIRMED', 'REVERSING'].includes(b.status) &&
                  reason('/settlements', b)}
              </div>
            ))
          ) : (
            <p>No repayments recorded.</p>
          )
        }
      </List>
    </div>
  );
}
export function Splits() {
  const w = useWrite(),
    [id, set] = useState('');
  return (
    <>
      <div className="row">
        <Sheet primary trigger="New group" title="Create group">
          <Form reset run={async (v) => set((await w<Item>('/groups', v)).id)}>
            <Field title="Group name" name="label" />
          </Form>
        </Sheet>
        <CTA to="/app/friends" secondary>
          Friends & invitations
        </CTA>
      </div>
      <List<Item> path="/groups">
        {(xs) =>
          xs.length ? (
            <div className="row">
              {xs.map((x) => (
                <Button key={x.id} variant={id === x.id ? 'primary' : 'outline'} onClick={() => set(x.id)}>
                  {x.label}
                </Button>
              ))}
            </div>
          ) : (
            <Empty>Create a group to track shared bills.</Empty>
          )
        }
      </List>
      {id && (
        <Read<Item> key={id} path={'/groups/' + id}>
          {(g) => (
            <Read<Person[]> path={'/groups/' + id + '/members?limit=100'}>
              {(people) => <Group group={g} members={people} />}
            </Read>
          )}
        </Read>
      )}
    </>
  );
}
