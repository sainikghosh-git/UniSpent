import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Circle, Member } from '@prisma/client';
import { prisma as db } from '../../config/prisma';
import { type DB, found, check, hash, id, label, expected, ok, list, write, notice, sum } from './core';
export async function group(tx: DB, uid: string, groupId: string, lock = true, admin = false) {
  if (lock) await tx.$queryRaw`SELECT id FROM unispent."Circle" WHERE id=${groupId} FOR UPDATE`;
  const g = found(
    await tx.circle.findFirst({
      where: { id: groupId, members: { some: { active: true, userId: uid } } },
      include: { members: { where: { active: true } } },
    }),
  );
  if (lock) check(g.status === 'ACTIVE');
  if (admin) check(g.creator === uid, 'FORBIDDEN', 403);
  return g;
}
export async function inform(tx: DB, ownerId: string, key: string, payload: Record<string, string>) {
  if ((await tx.preference.findUnique({ where: { userId: ownerId } }))?.notifyGroups)
    await notice(tx, ownerId, 'GROUP_UPDATE', key, payload);
}
const targetOf = (email: string) => hash(email.toLowerCase().trim());
async function invite(tx: DB, sender: string, email: string, groupId?: string) {
  const target = targetOf(email);
  const from = await tx.profile.findUniqueOrThrow({ where: { id: sender } });
  check(target !== targetOf(from.email), 'SELF_INVITATION', 422);
  const existing = await tx.invitation.findFirst({
    where: { sender, target, groupId: groupId ?? null, state: 'PENDING', expires: { gt: new Date() } },
  });
  if (existing) return existing.id;
  const token = randomUUID();
  const row = await tx.invitation.create({
    data: {
      id: token,
      sender,
      target,
      groupId,
      digest: hash(token),
      expires: new Date(Date.now() + 7 * 86400000),
    },
  });
  const user = await tx.profile.findFirst({
    where: { email: { equals: email, mode: 'insensitive' }, status: 'ACTIVE', emailVerified: true },
  });
  if (user)
    await inform(tx, user.id, 'invite:' + token, { invitationId: token, kind: groupId ? 'GROUP' : 'FRIEND' });
  return row.id;
}
function member(g: Circle, m: Member, uid: string) {
  return {
    id: m.id,
    displayName: m.guestId && uid !== g.creator ? 'Guest' : m.label,
    role: m.userId === g.creator ? 'OWNER' : 'MEMBER',
    status: m.guestId ? 'GUEST' : m.active ? 'ACTIVE' : 'REMOVED',
    isSelf: uid === m.userId,
  };
}
function circle(g: Circle) {
  return { id: g.id, label: g.label, status: g.status, version: g.version };
}
const r = Router();
r.get('/friends', async (req, res) => {
  const ownerId = req.user!.id,
    p = await db.profile.findUniqueOrThrow({ where: { id: ownerId } }),
    target = targetOf(p.email);
  const friends = await db.connection.findMany({
    where: { ownerId, archived: false },
    orderBy: { id: 'asc' },
  });
  const requests = await db.invitation.findMany({
    where: { OR: [{ sender: ownerId }, { target }], state: 'PENDING', expires: { gt: new Date() } },
    orderBy: { id: 'asc' },
  });
  const members = await db.member.findMany({
    where: { group: { members: { some: { userId: ownerId, active: true } } } },
  });
  const me = new Set(members.filter((m) => m.userId === ownerId).map((m) => m.id));
  const shares = await db.share.findMany({
    where: {
      bill: { status: 'ACTIVE' },
      OR: [{ memberId: { in: [...me] } }, { bill: { payerMemberId: { in: [...me] } } }],
    },
    include: { bill: { select: { payerMemberId: true } } },
  });
  function net(peerId: string | null, guestId: string) {
    const peer = new Set(
      members.filter((m) => (peerId ? m.userId === peerId : m.guestId === guestId)).map((m) => m.id),
    );
    return {
      owedPaise: sum(
        shares
          .filter((x) => peer.has(x.memberId) && me.has(x.bill.payerMemberId))
          .map((x) => x.amountPaise - x.paid),
      ),
      owePaise: sum(
        shares
          .filter((x) => me.has(x.memberId) && peer.has(x.bill.payerMemberId) && x.status === 'ACCEPTED')
          .map((x) => x.amountPaise - x.paid),
      ),
    };
  }
  const names = new Map(
    (
      await db.profile.findMany({
        where: { id: { in: requests.filter((x) => x.target === target).map((x) => x.sender) } },
        select: { id: true, displayName: true },
      })
    ).map((x) => [x.id, x.displayName]),
  );
  list(req, res, [
    ...friends.map((x) => ({
      ...net(x.peerId, x.id),
      id: x.id,
      displayName: x.label,
      status: x.peerId ? 'CONNECTED' : 'GUEST',
    })),
    ...requests.map((x) => ({
      id: x.id,
      displayName: names.get(x.sender) ?? 'Invitation',
      status: x.sender === ownerId ? 'OUTGOING' : 'INCOMING',
      groupId: x.groupId,
      expiresAt: x.expires,
    })),
  ]);
});
r.post('/friends/guests', async (req, res) => {
  const v = z.strictObject({ displayName: label }).parse(req.body);
  const ref = await write(
    req,
    v,
    async (tx, a) => (await tx.connection.create({ data: { ownerId: a.uid, label: v.displayName } })).id,
  );
  ok(res, { ...v, id: ref, status: 'GUEST' }, 201);
});
r.delete('/friends/:id', async (req, res) => {
  const ref = await write(req, z.strictObject({}).parse(req.body ?? {}), async (tx, a) => {
    const f = found(
      await tx.connection.findFirst({
        where: { id: id.parse(req.params.id), ownerId: a.uid, archived: false },
      }),
    );
    await tx.connection.update({ where: { id: f.id }, data: { archived: true } });
    if (f.peerId)
      await tx.connection.updateMany({
        where: { ownerId: f.peerId, peerId: a.uid },
        data: { archived: true },
      });
    return f.id;
  });
  ok(res, { id: ref, status: 'REMOVED' });
});
for (const path of ['/friends/invite', '/groups/:id/invite'])
  r.post(path, async (req, res) => {
    const v = z.strictObject({ email: z.email().max(254), groupId: id.optional() }).parse(req.body);
    const gid = req.params.id ? id.parse(req.params.id) : v.groupId;
    check(!v.groupId || v.groupId === gid);
    const ref = await write(req, v, async (tx, a) => {
      if (gid) await group(tx, a.uid, gid, true, true);
      return invite(tx, a.uid, v.email, gid);
    });
    ok(res, { id: ref, status: 'PENDING' }, 201);
  });
