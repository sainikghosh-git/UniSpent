import { Router } from 'express';
import { z } from 'zod';
import type { ExportJob } from '@prisma/client';
import { prisma as db } from '../../config/prisma';
import { type DB, check, date, day, id, found, json, ok, range, write, plus, days } from './core';
import { summarize } from './analytics';
import { present } from './routes';
import { goals, budgets, cycles } from './planning';
const input = z.strictObject({
  format: z.enum(['PDF', 'CSV', 'JSON']),
  scope: z.enum(['TRANSACTIONS', 'ANALYTICS', 'PERSONAL_DATA']),
  startDate: date.optional(),
  endExclusive: date.optional(),
  walletId: id.optional(),
  categoryId: id.optional(),
  confirmUnmasked: z.boolean().optional(),
});
export function csv(value: unknown) {
  const s = String(value ?? '');
  return (
    '"' + (/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  );
}
function rupees(n: bigint) {
  const a = n < 0n ? -n : n;
  return (n < 0n ? '-' : '') + String(a / 100n) + '.' + String(a % 100n).padStart(2, '0');
}
// Plain text pages, ASCII-only numeric report. No embedded files, links or receipt content.
export function pdf(lines: string[]) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
  ];
  const pages = [];
  for (let i = 0; i < lines.length; i += 46) {
    const num = objects.length + 1;
    pages.push(num + ' 0 R');
    const body =
      'BT /F1 10 Tf 36 798 Td 16 TL\n' +
      lines
        .slice(i, i + 46)
        .map((l) => '(' + l.replace(/[^\x20-\x7e]/g, '?').replace(/[()\\]/g, '\\$&') + ') Tj T*')
        .join('\n') +
      '\nET\n';
    objects.push(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' +
        (num + 1) +
        ' 0 R >>',
      '<< /Length ' + body.length + ' >>\nstream\n' + body + 'endstream',
    );
  }
  objects[1] = '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.join(' ') + '] >>';
  let content = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f '];
  objects.forEach((obj, i) => {
    offsets.push(String(content.length).padStart(10, '0') + ' 00000 n ');
    content += i + 1 + ' 0 obj\n' + obj + '\nendobj\n';
  });
  const start = content.length;
  return Buffer.from(
    content +
      'xref\n0 ' +
      offsets.length +
      '\n' +
      offsets.join('\n') +
      '\ntrailer\n<< /Size ' +
      offsets.length +
      ' /Root 1 0 R >>\nstartxref\n' +
      start +
      '\n%%EOF\n',
  );
}
function job(j: ExportJob) {
  return {
    id: j.id,
    status: j.expiresAt <= new Date() ? 'EXPIRED' : j.status === 'COMPLETED' ? 'READY' : j.status,
    expiresAt: j.expiresAt,
    format: j.format,
  };
}
async function personal(tx: DB, ownerId: string) {
  const own = { where: { ownerId } },
    user = { where: { userId: ownerId } };
  const profile = await tx.profile.findUniqueOrThrow({
    where: { id: ownerId },
    select: { id: true, displayName: true, email: true, createdAt: true, preferences: true },
  });
  const groups = await tx.member.findMany({
    ...user,
    select: {
      id: true,
      label: true,
      active: true,
      group: { select: { id: true, label: true, status: true } },
    },
  });
  return {
    profile,
    wallets: await tx.wallet.findMany(user),
    categories: await tx.category.findMany(user),
    transactions: (await tx.transaction.findMany(own)).map(present),
    revisions: await tx.transactionRevision.findMany(own),
    accounts: await tx.ledgerAccount.findMany(own),
    journals: await tx.ledgerEntry.findMany({ ...own, include: { postings: true } }),
    cycles: await cycles(tx, ownerId),
    budgets: await budgets(tx, ownerId),
    savings: await goals(tx, ownerId),
    favorites: await tx.favorite.findMany(own),
    rules: await tx.recurringRule.findMany({ ...own, include: { occurrences: true } }),
    receipts: await tx.receipt.findMany({
      ...own,
      select: { id: true, transactionId: true, mediaType: true, size: true, status: true },
    }),
    contacts: await tx.connection.findMany({ ...own, select: { id: true, label: true, archived: true } }),
    groups,
    shares: await tx.share.findMany({ where: { memberId: { in: groups.map((m) => m.id) } } }),
    settlements: await tx.settlement.findMany({
      where: { OR: [{ senderId: ownerId }, { recipientId: ownerId }] },
      select: { id: true, groupId: true, amountPaise: true, status: true, effectiveDate: true },
    }),
    notifications: await tx.notification.findMany(own),
    feedback: await tx.feedback.findMany(own),
    usage: await tx.aiUsage.findMany(own),
  };
}
const r = Router();
r.post('/reports/exports', async (req, res) => {
  const v = input.parse(req.body);
  range(v);
  check(
    v.scope !== 'PERSONAL_DATA' ||
      (v.format === 'JSON' && !v.walletId && !v.categoryId && !v.startDate && !v.endExclusive),
    'PERSONAL_JSON_REQUIRED',
    422,
  );
  const ref = await write(req, v, async (tx, a) => {
    const ownerId = a.uid;
    const pref = await tx.preference.findUniqueOrThrow({ where: { userId: ownerId } });
    check(v.confirmUnmasked || (!pref.privacyMode && v.scope !== 'PERSONAL_DATA'), 'CONFIRM_UNMASKED', 403);
    if (v.walletId) found(await tx.wallet.findFirst({ where: { id: v.walletId, userId: ownerId } }));
    if (v.categoryId) found(await tx.category.findFirst({ where: { id: v.categoryId, userId: ownerId } }));
    const end = v.endExclusive ?? plus(a.now, 1),
      start = v.startDate ?? plus(end, -30);
    check(days(start, end) > 0 && days(start, end) <= 3660, 'INVALID_RANGE', 400);
    return (
      await tx.exportJob.create({
        data: {
          ownerId,
          status: 'COMPLETED',
          dateRange: json({ ...v, startDate: start, endExclusive: end }),
          format: v.format,
          expiresAt: new Date(Date.now() + 86400000),
        },
      })
    ).id;
  });
  ok(res, job(await db.exportJob.findUniqueOrThrow({ where: { id: ref, ownerId: req.user!.id } })), 201);
});
r.get('/reports/exports/:id', async (req, res) => {
  ok(
    res,
    job(
      found(await db.exportJob.findFirst({ where: { id: id.parse(req.params.id), ownerId: req.user!.id } })),
    ),
  );
});
r.get('/reports/exports/:id/download', async (req, res) => {
  const ownerId = req.user!.id;
  const j = found(
    await db.exportJob.findFirst({ where: { id: id.parse(req.params.id), ownerId, status: 'COMPLETED' } }),
  );
  check(j.expiresAt > new Date(), 'EXPIRED', 410);
  const v = input.required({ startDate: true, endExclusive: true }).parse(j.dateRange);
  const payload = await db.$transaction(
    async (tx) => {
      const prefs = await tx.preference.findUniqueOrThrow({ where: { userId: ownerId } });
      check(!prefs.privacyMode || v.confirmUnmasked, 'CONFIRM_UNMASKED', 403);
      if (v.scope === 'PERSONAL_DATA') return json(await personal(tx, ownerId));
      const summary = await summarize(tx, ownerId, v.startDate, v.endExclusive, v);
      const rows = await tx.transaction.findMany({
        where: {
          ownerId,
          status: 'ACTIVE',
          walletId: v.walletId,
          categoryId: v.categoryId,
          effectiveDate: { gte: new Date(v.startDate), lt: new Date(v.endExclusive) },
        },
        orderBy: [{ effectiveDate: 'asc' }, { id: 'asc' }],
      });
      if (j.format === 'JSON')
        return json({ summary, transactions: v.scope === 'TRANSACTIONS' ? rows.map(present) : undefined });
      if (j.format === 'PDF')
        return pdf([
          'UniSpent  |  Financial report in INR',
          v.startDate + ' to ' + v.endExclusive + ' (exclusive)',
          'Income ' +
            rupees(summary.incomePaise) +
            '   Net expenses ' +
            rupees(summary.expensePaise) +
            '   Refunds ' +
            rupees(summary.refundPaise),
          '',
          ...(v.scope === 'ANALYTICS'
            ? [
                'Date        Income            Net expense',
                ...summary.daily.map(
                  (d) => d.date + '  ' + rupees(d.incomePaise).padEnd(18) + rupees(d.amountPaise),
                ),
              ]
            : [
                'Date        Event                 Amount (gross)',
                ...rows.map((t) => day(t.effectiveDate) + '  ' + t.type.padEnd(22) + rupees(t.amountPaise)),
              ]),
        ]);
      const table =
        v.scope === 'ANALYTICS'
          ? [
              ['Date', 'Income INR', 'Net expense INR'],
              ...summary.daily.map((d) => [d.date, rupees(d.incomePaise), rupees(d.amountPaise)]),
            ]
          : [
              [
                'Date',
                'Type',
                'Gross INR',
                'Wallet',
                'Destination',
                'Category',
                'Merchant',
                'Description',
                'Notes',
                'Method',
              ],
              ...rows.map((t) => [
                day(t.effectiveDate),
                t.type,
                rupees(t.amountPaise),
                t.walletId,
                t.destinationWalletId,
                t.categoryId,
                t.merchant,
                t.description,
                t.notes,
                t.method,
              ]),
            ];
      return table.map((row) => row.map(csv).join(',')).join('\r\n') + '\r\n';
    },
    { isolationLevel: 'RepeatableRead', timeout: 45000 },
  );
  res.attachment('unispent.' + j.format.toLowerCase());
  if (j.format === 'JSON') res.json(payload);
  else res.send(payload);
});
export default r;
