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
// Preserve line boundaries. A missing currency glyph is only safe after an explicit amount label.
function scanAmount(text: string) {
  const exclude =
    /balance|cash\s*back|reward|points|\bfees?\b|\bcharges?\b|discount|saving|subtotal|sub total|change due|\btax\b|\bending\b|account|a\/c|phone number|mobile number|reference|ref\s*(?:no|id|#)|surcharge|commission|voucher|bonus|coins|संदर्भ|\butr\b|(?:txn|transaction|upi)\s*(?:id|no|ref)|बैलेंस/i;
  const paid =
    /(?:\b(?:amount paid|total paid|paid amount|payment amount|amount sent|amount transferred|grand total|net payable|total|amount|paid|sent|received|transferred)\b|कुल)\s*[:=-]?\s*$/i;
  const values: string[] = [];
  let previous = '';
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const skip = exclude.test(line);
    if (!skip && !(exclude.test(previous) && !/\d/.test(previous) && !/[a-z]{4}/i.test(line))) {
      for (const m of line.matchAll(/(?<![\w.,:+/-])(?:(₹|INR|Rs\.?)\s*)?(\d[\d,.]*)(?![\w:/%-])/gi)) {
        const before = line.slice(0, m.index).trim();
        if (!m[1] && !paid.test(before) && !(before === '' && paid.test(previous))) continue;
        if (
          (/(?:\d[,.]?\s+)$/.test(line.slice(0, m.index)) && !m[1]) ||
          /^\s+\d/.test(line.slice(m.index + m[0].length))
        )
          return null;
        if (
          !m[1] &&
          /^\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(line.slice(m.index))
        )
          return null;
        const n = paise(m[2]!);
        if (!n || m[2]!.split('.')[0]!.replaceAll(',', '').length > 7) return null;
        values.push(n);
      }
    }
    previous = line;
  }
  return values.length === 1 ? values[0]! : null;
}
export function parseOne(raw: string, today: string, scan = false) {
  const text = raw.normalize('NFKC').replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406));
  const denied =
    /on hold|awaiting|in progress|not sent|unsuccess|fail|pending|revers|declin|cancel|processing|unsuccess|unpaid|not (?:paid|successful|completed)|refund|असफल|लंबित|वापस|विफल|रद्द|प्रक्रियाधीन/i.test(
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
  const amountPaise = denied
    ? null
    : scan
      ? scanAmount(text)
      : values.length === 1
        ? (values[0] ?? null)
        : null;
  const kind = denied
    ? null
    : /received|credited|income|मिले|मिला|प्राप्त/i.test(
          scan ? lines.filter((l) => !/reward|cash\s*back/i.test(l)).join(' ') : text,
        )
      ? ('INCOME' as const)
      : /spent|paid|kharch|खर्च|debit|bill|total|₹|कुल/i.test(text) || amountPaise
        ? ('EXPENSE' as const)
        : null;
  const paymentMethod = /upi|gpay|google pay|bhim|phonepe|paytm/i.test(text)
    ? ('UPI' as const)
    : /\bcash\b|नकद/i.test(text)
      ? ('CASH' as const)
      : /\bcard\b/i.test(text)
        ? ('CARD' as const)
        : null;
  const categorySuggestion = rules.find(([r]) => r.test(text))?.[1] ?? null;
  const merchant =
    minimize(
      text.match(/(?:paid to|sent to|merchant| at |दुकान)\s*[:\-]?\s*([^\n₹]{2,100})/i)?.[1] ??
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
