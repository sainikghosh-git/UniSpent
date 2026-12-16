'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { z } from 'zod';
import { useMoney, useDay, useWrite, useOptions, useAccount, Action, Read, List } from '@/lib/account';
import { label, query, rupees } from '@/lib/utils';
import { request } from '@/lib/api';
import { Button, CTA, Form, Sheet, Empty, Issue, Loading, Check, Field, type Values } from './ui';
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
export const methods = ['UPI', 'CASH', 'CARD', 'BANK_TRANSFER', 'OTHER'];
const mime = 'image/png,image/jpeg,image/webp,application/pdf';
function Entry({ t, prefix = '', suggestion }: { t?: Partial<Tx>; prefix?: string; suggestion?: string }) {
  const o = useOptions(),
    d = useDay(),
    [kind, set] = useState(t?.kind || 'EXPENSE'),
    cats = o.categories(kind);
  return (
    <div className="stack">
      <div className="columns">
        <Field
          title="Type"
          name={prefix + 'kind'}
          value={kind}
          options={['EXPENSE', 'INCOME']}
          onChange={(e) => set(e.target.value)}
        />
        <Field
          title="Amount"
          name={prefix + 'amountPaise'}
          money
          defaultValue={t?.amountPaise ? rupees(t.amountPaise) : ''}
        />
        <Field title="Wallet" name={prefix + 'walletId'} options={o.wallets} defaultValue={t?.walletId} />
        <Field
          title="Payment method"
          name={prefix + 'paymentMethod'}
          options={methods}
          defaultValue={t?.paymentMethod || 'OTHER'}
        />
        <Field
          title="Category"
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
        name={prefix + 'description'}
        optional
        maxLength={500}
        defaultValue={t?.description || ''}
      />
      <details open={!!t?.merchant || !!t?.notes}>
        <summary>Merchant & notes</summary>
        <Field
          title="Merchant"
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
            <Image src="/scan.webp" alt="" height={86} width={86} />
            <p>
              Images use English OCR on this device. PDFs need selectable text. Check and edit the extracted
              text before sending it for review. Remove private identifiers.
            </p>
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
              <textarea name="text" maxLength={2000} placeholder="Chai 30, metro 50" required />
            </label>
            <small>Rule-based drafts work without external AI. Check each amount before confirming.</small>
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
          location.assign('/app/transactions');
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
export function Add() {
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
  if (!o.wallets.length) return <CTA to="/app/wallets">Create a wallet first</CTA>;
  return (
    <div className="stack card">
      <div className="row tabs">
        {['Manual', 'Smart Entry', 'Smart Scan'].map((s, i) => (
          <Button key={s} variant={i === tab ? 'primary' : 'ghost'} onClick={() => set(i)}>
            {s}
          </Button>
        ))}
      </div>
      {tab ? (
        <Smart key={tab} scan={tab === 2} />
      ) : (
        <>
          <details>
            <summary>Use a favourite</summary>
            <List<{ id: string; label: string; transaction: Tx }> path="/favorites">
              {(xs) =>
                xs.length ? (
                  xs.map((x) => (
                    <div key={x.id} className="spread">
                      <Button
                        variant="outline"
                        onClick={() => pick({ ...x.transaction, id: x.id, effectiveDate: day })}
                      >
                        {x.label}
                      </Button>
                      <Action path={'/favorites/' + x.id} method="DELETE" confirm="Remove this favourite?">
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
            submit="Save transaction"
            message=""
            run={async (v) => {
              await w('/transactions', transaction(v));
              location.assign('/app/transactions');
            }}
          >
            <Entry t={fav} />
          </Form>
        </>
      )}
      <small>
        Original receipt storage is {p.retainReceipts ? 'available with Smart Scan' : 'off'}.{' '}
        <Link href="/app/settings">Manage preferences</Link>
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
    o = useOptions(),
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
            <Form run={(v) => w(path, { ...transaction(v), expectedVersion }, 'PATCH')}>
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
              <Form submit="Record refund" run={(v) => w(path + '/refunds', v)}>
                <Field title="Refund" money name="amountPaise" />
                <Field title="Wallet" name="walletId" options={o.wallets} />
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
            <Form submit="Reverse" run={(v) => w(path, { ...v, expectedVersion }, 'DELETE')}>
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
export function Transactions() {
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
    set(v);
    load(true);
  }, []);
  if (!ready) return <Loading />;
  const { id, method, ...params } = filters,
    path = '/transactions' + query(params);
  return (
    <>
      <div className="spread">
        <Sheet title="Add transaction" trigger="Add transaction" primary>
          <Add />
        </Sheet>
        <CTA to="/app/reports" secondary>
          Export
        </CTA>
      </div>
      {id && (
        <div className="card">
          <Read<Tx> path={'/transactions/' + id}>{(t) => <Detail t={t} />}</Read>
        </div>
      )}
      <div className="card">
        <Form submit="Apply filters" message="" run={(v) => set(v)}>
          <div className="filters">
            <Field optional name="search" title="Search" />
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
            <Field optional title="Method on page" name="method" options={[['', 'All'], ...methods]} />
            <Field
              title="Sort"
              name="sort"
              options={[
                ['desc', 'Newest'],
                ['asc', 'Oldest'],
              ]}
            />
          </div>
          <Check name="includeReversed" value="true">
            Include reversals
          </Check>
        </Form>
      </div>
      <div className="card">
        <Button variant="outline" onClick={() => view(!calendar)}>
          {calendar ? 'List' : 'Calendar by date'}
        </Button>
        <List<Tx> path={path} key={path}>
          {(xs) => {
            const rows = xs.filter((x) => !method || x.paymentMethod === method);
            return rows.length ? (
              rows.map((t, i) => (
                <div key={t.id}>
                  {calendar && rows[i - 1]?.effectiveDate !== t.effectiveDate && (
                    <h3 className="mt-6">{t.effectiveDate}</h3>
                  )}
                  <div className="spread line">
                    <div>
                      {t.description || t.merchant || label(t.kind)}
                      <small>
                        {t.effectiveDate} · {t.kind} · {t.paymentMethod} · {t.status}
                      </small>
                    </div>
                    <div className="row">
                      <b>{m(t.amountPaise)}</b>
                      <Sheet title="Transaction details" trigger="Details">
                        <Read<Tx> path={'/transactions/' + t.id}>{(x) => <Detail t={x} />}</Read>
                      </Sheet>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <Empty>No matching transactions on this page.</Empty>
            );
          }}
        </List>
      </div>
    </>
  );
}
