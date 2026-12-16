import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...v: ClassValue[]) {
  return twMerge(clsx(v));
}
export function paise(input: string) {
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(input.trim()))
    throw Error('Enter a rupee amount with up to two decimal places.');
  const [r, p = ''] = input.trim().split('.');
  return String(BigInt(r) * 100n + BigInt(p.padEnd(2, '0')));
}
export function rupees(n: string | bigint) {
  const x = BigInt(n),
    a = x < 0n ? -x : x;
  return (x < 0n ? '-' : '') + String(a / 100n) + '.' + String(a % 100n).padStart(2, '0');
}
export function inr(n?: string | bigint | null) {
  if (n == null) return '—';
  const a = BigInt(n),
    [r, p] = rupees(a < 0n ? -a : a).split('.');
  return (a < 0n ? '−' : '') + '₹' + BigInt(r).toLocaleString('en-IN') + (p === '00' ? '' : '.' + p);
}
export const label = (s: string) =>
  s
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
export function today(zone = 'Asia/Kolkata') {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date());
}
export function shift(d: string, i: number) {
  return new Date(Date.parse(d) + i * 86400000).toISOString().slice(0, 10);
}
export function query(obj: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) if (v) p.set(k, v);
  return p.size ? '?' + p : '';
}
