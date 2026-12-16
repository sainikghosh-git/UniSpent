import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';

// Keep every fixture in one rollback-only transaction. Only our generated keys leave PostgreSQL.
it.skipIf(process.env.TEST_JOB_DRILL !== '1')('processes reminders twice and removes expired private objects', async () => {
  const url = new URL(process.env.DATABASE_URL!);
  expect(url.hostname).toBe('ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech');
  expect(url.username).toBe('unispent_api');
  expect(url.pathname).toBe('/neondb');
  expect(url.searchParams.get('sslmode')).toBe('verify-full');
  const { prisma } = await import('../src/config/prisma');
  const { store, signedUrl } = await import('../src/modules/finance/storage');
  const ownerId = randomUUID(), imageId = randomUUID(), receiptId = randomUUID();
  const keys = [ownerId + '/' + imageId, ownerId + '/' + receiptId];
  const rollback = new Error('intentional drill rollback');
  const read = async (key: string) => {
    const r = await fetch(signedUrl('GET', key), {redirect:'error',signal:AbortSignal.timeout(10000)});
    await r.body?.cancel();
    return r.status;
  };
  try {
    for (const key of keys) {
      await store('PUT', key, Buffer.alloc(128));
      expect(await read(key)).toBe(200);
    }
    await expect(prisma.$transaction(async tx => {
      vi.doMock('../src/config/prisma', () => ({ prisma: {
        $transaction: (run: (client: typeof tx) => unknown) => run(tx),
        receipt: tx.receipt, wishlistImage: tx.wishlistImage,
      }}));
      const { tick } = await import('../src/modules/finance/jobs');
      await tx.profile.create({data:{id:ownerId,subject:ownerId,issuer:'https://jobs.invalid',
        email:ownerId+'@example.invalid',preferences:{create:{notifyWeekly:true, notifyBills:true}}}});
      const walletId = randomUUID();
      const account = await tx.ledgerAccount.create({data:{ownerId, type:'ASSET',purpose:'WALLET',referenceId:walletId}});
      const wallet = await tx.wallet.create({data:{id:walletId,userId:ownerId,accountId:account.id,kind:'CASH',name:'Drill'}});
      const past = new Date(Date.now()-86400000);
      await tx.recurringRule.create({data:{ownerId,walletId:wallet.id,type:'EXPENSE',amountPaise:100n,
        cadence:'MONTHLY',anchorDate:past,nextDue:past}});
      await tx.wishlistImage.create({data:{id:imageId,ownerId,deleteAfter:past}});
      await tx.receipt.create({data:{id:receiptId,ownerId,storageKey:keys[1],size:128,mediaType:'image/png',deleteAfter:past}});
      await tick(ownerId);
      await tick(ownerId);
      const notices=await tx.notification.findMany({where:{ownerId}, select:{type:true}});
      expect(notices.map(n=>n.type).sort()).toEqual(['BILL_DUE','WEEKLY_RECAP']);
      expect(await tx.recurringOccurrence.count({where:{ownerId,status:'DUE'}})).toBe(1);
      expect(await tx.ledgerEntry.count({where:{ownerId}})).toBe(0);
      expect(await tx.wishlistImage.count({where:{id:imageId}})).toBe(0);
      expect(await tx.receipt.count({where:{id:receiptId,status:'EXPIRED',storageKey:null}})).toBe(1);
      for (const key of keys) expect(await read(key)).toBe(404);
      throw rollback;
    },{timeout:60000})).rejects.toBe(rollback);
    expect(await prisma.profile.count({where:{id:ownerId}})).toBe(0);
  } finally {
    vi.doUnmock('../src/config/prisma');
    await prisma.$disconnect();
    await Promise.all(keys.map(key=>store('DELETE',key)));
  }
},90000);
