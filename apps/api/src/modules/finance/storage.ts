import { createHash, createHmac, randomUUID } from 'node:crypto';
import { Router, raw } from 'express';
import type { Receipt } from '@prisma/client';
import { getEnv } from '../../config/env';
import { prisma as db } from '../../config/prisma';
import { uploadRateLimiter } from '../../middleware/rateLimiter';
import { check, id, found, ok, write } from './core';
const env = getEnv();
const sha = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
const mac = (key: string | Buffer, value: string) => createHmac('sha256', key).update(value).digest();
// SigV4 path-style requests, restricted to generated keys and this branch.
export function signedUrl(method: 'PUT' | 'GET' | 'DELETE', key: string) {
  const { NEON_STORAGE_ENDPOINT: endpoint, NEON_STORAGE_BUCKET: bucket, NEON_STORAGE_REGION: region } = env;
  const access = method === 'GET' ? env.NEON_STORAGE_READ_ID : env.NEON_STORAGE_ACCESS_KEY_ID;
  const secret = method === 'GET' ? env.NEON_STORAGE_READ_SECRET : env.NEON_STORAGE_SECRET_ACCESS_KEY;
  check(
    endpoint && (env.NODE_ENV === 'staging'
      ? endpoint === 'https://br-odd-salad-bitx6m07.storage.c-5.ap-southeast-1.aws.neon.tech'
      : env.NODE_ENV !== 'production' && endpoint === 'https://br-gentle-truth-bib76wi8.storage.c-5.ap-southeast-1.aws.neon.tech') &&
      bucket === 'unispent-receipts' &&
      access &&
      secret &&
      /^[0-9a-f-]{36}\/[0-9a-f-]{36}$/.test(key),
    'STORAGE_UNAVAILABLE',
    503,
  );
  const date = new Date().toISOString().replace(/[:-]|\.\d+/g, ''),
    stamp = date.slice(0, 8),
    scope = [stamp, region, 's3', 'aws4_request'].join('/');
  const path = '/' + bucket + '/' + key;
  const query =
    'X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=' +
    encodeURIComponent(access + '/' + scope) +
    '&X-Amz-Date=' +
    date +
    '&X-Amz-Expires=60&X-Amz-SignedHeaders=host';
  const canonical = [
    method,
    path,
    query,
    'host:' + new URL(endpoint).host + '\n',
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');
  const signing = mac(mac(mac(mac('AWS4' + secret, stamp), region), 's3'), 'aws4_request');
  const signature = mac(signing, ['AWS4-HMAC-SHA256', date, scope, sha(canonical)].join('\n')).toString(
    'hex',
  );
  return endpoint + path + '?' + query + '&X-Amz-Signature=' + signature;
}
export async function store(method: 'PUT' | 'DELETE', key: string, body?: Buffer) {
  const response = await fetch(signedUrl(method, key), {
    method,
    body: body ? new Uint8Array(body) : undefined,
    headers: body
      ? { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment' }
      : undefined,
    signal: AbortSignal.timeout(15000),
    redirect: 'error',
  }).catch(() => null);
  await response?.body?.cancel();
  check(response?.ok || (method === 'DELETE' && response?.status === 404), 'STORAGE_UNAVAILABLE', 503);
}
export function validateMedia(bytes: Buffer, mime: string) {
  const invalid = () => check(false, 'INVALID_RECEIPT', 422);
  if (bytes.length < 32 || bytes.length > env.RECEIPT_UPLOAD_MAX_BYTES) return invalid();
  const ascii = (i: number, n: number) => bytes.toString('latin1', i, i + n);
  let width = 0,
    height = 0;
  if (
    mime === 'image/png' &&
    bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    ascii(12, 4) === 'IHDR' &&
    ascii(bytes.length - 8, 4) === 'IEND'
  ) {
    width = bytes.readUInt32BE(16);
    height = bytes.readUInt32BE(20);
  } else if (
    mime === 'image/jpeg' &&
    bytes.readUInt16BE(0) === 0xffd8 &&
    bytes.readUInt16BE(bytes.length - 2) === 0xffd9
  ) {
    for (let p = 2; p + 9 < bytes.length && bytes[p] === 255;) {
      const len = bytes.readUInt16BE(p + 2);
      if (len < 2 || p + 2 + len > bytes.length) return invalid();
      if ([192, 193, 194].includes(bytes[p + 1]!)) {
        height = bytes.readUInt16BE(p + 5);
        width = bytes.readUInt16BE(p + 7);
        break;
      }
      p += 2 + len;
    }
  } else if (
    mime === 'image/webp' &&
    ascii(0, 4) === 'RIFF' &&
    ascii(8, 4) === 'WEBP' &&
    bytes.readUInt32LE(4) + 8 === bytes.length
  ) {
    if (ascii(12, 4) === 'VP8X' && !(bytes[20]! & 2)) {
      width = bytes.readUIntLE(24, 3) + 1;
      height = bytes.readUIntLE(27, 3) + 1;
    }
    if (ascii(12, 4) === 'VP8 ') {
      width = bytes.readUInt16LE(26) & 16383;
      height = bytes.readUInt16LE(28) & 16383;
    }
    if (ascii(12, 4) === 'VP8L') {
      const d = bytes.readUInt32LE(21);
      width = (d & 16383) + 1;
      height = ((d >> 14) & 16383) + 1;
    }
  } else if (mime === 'application/pdf' && ascii(0, 5) === '%PDF-') {
    const text = bytes.toString('latin1');
    const pages = text.match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    check(
      pages > 0 &&
        pages <= 10 &&
        /startxref\s+\d+\s+%%EOF\s*$/.test(text) &&
        !/(?:\/(?:Encrypt|JavaScript|JS|OpenAction|AA|Launch|EmbeddedFile|RichMedia|XFA|ObjStm|AcroForm)\b|#[a-f\d]{2}|<script|<svg)/i.test(
          text,
        ),
      'UNSUPPORTED_PDF',
      422,
    );
    return;
  }
  if (!width || !height || width * height > 24000000 || Math.max(width, height) > 12000) return invalid();
}
function present(r: Receipt) {
  return {
    id: r.id,
    mimeType: r.mediaType,
    sizeBytes: r.size,
    status: r.status,
    transactionId: r.transactionId ?? undefined,
  };
}
async function owned(ownerId: string, ref: string) {
  return found(
    await db.receipt.findFirst({
      where: {
        ownerId,
        id: ref,
        status: 'CONFIRMED',
        OR: [{ deleteAfter: null }, { deleteAfter: { gt: new Date() } }],
      },
    }),
  );
}
const r = Router();
r.post(
  '/receipts',
  uploadRateLimiter,
  raw({ type: 'multipart/form-data', limit: env.RECEIPT_UPLOAD_MAX_BYTES + 4096, inflate: false }),
  async (req, res) => {
    const ownerId = req.user!.id;
    check(Buffer.isBuffer(req.body), 'MULTIPART_REQUIRED', 415);
    const form = await new Response(new Uint8Array(req.body), {
      headers: { 'Content-Type': req.get('Content-Type')! },
    })
      .formData()
      .catch(() => null);
    const file = form?.get('file');
    check(
      form &&
        form.get('storeOriginal') === 'true' &&
        file instanceof File &&
        Array.from(form.keys()).length === 2,
      'INVALID_UPLOAD',
      400,
    );
    const data = Buffer.from(await file.arrayBuffer());
    validateMedia(data, file.type);
    const contentHash = sha(data);
    const ref = await write(req, { contentHash, type: file.type }, async (tx) => {
      check(
        (await tx.preference.findUnique({ where: { userId: ownerId } }))?.retainReceipts,
        'CONSENT_REQUIRED',
        403,
      );
      check(
        !(await tx.receipt.count({
          where: { ownerId, contentHash, status: { in: ['CONFIRMED', 'PENDING'] } },
        })),
        'DUPLICATE_RECEIPT',
      );
      const key = randomUUID() + '/' + randomUUID();
      signedUrl('PUT', key);
      return (
        await tx.receipt.create({
          data: {
            ownerId,
            mediaType: file.type,
            size: file.size,
            contentHash,
            storageKey: key,
            deleteAfter: new Date(Date.now() + 86400000),
          },
        })
      ).id;
    });
    const row = found(await db.receipt.findFirst({ where: { id: ref, ownerId } }));
    if (row.status === 'PENDING') {
      await store('PUT', found(row.storageKey), data);
      await db.receipt.updateMany({
        where: { id: ref, ownerId, status: 'PENDING' },
        data: { status: 'CONFIRMED' },
      });
    }
    ok(res, present(await owned(ownerId, ref)), 201);
  },
);
r.get('/receipts/:id', async (req, res) => {
  ok(res, present(await owned(req.user!.id, id.parse(req.params.id))));
});
r.get('/receipts/:id/download', async (req, res) => {
  const row = await owned(req.user!.id, id.parse(req.params.id));
  ok(res, { url: signedUrl('GET', found(row.storageKey)), expiresAt: new Date(Date.now() + 59000) });
});
r.delete('/receipts/:id', async (req, res) => {
  const ownerId = req.user!.id;
  const ref = await write(req, {}, async (tx) => {
    const row = found(
      await tx.receipt.findFirst({ where: { ownerId, id: id.parse(req.params.id), status: 'CONFIRMED' } }),
    );
    await tx.receipt.update({
      where: { id: row.id },
      data: { status: 'EXPIRED', deleteAfter: new Date(), transactionId: null },
    });
    return row.id;
  });
  const row = await db.receipt.findUniqueOrThrow({ where: { ownerId, id: ref } });
  if (row.storageKey) {
    await store('DELETE', row.storageKey);
    await db.receipt.update({ where: { id: ref, ownerId }, data: { storageKey: null, contentHash: null } });
  }
  ok(res, { id: ref, status: 'DELETED' });
});
export default r;
