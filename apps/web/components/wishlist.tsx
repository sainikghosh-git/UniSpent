'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, ScanText } from 'lucide-react';
import { useAccount, useDay, useWrite } from '@/lib/account';
import { request } from '@/lib/api';
import { inr, label, shift, rupees } from '@/lib/utils';
import { Field, Form, Issue, Button } from './ui';
import type { Goal } from './dashboard';

async function optimize(file: File) {
  if (file.size > 10485760 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw Error('Choose a PNG, JPEG or WebP up to 10 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = bitmap;
    if (width * height > 24000000 || Math.max(width, height) > 12000)
      throw Error('Choose a smaller picture.');
    const canvas = document.createElement('canvas');
    for (const edge of [1200, 900, 600, 400]) {
      const scale = Math.min(edge / Math.max(width, height), 1);
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/webp', 0.8);
      if (data.startsWith('data:image/webp;base64,') && data.length <= 349547) return data;
    }
    throw Error('Couldn’t prepare this image. Try a smaller photo.');
  } finally {
    bitmap.close();
  }
}
export function GoalEditor({ g }: { g?: Goal }) {
  const write = useWrite(),
    [target, set] = useState(g ? rupees(g.targetPaise) : ''),
    [image, change] = useState<string | null>(),
    [file, choose] = useState<File>(),
    [busy, wait] = useState(false),
    [error, fail] = useState<unknown>(),
    [suggestion, suggest] = useState('');
  async function processFile(f: File, scan = false) {
    wait(true);
    fail(null);
    suggest('');
    try {
      if (scan) {
        const { extract } = await import('@/lib/reader');
        const [result] = await extract([f]);
        const price = result.extractedText
          .match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i)?.[1]
          ?.replaceAll(',', '');
        if (!price || !/^\d{1,13}(\.\d{1,2})?$/.test(price))
          throw Error('No clear rupee price found. Enter the target yourself.');
        suggest(price);
      } else {
        const data = await optimize(f);
        change(data);
        choose(f);
      }
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  return (
    <Form confirmed
      run={async (v) => {
        if (busy) throw Error('Please wait for the image to finish processing.');
        if (v.shoppingUrl) {
          const url = new URL(v.shoppingUrl);
          if (url.protocol !== 'https:' || url.username || url.password)
            throw Error('Use an HTTPS shopping link without credentials.');
        }
        await write(
          '/savings' + (g ? '/' + g.id : ''),
          {
            ...v,
            priority: v.priority || null,
            targetDate: v.targetDate || null,
            shoppingUrl: v.shoppingUrl || null,
            image,
            expectedVersion: g?.version,
          },
          g ? 'PATCH' : 'POST',
        );
      }}
    >
      <Field title="Goal" name="label" defaultValue={g?.label} maxLength={100} />
      <Field money title="Target" name="targetPaise" value={target} onChange={(e) => set(e.target.value)} />
      <div className="columns">
        <Field
          title="Target date (optional)"
          type="date"
          name="targetDate"
          optional
          defaultValue={g?.targetDate}
        />
        <Field
          title="Priority (optional)"
          name="priority"
          options={[['', 'No priority'], 'HIGH', 'MEDIUM', 'LOW']}
          optional
          defaultValue={g?.priority}
        />
      </div>
      <Field
        title="Shopping link (optional)"
        name="shoppingUrl"
        type="url"
        placeholder="https://"
        optional
        maxLength={2048}
        defaultValue={g?.shoppingUrl}
      />
      <label>
        {g?.hasImage ? 'Replace photo' : 'Product photo or screenshot (optional)'}
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void processFile(f);
            e.target.value = '';
          }}
        />
      </label>
      <small>Private · JPG, PNG or WebP up to 10 MB. Crop out personal details first.</small>
      {busy && <p role="status">Processing on this device…</p>}
      {image && (
        <Image unoptimized src={image} width={96} height={96} className="wishImage" alt="Selected product" />
      )}
      <div className="row">
        {file && (
          <Button
            disabled={busy}
            variant="outline"
            type="button"
            onClick={() => void processFile(file, true)}
          >
            <ScanText />
            Suggest price
          </Button>
        )}
        {(image || (g?.hasImage && image !== null)) && (
          <Button
            variant="ghost"
            type="button"
            disabled={busy}
            onClick={() => {
              change(null);
              choose(undefined);
              suggest('');
              fail(null);
            }}
          >
            Remove photo
          </Button>
        )}
      </div>
      {image === null && g?.hasImage && <small>Save to remove the photo.</small>}
      {suggestion && (
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            set(suggestion);
            suggest('');
          }}
        >
          Confirm ₹{suggestion} as target
        </Button>
      )}
      <Issue error={error} />
    </Form>
  );
}
function Photo({ id }: { id: string }) {
  const [src, show] = useState(''),
    [error, fail] = useState<unknown>(),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let url = '';
    void request<Blob>('/savings/' + id + '?image=true', 'GET', undefined, undefined, controller.signal, true)
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          url = URL.createObjectURL(data);
          show(url);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, attempt]);
  return error ? (
    <Issue
      error={error}
      retry={() => {
        fail(null);
        retry(attempt + 1);
      }}
    />
  ) : src ? (
    <Image src={src} className="wishImage" width={112} height={112} alt="Wishlist item" unoptimized />
  ) : (
    <span role="status">Loading photo…</span>
  );
}
export function Wish({ g }: { g: Goal }) {
  const { privacyMode, timezone } = useAccount(),
    today = useDay();
  const saved = BigInt(g.reservedPaise),
    target = BigInt(g.targetPaise),
    left = target > saved ? target - saved : 0n;
  const start =
    g.history[0] &&
    new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }).format(new Date(g.history[0].createdAt));
  const elapsed = start ? BigInt(Math.max(1, (Date.parse(today) - Date.parse(start)) / 86400000 + 1)) : 0n;
  const eta = saved && elapsed ? (left * elapsed + saved - 1n) / saved : null;
  const days =
    g.targetDate && g.targetDate > today
      ? BigInt((Date.parse(g.targetDate) - Date.parse(today)) / 86400000)
      : 30n;
  return (
    <div className="wish">
      {!privacyMode && g.hasImage && <Photo key={g.version} id={g.id} />}
      <div className="stack">
        <h3>
          {privacyMode ? 'Savings goal' : g.label} · {label(g.status)}
          {g.priority && ' · ' + label(g.priority) + ' priority'}
        </h3>
        {!privacyMode && (
          <>
            <p>
              {inr(saved)} of {inr(target)} · {inr(left)} left{g.targetDate && ' · Target ' + g.targetDate}
            </p>
            <progress aria-label="Goal progress" value={Number(saved)} max={Number(target)} />
            {left > 0n && g.status === 'ACTIVE' && (
              <small>
                Save {inr((left + days - 1n) / days)} a day{' '}
                {g.targetDate && g.targetDate > today ? 'to meet your date' : 'for a 30-day plan'}.{' '}
                {eta !== null && eta < 100000n
                  ? 'Estimated finish at your current pace · ' + shift(today, Number(eta))
                  : 'Make a contribution to see a finish estimate.'}
              </small>
            )}
            {g.shoppingUrl && (
              <a className="row" href={g.shoppingUrl} target="_blank" rel="noopener noreferrer nofollow">
                Open shopping link · {new URL(g.shoppingUrl).hostname}
                <ArrowUpRight />
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}