for (const accept of [true, false])
  r.post('/invitations/' + (accept ? 'accept' : 'decline'), async (req, res) => {
    const v = z.strictObject({ token: id }).parse(req.body),
      state = accept ? 'ACCEPTED' : 'DECLINED';
    const ref = await write(req, v, async (tx, a) => {
      const me = await tx.profile.findUniqueOrThrow({ where: { id: a.uid } });
      const inv = found(
        await tx.invitation.findFirst({
          where: {
            digest: hash(v.token),
            target: targetOf(me.email),
            state: 'PENDING',
            expires: { gt: new Date() },
          },
        }),
      );
      const from = found(await tx.profile.findFirst({ where: { id: inv.sender, status: 'ACTIVE' } }));
      await tx.invitation.update({ where: { id: inv.id, state: 'PENDING' }, data: { state } });
      if (accept && inv.groupId) {
        await group(tx, from.id, inv.groupId, true, true);
        const data = { groupId: inv.groupId, userId: me.id, label: me.displayName ?? 'Member' };
        await tx.member.upsert({
          where: { groupId_userId: { groupId: inv.groupId, userId: me.id } },
          create: data,
          update: { active: true, label: data.label },
        });
      } else if (accept) {
        for (const [owner, peer] of [
          [me, from],
          [from, me],
        ] as const) {
          const pair = { ownerId: owner.id, peerId: peer.id };
          await tx.connection.upsert({
            where: { ownerId_peerId: pair },
            create: { ...pair, label: peer.displayName ?? 'Friend' },
            update: { archived: false },
          });
        }
      }
      await inform(tx, from.id, 'response:' + inv.id, { invitationId: inv.id, state });
      return inv.id;
    });
    ok(res, { id: ref, status: state });
  });
