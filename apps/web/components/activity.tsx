'use client';
import { useState, useEffect, useRef } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CalendarDays,
  Plus,
  ListFilter,
  Check as Tick,
  Wallet,
  PenLine,
  ScanLine,
  TextQuote,
  Undo2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { z } from 'zod';
import { useMoney, useDay, useWrite, useOptions, useAccount, Action, Read, List } from '@/lib/account';
import { label, query, rupees, shift } from '@/lib/utils';
import { request } from '@/lib/api';
import {
  Button,
  CTA,
  Form,
  Sheet,
  Empty,
  Issue,
  Loading,
  Check,
  Field,
  type Option,
  type Values,
} from './ui';
import { WalletFields } from './setup';
import type { extract } from '@/lib/reader';
type Tx = {
  source?: string;
  id: string;
  kind: string;
  walletId: string;
  categoryId?: string;
  description?: string;
  merchant?: string;
  notes?: string;
  amountPaise: string;
  effectiveDate: string;
  paymentMethod: string;
  status: string;
  version: number;
  isAllowance?: boolean;
  receiptId?: string;
  revisions?: { reason: string; version: number }[];
};
type Candidate = Partial<Tx> & {
  candidateId: string;
  sourceStatus: string;
  needsReview: string[];
  duplicateWarning?: string;
  clientFileId?: string;
  categorySuggestion?: string;
};
type Draft = { draftId: string; expiresAt: string; candidates: Candidate[] };
export const methods: Option[] = [['UPI', 'UPI'], 'CASH', 'CARD', 'BANK_TRANSFER', 'OTHER'];
const mime = 'image/png,image/jpeg,image/webp,application/pdf';
function Amount({
  initial,
  name = 'amountPaise',
  quick = false,
}: {
  initial?: string;
  name?: string;
  quick?: boolean;
}) {
  return (
    <div className="amountPanel">
      <Field title="Amount" name={name} money defaultValue={initial ? rupees(initial) : ''} />
      {quick && (
        <div className="quick" role="group" aria-label="Set amount">
          {[20, 50, 100, 200].map((n) => (
            <button
              key={n}
              type="button"
              onClick={(e) => {
                const input = e.currentTarget.form?.elements.namedItem(name);
                if (input instanceof HTMLInputElement) {
                  input.value = String(n);
                  input.dispatchEvent(new Event('input', { bubbles: true }));
                  input.focus();
                }
              }}
            >
              ₹{n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function WalletPicker({
  title,
  name,
  initial,
  prompt,
}: {
  title: string;
  name: string;
  initial?: string;
  prompt?: boolean;
}) {
  const o = useOptions(),
    money = useMoney();
  const preset =
    o.wallets.find(([id]) => id === initial)?.[0] ??
    (!prompt && !initial && o.wallets.length === 1 ? o.wallets[0][0] : '');
  const [choice, choose] = useState<string>();
  const current = choice === undefined ? preset : o.wallets.some(([id]) => id === choice) ? choice : '';
  const selected = o.balances?.find((x) => x.id === current);
  return (
    <div className="walletPicker">
      <Field
        title={title}
        name={name}
        options={current && preset ? o.wallets : [['', 'Choose a wallet'], ...o.wallets]}
        value={current}
        onChange={(e) => choose(e.target.value)}
      />
      {selected && (
        <small aria-live="polite">
          <Wallet aria-hidden="true" /> Balance <b>{money(selected.balancePaise)}</b>
        </small>
      )}
    </div>
  );
}

export function TransferFields() {
  const d = useDay();
  return (
    <>
      <p className="entryNote">
        Record money you already moved. This changes both wallet balances without counting as income or
        spending.
      </p>
      <div className="entryFields columns">
        <Amount quick />
        <WalletPicker name="fromWalletId" title="From wallet" prompt />
        <WalletPicker name="toWalletId" title="To wallet" prompt />
        <Field title="Date" name="effectiveDate" type="date" max={d} defaultValue={d} />
        <Field title="Note (optional)" name="description" optional maxLength={500} />
      </div>
    </>
  );
}
function Entry({
  t,
  prefix = '',
  suggestion,
  manual,
}: {
  manual?: boolean;
  t?: Partial<Tx>;
  prefix?: string;
  suggestion?: string;
}) {
  const o = useOptions(),
    d = useDay(),
    [kind, set] = useState(t?.kind || 'EXPENSE'),
    cats = o.categories(kind);
  return (
    <div className="stack">
      <div className="entryFields columns">
        {manual ? (
          <input type="hidden" name="kind" value={kind} />
        ) : (
          <Field
            title="Type"
            name={prefix + 'kind'}
            value={kind}
            options={['EXPENSE', 'INCOME']}
            onChange={(e) => set(e.target.value)}
          />
        )}
        <Amount initial={t?.amountPaise} name={prefix + 'amountPaise'} quick={manual} />
        <WalletPicker
          title={kind === 'EXPENSE' ? 'Wallet paid from' : 'Wallet received into'}
          name={prefix + 'walletId'}
          initial={t?.walletId}
        />
        <Field
          title="Payment method"
          name={prefix + 'paymentMethod'}
          options={methods}
          defaultValue={t?.paymentMethod || 'OTHER'}
        />
        <Field
          title="Category (optional)"
          key={kind}
          optional
          name={prefix + 'categoryId'}
          options={cats}
          defaultValue={t?.categoryId || cats.find((x) => x[1] === suggestion)?.[0]}
        />
        <Field
          title="Date"
          name={prefix + 'effectiveDate'}
          type="date"
          max={d}
          defaultValue={t?.effectiveDate || d}
        />
      </div>
      {kind === 'INCOME' && (
        <Check name={prefix + 'isAllowance'} defaultChecked={t?.isAllowance}>
          Allowance received
        </Check>
      )}
      <Field
        title="Description (optional)"
        placeholder={kind === 'INCOME' ? 'e.g. Monthly allowance' : 'e.g. Campus lunch'}
        name={prefix + 'description'}
        optional
        maxLength={500}
        defaultValue={t?.description || ''}
      />
      <details open={!!t?.merchant || !!t?.notes}>
        <summary>Merchant & notes (optional)</summary>
        <Field
          title="Merchant"
          placeholder="Shop or business name"
          optional
          name={prefix + 'merchant'}
          maxLength={100}
          defaultValue={t?.merchant || ''}
        />
        <Field title="Notes" name={prefix + 'notes'} optional maxLength={500} defaultValue={t?.notes || ''} />
      </details>
    </div>
  );
}
const transaction = (v: Values, prefix = '') => {
  const x = Object.fromEntries(
    Object.entries(v)
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, val]) => [k.slice(prefix.length), val]),
  );
  if (!x.walletId) throw Error('Choose a wallet.');
  if (!BigInt(x.amountPaise)) throw Error('Amount must be positive.');
  return { ...x, isAllowance: x.kind === 'INCOME' ? !!x.isAllowance : undefined };
};
function Smart({ scan }: { scan: boolean }) {
  const router = useRouter();
  const [draft, set] = useState<Draft>(),
    [files, load] = useState<Awaited<ReturnType<typeof extract>>>([]),
    [picked, pick] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(false),
    p = useAccount(),
    w = useWrite(),
    saved = useRef(new Map<File, string>());
  async function read(list: FileList | null) {
    if (!list?.length) return;
    wait(true);
    load([]);
    fail(false);
    try {
      load(await (await import('@/lib/reader')).extract([...list]));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  if (!draft)
    return (
      <Form
        submit="Prepare review"
        message=""
        run={async (v) => {
          if (busy || (scan && !files.length)) throw Error('Choose files and finish extraction first.');
          const result = await w<Draft>(
            scan ? '/receipts/parse' : '/ai/parse-expense',
            scan
              ? {
                  files: files.map((f, i) => ({
                    clientFileId: f.clientFileId,
                    contentHash: f.contentHash,
                    mimeType: f.mimeType,
                    extractedText: v['text' + i],
                  })),
                  locale: v.locale,
                }
              : v,
            'POST',
            false,
          );
          set(result);
          pick(
            result.candidates
              .filter((c) => c.sourceStatus !== 'BLOCKED' && c.duplicateWarning !== 'EXACT')
              .map((c) => c.candidateId),
          );
        }}
      >
        <div className="smartIntro">
          {scan && <Image src="/camera.webp" alt="" height={68} width={68} />}
          <div>
            <h3>{scan ? 'Scan a receipt' : 'Describe your transactions'}</h3>
            <p>
              {scan
                ? 'Choose images or a text PDF. Check the extracted text before sending it for review.'
                : 'Enter one item per line. Review each amount and wallet before saving.'}
            </p>
          </div>
        </div>
        <Field
          title="Language"
          name="locale"
          options={[
            ['en-IN', 'English'],
            ['hinglish', 'Hinglish'],
            ['hi-IN', 'Hindi'],
          ]}
        />
        {scan ? (
          <>
            <small>
              Image text is read on this device in English. Remove private identifiers before review.
            </small>
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!busy) void read(e.dataTransfer.files);
              }}
            >
              Drop receipts or choose files
              <input
                type="file"
                accept={mime}
                multiple
                disabled={busy}
                onChange={(e) => void read(e.target.files)}
              />
            </label>
            <label>
              Take a photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={busy}
                onChange={(e) => void read(e.target.files)}
              />
            </label>
            {busy && <Loading />}
            {error && (
              <p role="alert">Couldn’t read these files. Try a smaller image, a text PDF or manual entry.</p>
            )}
            {files.map((f, i) => (
              <label key={f.clientFileId}>
                Review text {i + 1}
                <textarea name={'text' + i} required maxLength={10000} defaultValue={f.extractedText} />
              </label>
            ))}
          </>
        ) : (
          <>
            <label>
              What did you spend or receive?
              <textarea name="text" maxLength={2000} rows={4} placeholder={'Chai 30\nMetro 50'} required />
            </label>
            <small>Preparing a draft won’t change your balance.</small>
          </>
        )}
      </Form>
    );
  return (
    <div className="stack">
      <h3>Review before saving</h3>
      <small>
        Expires {new Date(draft.expiresAt).toLocaleString()}. Only checked rows will be recorded together.
      </small>
      <Form
        confirmed
        submit={'Confirm ' + picked.length + ' entries'}
        message=""
        run={async (v) => {
          if (!picked.length) throw Error('Select a row.');
          const rows = draft.candidates
            .filter((c) => picked.includes(c.candidateId))
            .map((c) => ({
              candidateId: c.candidateId,
              transaction: transaction(v, c.candidateId + ':') as Record<string, unknown>,
              overridePossibleDuplicate: !!v['override' + c.candidateId],
            }));
          for (const row of rows) {
            if (!v['attach' + row.candidateId]) continue;
            const f = files.find(
              (f) =>
                f.clientFileId ===
                draft.candidates.find((c) => c.candidateId === row.candidateId)?.clientFileId,
            )?.file;
            if (!f) throw Error('Missing original.');
            if (!saved.current.has(f)) {
              const form = new FormData();
              form.set('file', f, 'receipt');
              form.set('storeOriginal', 'true');
              saved.current.set(f, (await w<{ id: string }>('/receipts', form, 'POST', false)).id);
            }
            row.transaction.receiptId = saved.current.get(f);
          }
          await w('/input-drafts/' + draft.draftId + '/confirm', { rows });
          router.replace('/app/transactions');
        }}
      >
        {draft.candidates.map((c, i) => (
          <div key={c.candidateId} className="card stack">
            {c.sourceStatus === 'BLOCKED' || c.duplicateWarning === 'EXACT' ? (
              <p className="issue">Row {i + 1} blocked · failed payment or exact duplicate</p>
            ) : (
              <>
                <Check
                  checked={picked.includes(c.candidateId)}
                  onChange={(e) =>
                    pick(
                      e.target.checked
                        ? [...picked, c.candidateId]
                        : picked.filter((x) => x !== c.candidateId),
                    )
                  }
                >
                  Include row {i + 1}
                </Check>
                {picked.includes(c.candidateId) && (
                  <>
                    {scan && (
                      <div className="reviewAlert" role="alert">
                        <strong>
                          {!c.amountPaise || files.find((f) => f.clientFileId === c.clientFileId)?.uncertain
                            ? 'Amount uncertain · check the original'
                            : 'Check the payment details'}
                        </strong>
                        <p>
                          Compare the amount with the original. Ignore account numbers, fees, rewards and
                          balances.
                        </p>
                        <Check required>I verified the amount, date and payment status</Check>
                      </div>
                    )}
                    <small>
                      {c.needsReview.join(' · ')} {c.categorySuggestion}
                    </small>
                    <Entry t={c} prefix={c.candidateId + ':'} suggestion={c.categorySuggestion} />
                    <Check name={'override' + c.candidateId} required={c.duplicateWarning === 'POSSIBLE'}>
                      {c.duplicateWarning === 'POSSIBLE' ? 'Possible duplicate. ' : ''}I checked for
                      duplicates and want to allow similar entries
                    </Check>
                    {p.retainReceipts && scan && (
                      <Check name={'attach' + c.candidateId}>Upload and retain this original privately</Check>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        ))}
      </Form>
      <Form
        submit="Discard draft"
        message=""
        run={async () => {
          await w('/input-drafts/' + draft.draftId, {}, 'DELETE');
          set(undefined);
          load([]);
        }}
      />
    </div>
  );
}
function FirstWallet() {
  const w = useWrite(),
    ref = useRef<HTMLDialogElement>(null),
    [create, set] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <>
      <Button onClick={() => ref.current?.showModal()}>Set up a wallet</Button>
      <dialog ref={ref} aria-label="First wallet" className="stackWallet">
        <Image src="/cards.webp" width={104} height={104} alt="" />
        <h2>Let’s set up your first wallet</h2>
        <p>
          You need a wallet before recording a transaction. Start with cash, a bank balance or a digital
          wallet.
        </p>
        {create ? (
          <Form
            confirmed
            submit="Create and continue"
            run={(v) => w('/wallets', { ...v, includeInBudget: !!v.includeInBudget })}
          >
            <WalletFields />
          </Form>
        ) : (
          <Button onClick={() => set(true)}>Create my first wallet</Button>
        )}
        <Button variant="ghost" onClick={() => ref.current?.close()}>
          Maybe later
        </Button>
      </dialog>
    </>
  );
}
function Movement() {
  const router = useRouter();
  const o = useOptions(),
    w = useWrite();
  return o.wallets.length < 2 ? (
    <CTA to="/app/wallets">Add a second wallet to transfer</CTA>
  ) : (
    <Form
      confirmed
      submit="Record transfer"
      run={async (v) => {
        if (v.fromWalletId === v.toWalletId) throw Error('Choose two different wallets.');
        await w('/transfers', v);
        router.replace('/app/transactions');
      }}
    >
      <TransferFields />
    </Form>
  );
}
export function Add() {
  const router = useRouter();
  const [mode, choose] = useState('EXPENSE'),
    uploaded = useRef(new WeakMap<File, string>());
  const [tab, set] = useState(0),
    [fav, pick] = useState<Tx>(),
    o = useOptions(),
    w = useWrite(),
    p = useAccount(),
    day = useDay();
  useEffect(() => {
    const mode = new URLSearchParams(location.search).get('mode');
    if (mode) set(mode === 'scan' ? 2 : 1);
  }, []);
  if (o.error) return <Issue error={o.error} />;
  if (o.loading) return <Loading />;
  if (!o.wallets.length) return <FirstWallet />;
  return (
    <div className="stack card composer">
      <div className="row tabs" role="group" aria-label="Entry method">
        {['Manual entry', 'Smart Entry', 'Smart Scan'].map((s, i) => {
          const Icon = [PenLine, TextQuote, ScanLine][i];
          return (
            <Button
              key={s}
              aria-pressed={i === tab}
              variant={i === tab ? 'primary' : 'ghost'}
              onClick={() => set(i)}
            >
              <Icon aria-hidden="true" />
              {s}
            </Button>
          );
        })}
      </div>
      {tab ? (
        <Smart key={tab} scan={tab === 2} />
      ) : (
        <>
          <div className="kinds" role="group" aria-label="Transaction type">
            {['EXPENSE', 'INCOME', 'TRANSFER', 'REFUND'].map((k, i) => (
              <button
                type="button"
                key={k}
                aria-pressed={mode === k}
                onClick={() => {
                  if (mode === k) return;
                  pick(undefined);
                  choose(k);
                }}
              >
                <Image
                  src={'/' + ['tea', 'jar', 'cards', 'journal'][i] + '.webp'}
                  width={40}
                  height={40}
                  alt=""
                />
                {label(k)}
                {mode === k && <Tick aria-hidden="true" />}
              </button>
            ))}
          </div>
          {mode === 'TRANSFER' ? (
            <Movement />
          ) : mode === 'REFUND' ? (
            <div className="refundGuide stack">
              <h3>
                <Undo2 aria-hidden="true" /> Link a refund to a purchase
              </h3>
              <p>
                Choose the original expense, open Details and select Record a refund. This keeps the refund
                linked to your purchase.
              </p>
              <CTA to="/app/transactions?kind=EXPENSE">Choose original expense</CTA>
            </div>
          ) : (
            <>
              <div className="entryIntro">
                <p className="entryNote">
                  {mode === 'EXPENSE'
                    ? 'Deducts the amount from the wallet you paid with.'
                    : 'Adds the amount to the wallet you received it in.'}
                </p>
              </div>
              <details className="favourites">
                <summary>Use a favourite</summary>
                <List<{ id: string; label: string; transaction: Tx }> path="/favorites">
                  {(xs) =>
                    xs.length ? (
                      xs.map((x) => (
                        <div key={x.id} className="spread">
                          <Button
                            variant="outline"
                            onClick={() => {
                              choose(x.transaction.kind);
                              pick({ ...x.transaction, id: x.id, effectiveDate: day });
                            }}
                          >
                            {x.label}
                          </Button>
                          <Action
                            path={'/favorites/' + x.id}
                            method="DELETE"
                            confirm="Remove this favourite?"
                          >
                            Remove
                          </Action>
                        </div>
                      ))
                    ) : (
                      <p>Save a favourite from transaction details.</p>
                    )
                  }
                </List>
              </details>
              <Form
                key={fav?.id}
                confirmed
                submit={mode === 'INCOME' ? 'Add income' : 'Record expense'}
                message=""
                run={async (v, f) => {
                  const body = transaction(v);
                  const file = f.querySelector<HTMLInputElement>('input[type=file]')?.files?.[0];
                  if (file && !uploaded.current.has(file)) {
                    if (file.size > 10485760) throw Error('Choose a receipt under 10 MB.');
                    const data = new FormData();
                    data.set('file', file, 'receipt');
                    data.set('storeOriginal', 'true');
                    uploaded.current.set(
                      file,
                      (await w<{ id: string }>('/receipts', data, 'POST', false)).id,
                    );
                  }
                  await w('/transactions', {
                    ...body,
                    receiptId: file ? uploaded.current.get(file) : undefined,
                  });
                  router.replace('/app/transactions');
                }}
              >
                <Entry key={mode} t={fav || { kind: mode }} manual />
                {p.retainReceipts && (
                  <details>
                    <summary>Attach a private receipt</summary>
                    <label>
                      Upload and retain this original when saving
                      <input type="file" accept={mime} />
                    </label>
                  </details>
                )}
              </Form>
            </>
          )}
        </>
      )}
      <small>
        Original receipt storage is {p.retainReceipts ? 'available with Smart Scan' : 'off'}.{' '}
        <Link href="/app/settings?section=appearance">Manage preferences</Link>
      </small>
    </div>
  );
}
function Receipt({ id }: { id: string }) {
  const w = useWrite();
  return (
    <div className="row">
      <Form
        submit="Open private receipt"
        message=""
        run={async () => {
          const { data } = await request<{ url: string }>('/receipts/' + id + '/download');
          if (new URL(data.url).protocol !== 'https:') throw Error('Unsafe download');
          const a = document.createElement('a');
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.href = data.url;
          a.click();
        }}
      />
      <Form
        submit="Delete original"
        message=""
        run={async () => {
          if (confirm('Permanently remove this original?')) await w('/receipts/' + id, {}, 'DELETE');
        }}
      />
    </div>
  );
}
function Detail({ t }: { t: Tx }) {
  const m = useMoney(),
    w = useWrite(),
    d = useDay(),
    path = '/transactions/' + t.id,
    canReverse =
      t.status === 'POSTED' &&
      !['SPLIT', 'RECURRING'].includes(t.source || '') &&
      !['SETTLEMENT', 'SHARED_EXPENSE'].includes(t.kind),
    edit = ['EXPENSE', 'INCOME'].includes(t.kind) && canReverse,
    expectedVersion = t.version;
  return (
    <div className="stack">
      <h3>
        {label(t.kind)} · {m(t.amountPaise)}
      </h3>
      <p>
        {t.effectiveDate} · {t.paymentMethod} · {t.status}
      </p>
      <p>{[t.merchant, t.description, t.notes].filter(Boolean).join(' · ')}</p>
      {t.receiptId && <Receipt id={t.receiptId} />}
      {edit && (
        <>
          <details>
            <summary>Edit entry</summary>
            <Form confirmed run={(v) => w(path, { ...transaction(v), expectedVersion }, 'PATCH')}>
              <Entry t={t} />
            </Form>
          </details>
          <details>
            <summary>Save as favourite</summary>
            <Form
              run={(v) => {
                const {
                  kind,
                  walletId,
                  categoryId,
                  amountPaise,
                  paymentMethod,
                  effectiveDate,
                  merchant,
                  notes,
                  description,
                  isAllowance,
                } = t;
                return w('/favorites', {
                  label: v.label,
                  transaction: {
                    kind,
                    walletId,
                    categoryId,
                    amountPaise,
                    paymentMethod,
                    effectiveDate,
                    merchant,
                    notes,
                    description,
                    isAllowance,
                  },
                });
              }}
            >
              <Field title="Favourite name" name="label" />
            </Form>
          </details>
          {t.kind === 'EXPENSE' && (
            <details>
              <summary>Record a refund</summary>
              <Form confirmed submit="Record refund" run={(v) => w(path + '/refunds', v)}>
                <Field title="Refund" money name="amountPaise" />
                <WalletPicker title="Refund received into" name="walletId" />
                <Field title="Received on" name="effectiveDate" type="date" max={d} defaultValue={d} />
              </Form>
            </details>
          )}
        </>
      )}
      {canReverse && (
        <>
          <details>
            <summary>Reverse transaction</summary>
            <Form confirmed submit="Reverse" run={(v) => w(path, { ...v, expectedVersion }, 'DELETE')}>
              <Field title="Reason" name="reason" />
              <Check required>Confirm reversal</Check>
            </Form>
          </details>
        </>
      )}
      {t.revisions?.map((x) => (
        <small key={x.version}>
          Revision {x.version} · {x.reason}
        </small>
      ))}
    </div>
  );
}
function DayPicker({ day, pick }: { day: string; pick: (day: string) => void }) {
  const [month, show] = useState(day.slice(0, 7) + '-01');
  const date = new Date(month),
    count = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  return (
    <div className="datePicker">
      <div className="spread">
        <Button
          variant="ghost"
          aria-label="Previous month"
          onClick={() => show(shift(month, -1).slice(0, 7) + '-01')}
        >
          ←
        </Button>
        <strong>
          {date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
        </strong>
        <Button variant="ghost" aria-label="Next month" onClick={() => show(shift(month, count))}>
          →
        </Button>
      </div>
      <div className="monthDays">
        {[...'SMTWTFS'].map((x, i) => (
          <small key={i}>{x}</small>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const d = shift(month, i);
          return (
            <button
              key={d}
              style={i ? undefined : { gridColumnStart: date.getUTCDay() + 1 }}
              aria-label={d}
              aria-pressed={d === day}
              onClick={() => pick(d)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
export function Transactions() {
  const today = useDay();
  const m = useMoney(),
    o = useOptions(),
    [filters, set] = useState<Values>({}),
    [ready, load] = useState(false),
    [calendar, view] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search),
      v: Values = {};
    for (const key of ['id', 'startDate', 'endExclusive', 'categoryId', 'walletId', 'kind'])
      if (q.get(key)) v[key] = q.get(key)!;
    if (!z.uuid().safeParse(v.id).success) delete v.id;
    for (const key of ['startDate', 'endExclusive'])
      if (!z.iso.date().safeParse(v[key]).success) delete v[key];
    set(v);
    load(true);
  }, []);
  if (!ready) return <Loading />;
  const { id, ...params } = filters,
    path = '/transactions' + query(params),
    end = params.endExclusive || shift(today, 1),
    start = params.startDate || shift(end, -30);
  const summary =
    '/analytics/trends' +
    query({ startDate: start, endExclusive: end, walletId: params.walletId, categoryId: params.categoryId });
  const chooseDay = (d: string) => set({ ...params, startDate: d, endExclusive: shift(d, 1) });
  return (
    <>
      <div className="spread">
        <div>
          <h2>Money in and out</h2>
          <p>Review your records or add a new entry.</p>
        </div>
        <div className="row">
          <Sheet
            title="Add transaction"
            trigger={
              <>
                <Plus />
                Add transaction
              </>
            }
            primary
          >
            <Add />
          </Sheet>
          <CTA to="/app/reports" secondary>
            Export
          </CTA>
        </div>
      </div>
      {start < end && Date.parse(end) - Date.parse(start) <= 3660 * 86400000 && (
        <Read<{ incomePaise: string; expensePaise: string; refundPaise: string }> path={summary}>
          {(x) => (
            <div className="activitySummary">
              <div>
                <small>Ledger overview</small>
                <strong className="summaryPeriod">
                  {start} – {shift(end, -1)}
                </strong>
                <small>Wallet and category filters apply. Other filters affect the list only.</small>
              </div>
              {[
                ['Income', x.incomePaise],
                ['Net expenses', x.expensePaise],
                ['Refunds', x.refundPaise],
              ].map(([name, value]) => (
                <div key={name}>
                  <small>{name}</small>
                  <b>{m(value)}</b>
                </div>
              ))}
            </div>
          )}
        </Read>
      )}
      {id && (
        <div className="card">
          <Read<Tx> path={'/transactions/' + id}>{(t) => <Detail t={t} />}</Read>
        </div>
      )}
      <details className="card filterPanel">
        <summary>
          Search &amp; filters{Object.keys(params).some((x) => x !== 'sort') ? ' · Applied' : ''}
        </summary>
        <Form
          key={path}
          submit={
            <>
              <ListFilter />
              Apply filters
            </>
          }
          message=""
          run={(v, f) => {
            if (v.startDate && v.endExclusive && v.startDate >= v.endExclusive)
              throw Error('Choose an end date after the start.');
            set(v);
            f.closest('details')?.removeAttribute('open');
          }}
        >
          <div className="spread">
            <h3>Find a transaction</h3>
            <Button type="reset" variant="ghost" onClick={() => set({})}>
              Clear filters
            </Button>
          </div>
          <div className="filters">
            <Field
              optional
              name="search"
              title="Search"
              placeholder="Merchant or description"
              defaultValue={params.search}
            />
            {['startDate', 'endExclusive'].map((x, i) => (
              <Field
                key={x}
                optional
                name={x}
                type="date"
                title={i ? 'Until (exclusive)' : 'From'}
                defaultValue={params[x]}
              />
            ))}
            <Field
              optional
              title="Wallet"
              name="walletId"
              options={[['', 'All'], ...o.wallets]}
              defaultValue={params.walletId}
            />
            <Field
              optional
              title="Category"
              name="categoryId"
              options={o.categories(undefined, 'All')}
              defaultValue={params.categoryId}
            />
            <Field
              optional
              title="Type"
              name="kind"
              options={[
                ['', 'All'],
                'EXPENSE',
                'INCOME',
                'TRANSFER',
                'ADJUSTMENT',
                'SHARED_EXPENSE',
                'SETTLEMENT',
                'REFUND',
              ]}
              defaultValue={params.kind}
            />
            <Field
              optional
              title="Payment method"
              name="paymentMethod"
              defaultValue={params.paymentMethod}
              options={[['', 'All'], ...methods]}
            />
            <Field
              title="Sort"
              name="sort"
              defaultValue={params.sort}
              options={[
                ['desc', 'Newest'],
                ['asc', 'Oldest'],
              ]}
            />
          </div>
          <Check defaultChecked={params.includeReversed === 'true'} name="includeReversed" value="true">
            Include reversals
          </Check>
        </Form>
      </details>
      <div className="card">
        <div className="spread">
          <h3>Transaction history</h3>
          <Button variant="outline" aria-expanded={calendar} onClick={() => view(!calendar)}>
            <CalendarDays />
            {calendar ? 'List' : 'Calendar by date'}
          </Button>
        </div>
        {calendar && <DayPicker day={params.startDate || today} pick={chooseDay} />}
        <List<Tx> path={path} key={path}>
          {(xs) => {
            const rows = xs;
            return rows.length ? (
              rows.map((t, i) => (
                <div key={t.id}>
                  {calendar && rows[i - 1]?.effectiveDate !== t.effectiveDate && (
                    <h3 className="mt-6">{t.effectiveDate}</h3>
                  )}
                  <div className="line activityLine">
                    <span className={'txIcon ' + t.kind}>
                      {t.kind === 'INCOME' || t.kind === 'REFUND' ? (
                        <ArrowDownLeft />
                      ) : t.kind === 'TRANSFER' ? (
                        <ArrowLeftRight />
                      ) : (
                        <ArrowUpRight />
                      )}
                    </span>
                    <div>
                      <strong>{t.description || t.merchant || label(t.kind)}</strong>
                      <small>
                        {t.effectiveDate} · {label(t.kind)} · {label(t.paymentMethod)}
                        {t.status === 'POSTED' ? '' : ' · ' + label(t.status)}
                      </small>
                      <small>
                        {o.balances?.find((x) => x.id === t.walletId)?.name || 'Wallet'} ·{' '}
                        {o.categoryRows?.find((x) => x.id === t.categoryId)?.label || 'Uncategorized'}
                      </small>
                    </div>
                    <div className="txAmount">
                      <b>{m(t.amountPaise)}</b>
                      <Sheet title="Transaction details" trigger="Details">
                        <Read<Tx> path={'/transactions/' + t.id}>{(x) => <Detail t={x} />}</Read>
                      </Sheet>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <Empty>
                No entries match this view. <Link href="/app/add">Record an expense or income</Link> or adjust
                your filters.
              </Empty>
            );
          }}
        </List>
      </div>
    </>
  );
}
