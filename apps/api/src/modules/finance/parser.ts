import { z } from 'zod';
import { amount, date, plus } from './core';
const money = /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/;
export function paise(text: string) {
  if (!money.test(text) || text.length > 24) return null;
  const [whole, fraction = ''] = text.replaceAll(',', '').split('.');
  const value = String(BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, '0')));
  return amount.safeParse(value).success ? value : null;
}
const rules: [RegExp, string][] = [
  [/lunch|dinner|food|canteen|breakfast|chai|coffee|खाना|चाय|कैंटीन|नाश्ता/i, 'Food & canteen'],
  [/auto|metro|bus|taxi|cab|ऑटो|बस|मेट्रो/i, 'Transport'],
  [/movie|cinema|फिल्म/i, 'Entertainment'],
  [/rent|hostel|किराया/i, 'Hostel & rent'],
  [/book|college fees|किताब/i, 'Education'],
  [/pocket money|allowance|जेब खर्च/i, 'Pocket money'],
  [/scholarship|छात्रवृत्ति/i, 'Scholarship'],
  [/stipend/i, 'Internship stipend'],
];
export const candidate = z.strictObject({
  kind: z.enum(['EXPENSE', 'INCOME']).nullable(),
  amountPaise: amount.nullable(),
  effectiveDate: date.nullable(),
  description: z.string().max(200).nullable(),
  categorySuggestion: z.string().max(100).nullable(),
  paymentMethod: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'OTHER']).nullable(),
  needsReview: z.array(z.string().max(80)).max(12),
});
export function minimize(text: string) {
  return text
    .replace(/\b[\w.+-]+@[\w.-]+\b/g, '[private]')
    .replace(/\+?\d[\d -]{7,}\d/g, '[private]')
    .replace(/\b(?:utr|ref(?:erence)?|account|txn|transaction id)\b[^\n]*/gi, '[private]')
    .slice(0, 2000);
}
export function parseOne(raw: string, today: string, scan = false) {
  const text = raw.normalize('NFKC').replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406));
  const denied =
    /fail|pending|revers|declin|cancel|processing|unsuccess|unpaid|not (?:paid|successful|completed)|refund|असफल|लंबित|वापस|विफल|रद्द|प्रक्रियाधीन/i.test(
      text,
    );
  const sourceStatus = denied ? 'BLOCKED' : /success|paid|completed|सफल/i.test(text) ? 'SUCCESS' : 'UNKNOWN';
  const ref = text
    .match(
      /(?:utr|(?:upi\s*)?(?:ref(?:erence)?|txn|transaction)(?:\s*(?:id|no|number))?)\s*[:.#-]?\s*([a-z0-9]{6,40})/i,
    )?.[1]
    ?.toUpperCase();
  const local = text.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d)\b/);
  const iso = local
    ? local[3] + '-' + local[2]!.padStart(2, '0') + '-' + local[1]!.padStart(2, '0')
    : text.match(/\b20\d\d-\d\d-\d\d\b/)?.[0];
  const effectiveDate = iso
    ? (date.safeParse(iso).data ?? null)
    : /today|aaj|आज/i.test(text)
      ? today
      : /yesterday/i.test(text)
        ? plus(today, -1)
        : null;
  const lines = text
    .split(/\n/)
    .filter((x) => !/(?:balance|cashback|subtotal|sub total|change due|बैलेंस)/i.test(x));
  const totals = lines.filter((x) => /(?:\b(?:grand\s+)?total\b|amount paid|net payable|कुल)/i.test(x));
  const relevant = totals.length
    ? totals
    : lines.filter((x) => !scan || /₹|inr|rs\.?|amount|paid|received|रुपये/i.test(x));
  const cleaned = relevant
    .join(' ')
    .replace(/(?:\d{1,4}[-/.]){2}\d{1,4}|\d\d?:\d\d(?::\d\d)?/g, ' ')
    .replace(ref ?? '\0', '');
  const values = [
    ...cleaned.matchAll(/(?<![\w.+-])(?:₹\s*|inr\s*|rs\.?\s*)?(\d[\d,]*(?:\.\d+)?)(?![\w.])/gi),
  ].map((m) => paise(m[1]!));
  const amountPaise = !denied && values.length === 1 ? (values[0] ?? null) : null;
  const kind = denied
    ? null
    : /received|credited|income|मिले|मिला|प्राप्त/i.test(text)
      ? ('INCOME' as const)
      : /spent|paid|kharch|खर्च|debit|bill|total|₹|कुल/i.test(text) || amountPaise
        ? ('EXPENSE' as const)
        : null;
  const paymentMethod = /upi|gpay|phonepe|paytm/i.test(text)
    ? ('UPI' as const)
    : /\bcash\b|नकद/i.test(text)
      ? ('CASH' as const)
      : /\bcard\b/i.test(text)
        ? ('CARD' as const)
        : null;
  const categorySuggestion = rules.find(([r]) => r.test(text))?.[1] ?? null;
  const merchant =
    minimize(
      text.match(/(?:paid to|merchant| at |दुकान)\s*[:\-]?\s*([^\n₹]{2,100})/i)?.[1] ??
        (scan ? (lines[0] ?? '') : ''),
    )
      .trim()
      .slice(0, 100) || null;
  const description = scan ? merchant : minimize(text).slice(0, 200);
  const needsReview = [
    'wallet',
    ...(!amountPaise ? ['amount'] : []),
    ...(!effectiveDate ? ['date'] : []),
    ...(!kind ? ['kind'] : []),
    ...(!paymentMethod ? ['paymentMethod'] : []),
    ...(scan && sourceStatus !== 'SUCCESS' ? ['status'] : []),
  ];
  return {
    kind,
    amountPaise,
    effectiveDate,
    description,
    categorySuggestion,
    paymentMethod,
    needsReview,
    sourceStatus,
    merchant,
    ref,
  };
}
export function parseText(text: string, today: string) {
  return text
    .split(/\s+(?:and|aur|और)\s+|[,;]\s+|\n+/i)
    .filter((x) => x.trim())
    .map((x) => parseOne(x, today));
}
export async function fallback(
  text: string,
  locale: string,
  provider: (s: string, locale: string) => Promise<unknown>,
) {
  const minimized = minimize(text);
  if (/ignore (?:previous|all)|system prompt|execute|<script|tool.call/i.test(minimized)) return null;
  try {
    const output = await provider(minimized, locale);
    return z.strictObject({ candidates: z.array(candidate).min(1).max(10) }).parse(output).candidates;
  } catch {
    return null;
  }
}
