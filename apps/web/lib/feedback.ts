import { inr, label } from './utils';

export type Notice = {
  title: string;
  detail?: string;
  walletId?: string;
  destination?: string;
  balance?: boolean;
  activity?: boolean;
};

type Result = {
  kind?: string;
  status?: string;
  walletId?: string;
  destinationWalletId?: string;
  amountPaise?: string;
  targetPaise?: string;
  reservedPaise?: string;
  limitPaise?: string;
  name?: string;
  label?: string;
  receiptId?: string;
  balancePaise?: string;
};

// Use the confirmed resource for amounts. A submitted wallet identifies the selection
// on endpoints that omit it (settlements and reservations).
export function feedback(
  path: string,
  method: string,
  data: unknown,
  input: Record<string, unknown>,
): Notice | undefined {
  if (!data || typeof data !== 'object') return;
  const r = data as Result;
  const selected = typeof input.walletId === 'string' ? input.walletId : undefined;
  const amount = (n?: string) => (n && /^-?\d+$/.test(n) ? inr(n) : '');
  if (path === '/me' && method === 'PATCH')
    return {
      title:
        'notificationPreferences' in input
          ? 'Notification preferences saved'
          : 'displayName' in input
            ? 'Profile saved'
            : 'theme' in input
              ? 'Preferences saved'
              : 'privacyMode' in input
                ? input.privacyMode
                  ? 'Balances hidden'
                  : 'Balances visible'
                : 'Settings saved',
    };
  if (/^\/wallets\/[^/]+$/.test(path) && method === 'PATCH')
    return { title: 'Wallet updated', detail: r.name };
  if (/^\/recurring\/occurrences\/[^/]+\/confirm$/.test(path))
    return { title: 'Scheduled entry recorded', detail: amount(r.amountPaise), activity: true };
  if (path === '/wallets' && r.name)
    return { title: 'Wallet created', detail: [r.name, amount(r.balancePaise)].filter(Boolean).join(' · ') };
  if (/^\/budgets(\/[^/]+)?$/.test(path))
    return {
      title: method === 'POST' ? 'Budget created' : 'Budget updated',
      detail: 'Spending limit ' + amount(r.limitPaise),
    };
  if (/^\/savings\/[^/]+\/(reserve|release)$/.test(path)) {
    const released = path.endsWith('/release');
    const history = (data as { history?: { action: string; walletId: string; amountPaise: string }[] })
      .history;
    const entry = history?.find(
      (x) =>
        x.action === (released ? 'RELEASE' : 'RESERVE') &&
        x.walletId === selected &&
        x.amountPaise === input.amountPaise,
    );
    return {
      title: released ? 'Savings released' : 'Savings reserved',
      walletId: selected,
      detail: [entry && amount(entry.amountPaise), r.label, 'Wallet balance unchanged']
        .filter(Boolean)
        .join(' · '),
    };
  }
  if (/^\/savings(\/[^/]+)?$/.test(path))
    return {
      title: method === 'POST' ? 'Goal created' : 'Goal updated',
      detail: r.label + ' · Target ' + amount(r.targetPaise),
    };
  if (/^\/settlements(\/[^/]+\/(confirm|reverse))?$/.test(path)) {
    const value = amount(r.amountPaise);
    if (r.status === 'PENDING')
      return {
        title: 'Repayment awaiting confirmation',
        detail: value + ' · No balance change yet',
        walletId: selected,
      };
    if (r.status === 'CONFIRMED')
      return {
        title: 'Repayment confirmed',
        detail: value + ' received in',
        walletId: selected,
        balance: true,
      };
    return { title: r.status === 'REVERSING' ? 'Reversal requested' : 'Repayment reversed', detail: value };
  }
  if (/^\/groups\/[^/]+\/expenses$/.test(path))
    return {
      title: 'Shared bill recorded',
      detail: amount(r.amountPaise) + ' paid from',
      walletId: selected,
      balance: true,
    };
  if (/^\/input-drafts\/[^/]+\/confirm$/.test(path) && Array.isArray(data)) {
    if (data.length === 1) return feedback('/transactions', 'POST', data[0], {});
    const totals = ['EXPENSE', 'INCOME'].map((kind) => {
      const rows = data.filter(
        (t) => t.kind === kind && t.status === 'POSTED' && /^\d+$/.test(t.amountPaise),
      );
      return rows.length ? label(kind) + ' ' + inr(rows.reduce((n, t) => n + BigInt(t.amountPaise), 0n)) : '';
    });
    const ids = new Set(data.map((t) => t.walletId));
    return {
      title: data.length + ' entries confirmed',
      detail: totals.filter(Boolean).join(' · '),
      walletId: ids.size === 1 ? data[0].walletId : undefined,
      activity: true,
    };
  }
  if (!/^\/(transactions(\/[^/]+(\/refunds)?)?|transfers|wallets\/[^/]+\/adjust)$/.test(path)) return;
  const value = amount(r.amountPaise);
  const base = { walletId: r.walletId, destination: r.destinationWalletId, balance: !r.destinationWalletId };
  if (!value || !r.kind) return { title: 'Transaction saved', activity: true };
  if (r.status === 'REVERSED')
    return {
      ...base,
      title: label(r.kind) + ' reversed',
      detail:
        value +
        (r.kind === 'EXPENSE' ? ' restored to' : r.kind === 'TRANSFER' ? ' originally moved from' : ' ·'),
    };
  if (method === 'PATCH')
    return { ...base, title: label(r.kind) + ' updated', detail: 'New amount ' + value + ' ·' };
  if (r.kind === 'TRANSFER') return { ...base, title: 'Transfer completed', detail: value + ' moved from' };
  if (r.kind === 'REFUND') return { ...base, title: 'Refund recorded', detail: value + ' returned to' };
  if (r.kind === 'ADJUSTMENT')
    return {
      ...base,
      title: 'Wallet adjusted',
      detail: value + (String(input.deltaPaise).startsWith('-') ? ' deducted from' : ' added to'),
    };
  const income = r.kind === 'INCOME';
  return {
    ...base,
    title: (income ? 'Income added' : 'Expense recorded') + (r.receiptId ? ' · Receipt attached' : ''),
    detail: value + (income ? ' credited to' : ' deducted from'),
  };
}
