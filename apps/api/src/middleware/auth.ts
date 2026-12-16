import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import { AppError } from './errorHandler.js';
import { identify } from '../modules/identity/provider.js';

declare module 'express-serve-static-core' {
  interface Request {
    authenticatedAt?: Date;
    user?: { id: string; emailVerified: boolean };
  }
}

const expense = [
  'Food & canteen',
  'Transport',
  'Education',
  'Entertainment',
  'Shopping',
  'Hostel & rent',
  'Subscriptions',
  'Health',
  'Fitness',
  'Travel',
  'Recharge & bills',
  'Other',
];
const income = [
  'Pocket money',
  'Scholarship',
  'Internship stipend',
  'Freelance earnings',
  'Gifts',
  'Other income',
];

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const identity = await identify(req, res);
  const fields = { id: true, issuer: true, email: true, status: true, emailVerified: true } as const;
  const lookup = () => prisma.profile.findUnique({ where: { subject: identity.subject }, select: fields });
  let profile = await lookup();
  if (!profile) {
    try {
      // Nested writes make bootstrap and all per-user defaults a single commit.
      profile = await prisma.profile.create({
        select: fields,
        data: {
          ...identity,
          emailVerified: true,
          preferences: {
            create: {
              notifyAllowance: false,
              notifyBudget: false,
              notifyBills: false,
              notifyGroups: false,
              notifyWeekly: false,
            },
          },
          categories: {
            createMany: {
              data: [
                ...expense.map((label) => ({ label, kind: 'EXPENSE' as const })),
                ...income.map((label) => ({ label, kind: 'INCOME' as const })),
              ],
            },
          },
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      profile = await lookup();
    }
  }
  if (
    !profile ||
    profile.issuer !== identity.issuer ||
    profile.email.toLowerCase() !== identity.email ||
    profile.status !== 'ACTIVE' ||
    !profile.emailVerified
  ) {
    throw new AppError('FORBIDDEN', 'Account unavailable', 403);
  }
  req.user = { id: profile.id, emailVerified: true };
  next();
}

export function requireEmailVerified(req: Request, _res: Response, next: NextFunction) {
  if (!req.user?.emailVerified) throw new AppError('FORBIDDEN', 'Verified identity required', 403);
  next();
}
