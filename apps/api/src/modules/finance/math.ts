import { check, day, days, plus, sum, pos } from './core';
export function safe(B: bigint, F: bigint, S: bigint, O: bigint, N: number, purchase = 0n) {
  const A = B - F - S - O - purchase;
  return {
    balancePaise: B,
    fixedPaise: F,
    reservedPaise: S,
    payablePaise: O,
    availablePaise: A,
    days: N,
    dailyPaise: N > 0 ? pos(A) / BigInt(N) : null,
    shortfallPaise: pos(-A),
    status: N > 0 ? 'ACTIVE' : 'EXPIRED',
  };
}
export function forecast(available: bigint, net: bigint, observed: number) {
  const n = BigInt(observed);
  return {
    observedDays: observed,
    lookbackDays: 14,
    pacePaise: observed >= 7 ? pos(net) / n : null,
    daysLeft: observed >= 7 && net > 0n ? (pos(available) * n) / net : null,
    status: observed < 7 ? 'INSUFFICIENT_HISTORY' : net <= 0n ? 'ZERO_PACE' : 'ESTIMATE',
  };
}
export function advance(anchor: string, from: string, cadence: string, interval?: number | null) {
  const daysStep = cadence === 'WEEKLY' ? 7 : cadence === 'DAILY' ? 1 : cadence === 'CUSTOM' ? interval : 0;
  if (daysStep) return plus(from, daysStep);
  const t = new Date(from);
  t.setUTCDate(1);
  t.setUTCMonth(t.getUTCMonth() + (cadence === 'YEARLY' ? 12 : 1));
  const last = new Date(t);
  last.setUTCMonth(t.getUTCMonth() + 1, 0);
  t.setUTCDate(Math.min(new Date(anchor).getUTCDate(), last.getUTCDate()));
  return day(t);
}
export function cycleDays(start: string, end: string) {
  const n = days(start, end);
  check(n > 0 && n <= 3660, 'INVALID_PERIOD', 422);
  return n;
}
export function reserveFunds(balance: bigint, total: bigint, reserved: bigint, n: bigint, release: boolean) {
  check(n > 0n);
  if (release) check(n <= reserved, 'RELEASE_EXCEEDS_RESERVE');
  else check(n <= balance - total, 'INSUFFICIENT_FUNDS_FOR_RESERVATION');
  return balance - total + (release ? n : -n);
}
export function split(
  total: bigint,
  mode: 'EQUAL' | 'PERCENTAGE' | 'EXACT',
  shares: { memberId: string; amountPaise?: string; basisPoints?: number }[],
) {
  check(
    total > 0n && shares.length >= 2 && new Set(shares.map((s) => s.memberId)).size === shares.length,
    'INVALID_SHARES',
    422,
  );
  if (mode === 'EXACT') {
    const v = shares.map((x) => BigInt(x.amountPaise ?? '-1'));
    check(v.every((n) => n >= 0n) && sum(v) === total, 'INVALID_SHARES', 422);
    return v;
  }
  const weights = shares.map((x) => (mode === 'EQUAL' ? 1n : BigInt(x.basisPoints ?? -1)));
  const den = sum(weights);
  check(mode === 'EQUAL' || (den === 10000n && weights.every((n) => n >= 0n)), 'INVALID_PERCENTAGES', 422);
  const out = weights.map((w) => (w * total) / den);
  const order = weights
    .map((w, i) => ({ i, r: (w * total) % den, key: shares[i]!.memberId }))
    .sort((a, b) => Number(b.r - a.r) || (a.key < b.key ? -1 : 1));
  for (const { i } of order.slice(0, Number(total - sum(out)))) out[i] = out[i]! + 1n;
  return out;
}
export function allocation(left: bigint, n: bigint) {
  check(n > 0n && n <= left, 'SETTLEMENT_OVERPAY');
  return left - n;
}
export function carry(limit: bigint, spent: bigint, enabled: boolean) {
  return enabled ? pos(limit - spent) : 0n;
}
export function compare(current: bigint, previous: bigint) {
  return {
    differencePaise: current - previous,
    changeBasisPoints: previous > 0n ? ((current - previous) * 10000n) / previous : null,
  };
}
