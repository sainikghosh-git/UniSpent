'use client';
import { useState } from 'react';
import { Guard, useAccount, useWrite, useDay } from '@/lib/account';
import { Button, Brand, Check, Field, Form, type Values } from './ui';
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
      <Field title="Wallet name" name={prefix + 'name'} maxLength={100} defaultValue={v?.name} />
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
      <small>UPI linked to a bank uses the same balance. Count it only once.</small>
    </>
  );
}
function Steps() {
  const p = useAccount(),
    w = useWrite(),
    [i, set] = useState(0),
    [cycle, plan] = useState<Values>(),
    [wallets, save] = useState<Values[]>([]),
    [num, number] = useState(1);
  const names = ['Your name', 'Your routine', 'Allowance cycle', 'Opening wallets', 'Your preferences'];
  return (
    <main id="main" className="narrow">
      <Brand />
      <div className="card stack">
        <small>Step {i + 1} of 5</small>
        <progress value={i + 1} max={5} />
        <h1>{names[i]}</h1>
        <Form
          key={i}
          message=""
          submit={i === 4 ? 'Finish setup' : 'Continue'}
          run={async (v, f) => {
            if (i <= 1) await w('/me', v, 'PATCH');
            if (i === 2) {
              if (v.startDate >= v.endExclusive) throw Error('Choose a later end date.');
              plan(v);
            }
            if (i === 3) {
              save(
                Array.from(f.querySelectorAll('fieldset')).map((_, idx) =>
                  Object.fromEntries(
                    Object.entries(v)
                      .filter(([k]) => k.startsWith(idx + '-'))
                      .map(([k, x]) => [k.slice(2), x]),
                  ),
                ),
              );
            }
            if (i === 4) {
              await w(
                '/onboarding',
                {
                  profile: {
                    displayName: p.displayName,
                    notificationPreferences: { bills: !!v.bills, budget: !!v.budget, weekly: !!v.weekly },
                  },
                  wallets: wallets.map((x) => ({ ...x, includeInBudget: !!x.includeInBudget })),
                  cycle: cycle ? { ...cycle, carryover: !!cycle.carryover } : undefined,
                },
                'POST',
                false,
              );
              location.replace(
                v.plan === 'GOAL' ? '/app/savings' : v.plan === 'BUDGET' ? '/app/budgets' : '/app',
              );
              return;
            }
            set(i + 1);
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
                  <WalletFields prefix={j + '-'} v={wallets[j]} />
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
            <Button variant="ghost" onClick={() => set(i - 1)}>
              Back
            </Button>
          )}
          {(i === 2 || i === 3) && (
            <Button
              variant="ghost"
              onClick={() => {
                if (i === 2) plan(undefined);
                else save([]);
                set(i + 1);
              }}
            >
              Skip for now
            </Button>
          )}
        </div>
        <small>Profile steps are saved. Financial details stay in this tab until you finish.</small>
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
