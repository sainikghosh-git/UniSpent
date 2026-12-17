'use client';
import Link from 'next/link';
import Image from 'next/image';
import { Fault } from '@/lib/api';
import { useEffect, useState, useRef, type ReactNode } from 'react';
import { ArrowRight, CalendarDays, ChevronDown, LoaderCircle, X } from 'lucide-react';
import { Button } from './button';
import { label, paise } from '@/lib/utils';
export { Button };
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="UniSpent home">
      {['transparent', 'white'].map((c) => (
        <Image
          unoptimized
          key={c}
          className={c}
          src={'/' + c + '.png'}
          width={540}
          height={130}
          alt="UniSpent"
          priority
        />
      ))}
    </Link>
  );
}
export function CTA({
  to,
  children,
  secondary = false,
}: {
  to: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Button asChild variant={secondary ? 'outline' : 'primary'}>
      <Link href={to}>
        {children}
        {!secondary && <ArrowRight />}
      </Link>
    </Button>
  );
}
export function Loading() {
  return (
    <p role="status" className="row">
      <LoaderCircle className="animate-spin" /> Loading…
    </p>
  );
}
export function LoadingRows() {
  return (
    <div role="status" className="loadingRows">
      <span className="sr-only">Loading…</span>
      <i />
      <i />
      <i />
    </div>
  );
}
export function useRemaining(until = 0) {
  const [now, tick] = useState(0);
  useEffect(() => {
    if (!until) return;
    tick(Date.now());
    if (until <= Date.now()) return;
    const timer = setInterval(() => {
      tick(Date.now());
      if (Date.now() >= until) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);
  return now ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}
export function Issue({ error, retry }: { error: unknown; retry?: () => void }) {
  const fault = error instanceof Fault ? error : null;
  const remaining = useRemaining(fault?.until);
  const funds = fault?.code?.startsWith('INSUFFICIENT_FUNDS');
  const ref = useRef<HTMLDialogElement>(null),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!error) return;
    if (funds) ref.current?.showModal();
    else box.current?.focus();
  }, [error, funds]);
  if (!error) return null;
  const text =
    error instanceof Error && ['Error', 'Fault'].includes(error.name)
      ? error.message
      : 'We couldn’t complete this step. Check your entries and try again.';
  if (funds)
    return (
      <dialog ref={ref} aria-label="Not enough available balance">
        <h2>Not enough available balance</h2>
        <p className="my-4">{text}</p>
        <Button type="button" onClick={() => ref.current?.close()}>
          Review wallet and amount
        </Button>
      </dialog>
    );
  return (
    <div className="issue" tabIndex={-1} ref={box} role="alert">
      <strong>
        {fault?.status === 0
          ? 'Connection interrupted'
          : fault?.status === 401
            ? 'Sign-in required'
            : fault?.status === 429
              ? fault.code === 'QUOTA_EXCEEDED'
                ? 'Processing limit reached'
                : 'Too many attempts'
              : 'Something needs your attention'}
      </strong>
      {text}
      {fault?.until && (
        <span className="block mt-2 font-semibold" aria-live="off">
          {remaining ? 'Try again in ' + remaining + 's' : 'You can try again now.'}
        </span>
      )}
      {retry && (
        <Button type="button" variant="outline" disabled={remaining > 0} onClick={retry}>
          Retry
        </Button>
      )}
    </div>
  );
}
export function Empty({ children, art = 'journal' }: { children: ReactNode; art?: string }) {
  return (
    <div className="empty">
      <Image src={'/' + art + '.webp'} alt="" width={82} height={82} />
      <p>{children}</p>
    </div>
  );
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="selectControl">
      <select {...props} />
      <ChevronDown aria-hidden="true" />
    </span>
  );
}
export type Option = string | [string, string];
export function Field({
  title,
  options,
  optional,
  money,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  title: string;
  options?: Option[];
  optional?: boolean;
  money?: boolean;
}) {
  const [term, find] = useState('');
  return (
    <div className="field">
      {options && options.length > 20 && (
        <input
          type="search"
          aria-label={'Search ' + title}
          placeholder={'Search ' + title.toLowerCase()}
          value={term}
          onChange={(e) => find(e.target.value)}
        />
      )}
      <label>
        {title}
        {money ? ' (₹)' : ''}
        {options ? (
          <Select
            name={props.name}
            defaultValue={props.defaultValue}
            value={props.value}
            required={!optional}
            disabled={props.disabled}
            onChange={props.onChange as unknown as React.ChangeEventHandler<HTMLSelectElement>}
          >
            {options.map((x) => {
              const [value, title] = typeof x === 'string' ? [x, label(x)] : x;
              return (
                <option
                  key={value}
                  value={value}
                  hidden={!title.toLowerCase().includes(term.trim().toLowerCase())}
                >
                  {title}
                </option>
              );
            })}
          </Select>
        ) : props.type === 'date' ? (
          <span className="dateControl">
            <input required={!optional} {...props} />
            <CalendarDays aria-hidden="true" />
          </span>
        ) : (
          <input
            required={!optional}
            {...(money
              ? {
                  inputMode: 'decimal',
                  pattern: '[0-9]{1,13}([.][0-9]{1,2})?',
                  placeholder: '0.00',
                  'data-money': 'yes',
                }
              : {})}
            {...props}
          />
        )}
      </label>
    </div>
  );
}
export function Check({ children, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="check">
      <input type="checkbox" {...p} />
      {children}
    </label>
  );
}
export type Values = Record<string, string>;
export function fields(form: HTMLFormElement) {
  const data = new FormData(form),
    v: Values = {};
  for (const [k, x] of data)
    if (typeof x === 'string' && x.trim()) {
      const el = form.elements.namedItem(k);
      v[k] = el instanceof HTMLInputElement && el.dataset.money ? paise(x) : x.trim();
    }
  return v;
}
export function Form({
  children,
  run,
  submit = 'Save',
  confirmed = false,
  message = 'Saved',
  reset = false,
}: {
  children?: ReactNode;
  run: (v: Values, f: HTMLFormElement) => Promise<unknown> | void;
  submit?: ReactNode;
  confirmed?: boolean;
  message?: string;
  reset?: boolean;
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState<unknown>(),
    [done, ok] = useState(false),
    cooldown = useRemaining(error instanceof Fault ? error.until : 0),
    lock = useRef(false);
  return (
    <form
      method="post"
      aria-busy={busy}
      className="stack"
      onChange={() => ok(false)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (lock.current || cooldown) return;
        lock.current = true;
        set(true);
        fail(null);
        ok(false);
        const f = e.currentTarget;
        try {
          await run(fields(f), f);
          if (confirmed) f.closest('dialog')?.close();
          if (reset) f.reset();
          ok(true);
        } catch (err) {
          fail(err);
        } finally {
          set(false);
          lock.current = false;
        }
      }}
    >
      {children}
      <Issue error={error} />
      {done && !confirmed && message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      <Button disabled={busy || !!cooldown}>
        {busy ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
        {submit}
        {busy && <span className="sr-only"> Processing</span>}
      </Button>
    </form>
  );
}
export function Sheet({
  trigger,
  children,
  title,
  primary = false,
}: {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
  primary?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [open, set] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant={primary ? 'primary' : 'outline'}
        onClick={() => {
          set(true);
          ref.current?.showModal();
        }}
      >
        {trigger}
      </Button>
      <dialog ref={ref} aria-label={title} onClose={() => set(false)}>
        <div className="spread">
          <h2>{title}</h2>
          <Button
            variant="ghost"
            size="icon"
            type="button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
          >
            <X />
          </Button>
        </div>
        {open && children}
      </dialog>
    </>
  );
}