r.get('/groups', async (req, res) => {
  list(
    req,
    res,
    (
      await db.circle.findMany({
        where: { members: { some: { userId: req.user!.id, active: true } } },
        orderBy: { id: 'asc' },
      })
    ).map(circle),
  );
});
r.get('/groups/:id', async (req, res) => {
  ok(res, circle(await group(db, req.user!.id, id.parse(req.params.id), false)));
});
for (const action of ['create', 'edit', 'archive']) {
  const create = action === 'create';
  r[action === 'edit' ? 'patch' : 'post'](
    '/groups' + (create ? '' : '/:id') + (action === 'archive' ? '/archive' : ''),
    async (req, res) => {
      const ref = await write(req, req.body, async (tx, a) => {
        if (create) {
          const v = z.strictObject({ label }).parse(req.body);
          const user = await tx.profile.findUniqueOrThrow({ where: { id: a.uid } });
          return (
            await tx.circle.create({
              data: {
                creator: a.uid,
                label: v.label,
                members: { create: { userId: a.uid, label: user.displayName ?? 'Owner' } },
              },
            })
          ).id;
        }
        const g = await group(tx, a.uid, id.parse(req.params.id), true, true);
        const v = expected
          .extend({ label: action === 'edit' ? label : z.never().optional() })
          .parse(req.body);
        check(v.expectedVersion === g.version);
        if (action === 'archive') await resolved(tx, g.id);
        await tx.circle.update({
          where: { id: g.id },
          data: {
            version: { increment: 1 },
            label: v.label,
            status: action === 'archive' ? 'ARCHIVED' : 'ACTIVE',
          },
        });
        return g.id;
      });
      ok(res, circle(await group(db, req.user!.id, ref, false)), create ? 201 : 200);
    },
  );
}
async function resolved(tx: DB, groupId: string, memberId?: string) {
  const open = await tx.share.findMany({
    where: {
      bill: { groupId, status: 'ACTIVE' },
      OR: memberId ? [{ memberId }, { bill: { payerMemberId: memberId } }] : undefined,
    },
  });
  check(
    open.every((x) => x.status === 'PAYER' || x.paid === x.amountPaise),
    'UNRESOLVED_SHARES',
  );
  check(
    !(await tx.settlement.count({ where: { groupId, status: { in: ['PENDING', 'REVERSING'] } } })),
    'PENDING_SETTLEMENT',
  );
}
r.get('/groups/:id/members', async (req, res) => {
  const uid = req.user!.id,
    g = await group(db, uid, id.parse(req.params.id), false);
  list(
    req,
    res,
    g.members.map((x) => member(g, x, uid)),
  );
});
r.post('/groups/:id/members', async (req, res) => {
  const v = z
    .strictObject({ guestContactId: id.optional(), friendId: id.optional() })
    .refine((v) => !!v.guestContactId !== !!v.friendId)
    .parse(req.body);
  const gid = id.parse(req.params.id),
    uid = req.user!.id;
  const ref = await write(req, v, async (tx) => {
    await group(tx, uid, gid, true, true);
    const f = found(
      await tx.connection.findFirst({
        where: { id: v.guestContactId ?? v.friendId, ownerId: uid, archived: false },
      }),
    );
    if (v.friendId) {
      check(f.peerId);
      const p = found(await tx.profile.findFirst({ where: { id: f.peerId, status: 'ACTIVE' } }));
      return invite(tx, uid, p.email, gid);
    }
    check(!f.peerId);
    return (await tx.member.create({ data: { groupId: gid, guestId: f.id, label: f.label } })).id;
  });
  if (v.friendId) ok(res, { id: ref, displayName: 'Invitation', role: 'MEMBER', status: 'PENDING' }, 202);
  else {
    const g = await group(db, uid, gid, false);
    ok(res, member(g, found(g.members.find((m) => m.id === ref)), uid), 201);
  }
});
r.delete('/groups/:id/members/:memberId', async (req, res) => {
  const ref = await write(req, z.strictObject({}).parse(req.body ?? {}), async (tx, a) => {
    const g = await group(tx, a.uid, id.parse(req.params.id));
    const m = found(g.members.find((x) => x.id === id.parse(req.params.memberId)));
    check(g.creator !== m.userId && (g.creator === a.uid || m.userId === a.uid), 'FORBIDDEN', 403);
    await resolved(tx, g.id, m.id);
    await tx.member.update({ where: { id: m.id }, data: { active: false } });
    return m.id;
  });
  ok(res, { id: ref, status: 'REMOVED' });
});
export default r;
