'use client';
import { useState } from 'react';
import { Logout } from './shell';
import { Guard, useAccount, useWrite, useDay } from '@/lib/account';
import { Button, Brand, Check, Issue, Field, Form, type Values } from './ui';
import { shift, rupees } from '@/lib/utils';
export const lifestyles = ['DAY_SCHOLAR', 'HOSTELLER', 'PG', 'OTHER'];
export type Cycle = {
  id: string;
  version: number;
  startDate: string;
  endExclusive: string;
  expectedPaise?: string;
  receivedPaise: string;
  nextAllowanceDate?: string;
  cadence: string;
  carryover: boolean;
  status: string;
};
export function CycleFields({ c }: { c?: Partial<Cycle> }) {
  const d = useDay();
  return (
    <>
      <Field
        title="Frequency"
        name="cadence"
        options={['MONTHLY', 'WEEKLY', 'CUSTOM', 'IRREGULAR']}
        defaultValue={c?.cadence}
      />
      <div className="columns">
        <Field title="Starts on" name="startDate" type="date" defaultValue={c?.startDate || d} />
        <Field
          title="Ends before"
          name="endExclusive"
          type="date"
          defaultValue={c?.endExclusive || shift(d, 30)}
        />
      </div>
      <Field
        title="Next allowance (optional)"
        name="nextAllowanceDate"
        type="date"
        optional
        defaultValue={c?.nextAllowanceDate}
      />
      <Field
        title="Expected allowance (optional)"
        name="expectedPaise"
        money
        optional
        defaultValue={c?.expectedPaise ? rupees(c.expectedPaise) : ''}
      />
      <Check name="carryover" defaultChecked={c?.carryover}>
        Carry over unused budget
      </Check>
      <small>Expected money won’t credit a wallet. Record it as income when received.</small>
    </>
  );
}
export function WalletFields({ v, prefix = '' }: { v?: Values; prefix?: string }) {
  const d = useDay();
  return (
    <>
      <Field title="Wallet name" placeholder="e.g. Pocket cash" name={prefix + 'name'} maxLength={100} defaultValue={v?.name} />
      <Field
        title="Type"
        name={prefix + 'kind'}
        options={['CASH', 'BANK', ['STORED_VALUE', 'Digital wallet']]}
        defaultValue={v?.kind}
      />
      <Field
        title="Opening balance"
        money
        name={prefix + 'openingBalancePaise'}
        defaultValue={v?.openingBalancePaise ? rupees(v.openingBalancePaise) : '0'}
      />
      <Field
        title="As of"
        name={prefix + 'effectiveDate'}
        type="date"
        max={d}
        defaultValue={v?.effectiveDate || d}
      />
      <Check name={prefix + 'includeInBudget'} defaultChecked={!v || !!v.includeInBudget}>
        Include in budget
      </Check>
      <small>Enter what you already have, not your next allowance. UPI linked to a bank uses the same balance. Count it only once.</small>
    </>
  );
}
function Steps() {
  const p = useAccount(),
    w = useWrite(),
    [i, set] = useState(p.setupDraft?.step ?? (p.lifestyle && p.displayName ? 2 : 0)),
    cycle = p.setupDraft?.cycle,
    wallets = p.setupDraft?.wallets ?? [],
    [num, number] = useState(wallets.length || 1),
    [busy, pending] = useState(false),
    [error, fail] = useState<unknown>();
  async function advance(v: Values = {}, f?: HTMLFormElement) {
    if (i === 2 && f && v.startDate >= v.endExclusive) throw Error('Choose a later end date.');
    const nextWallets =
      i !== 3
        ? wallets
        : Array.from(f?.querySelectorAll('fieldset') ?? []).map((_, idx) => ({
            ...Object.fromEntries(
              Object.entries(v)
                .filter(([k]) => k.startsWith(idx + '-'))
                .map(([k, x]) => [k.slice(2), x]),
            ),
            includeInBudget: !!v[idx + '-includeInBudget'],
          }));
    pending(true);
    fail(null);
    try {
      await w(
        '/me',
        {
          ...(i <= 1 ? v : {}),
          setupDraft: {
            step: i + 1,
            wallets: nextWallets,
            cycle: i !== 2 ? cycle : f ? { ...v, carryover: !!v.carryover } : undefined,
          },
        },
        'PATCH',
      );
      set(i + 1);
    } finally {
      pending(false);
    }
  }
  const names = ['Your name', 'Your routine', 'Allowance cycle', 'Opening wallets', 'Your preferences'];
  return (
    <main id="main" className="narrow">
      <div className="spread">
        <Brand />
        <Logout />
      </div>
      <div className="card stack">
        <small>
          Signed in as {p.privacyMode ? 'Private account' : p.accountHint}. Returning? Check that you used
          your original account before continuing.
        </small>
        <small>Step {i + 1} of 5</small>
        <progress value={i + 1} max={5} />
        <h1>{names[i]}</h1>
        <Form
          key={i}
          message=""
          submit={i === 4 ? 'Finish setup' : 'Continue'}
          run={async (v, f) => {
            if (busy) return;
            if (i !== 4) return advance(v, f);
            await w(
              '/onboarding',
              {
                profile: {
                  displayName: p.displayName,
                  notificationPreferences: { bills: !!v.bills, budget: !!v.budget, weekly: !!v.weekly },
                },
                wallets,
                cycle,
              },
              'POST',
              false,
            );
            location.replace(
              v.plan === 'GOAL' ? '/app/savings' : v.plan === 'BUDGET' ? '/app/budgets' : '/app',
            );
          }}
        >
          {i === 0 ? (
            <Field
              title="What should we call you?"
              name="displayName"
              maxLength={100}
              defaultValue={p.displayName || ''}
            />
          ) : i === 1 ? (
            <Field
              title="Living arrangement"
              name="lifestyle"
              options={lifestyles}
              defaultValue={p.lifestyle}
            />
          ) : i === 2 ? (
            <CycleFields c={cycle} />
          ) : i === 3 ? (
            <>
              {Array.from({ length: num }, (_, j) => (
                <fieldset className="stack" key={j}>
                  <legend>Wallet {j + 1}</legend>
                  <WalletFields
                    prefix={j + '-'}
                    v={
                      wallets[j]
                        ? { ...wallets[j], includeInBudget: wallets[j].includeInBudget ? 'on' : '' }
                        : undefined
                    }
                  />
                </fieldset>
              ))}
              <div className="row">
                {num < 10 && (
                  <Button variant="outline" type="button" onClick={() => number(num + 1)}>
                    Add wallet
                  </Button>
                )}
                {num > 1 && (
                  <Button variant="ghost" type="button" onClick={() => number(num - 1)}>
                    Remove last
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <Field
                title="Where to after setup?"
                name="plan"
                options={[
                  ['HOME', 'Dashboard'],
                  ['BUDGET', 'Set a budget'],
                  ['GOAL', 'Start a savings goal'],
                ]}
              />
              {['bills', 'budget', 'weekly'].map((x) => (
                <Check key={x} name={x} defaultChecked={p.notificationPreferences[x]}>
                  {x} updates
                </Check>
              ))}
            </>
          )}
        </Form>
        <div className="spread">
          {i > 0 && (
            <Button variant="ghost" disabled={busy} onClick={() => set(i - 1)}>
              Back
            </Button>
          )}
          {(i === 2 || i === 3) && (
            <Button variant="ghost" disabled={busy} onClick={() => void advance().catch(fail)}>
              Skip for now
            </Button>
          )}
        </div>
        <Issue error={error} />
        <small>Each step is saved privately. Wallets and balances are created when you finish.</small>
      </div>
    </main>
  );
}
export default function Setup() {
  return (
    <Guard setup>
      <Steps />
    </Guard>
  );
}
