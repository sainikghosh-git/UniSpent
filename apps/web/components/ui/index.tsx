'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useRef, type ReactNode } from 'react';
import { ArrowRight, LoaderCircle, X } from 'lucide-react';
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
export function Issue({ error, retry }: { error: unknown; retry?: () => void }) {
  return error ? (
    <div className="issue" role="alert">
      {error instanceof Error ? error.message : 'Please retry.'}{' '}
      {retry && (
        <Button type="button" variant="ghost" onClick={retry}>
          Retry
        </Button>
      )}
    </div>
  ) : null;
}
export function Empty({ children, art = 'wallet' }: { children: ReactNode; art?: string }) {
  return (
    <div className="empty">
      <Image src={'/' + art + '.webp'} alt="" width={82} height={82} />
      <p>{children}</p>
    </div>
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
  return (
    <label>
      {title}
      {money ? ' (₹)' : ''}
      {options ? (
        <select
          name={props.name}
          defaultValue={props.defaultValue}
          value={props.value}
          required={!optional}
          disabled={props.disabled}
          onChange={props.onChange as unknown as React.ChangeEventHandler<HTMLSelectElement>}
        >
          {options.map((x) =>
            typeof x === 'string' ? (
              <option key={x} value={x}>
                {label(x)}
              </option>
            ) : (
              <option key={x[0]} value={x[0]}>
                {x[1]}
              </option>
            ),
          )}
        </select>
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
  message = 'Saved',
  reset = false,
}: {
  children?: ReactNode;
  run: (v: Values, f: HTMLFormElement) => Promise<unknown> | void;
  submit?: ReactNode;
  message?: string;
  reset?: boolean;
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState<unknown>(),
    [done, ok] = useState(false),
    lock = useRef(false);
  return (
    <form
      method="post"
      className="stack"
      onChange={() => ok(false)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (lock.current) return;
        lock.current = true;
        set(true);
        fail(null);
        ok(false);
        const f = e.currentTarget;
        try {
          await run(fields(f), f);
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
      {done && message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      <Button disabled={busy}>
        {busy ? <LoaderCircle className="animate-spin" /> : null}
        {submit}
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
