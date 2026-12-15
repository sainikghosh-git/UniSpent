import { z } from 'zod';

export const uuidSchema = z.string().uuid({ message: 'Invalid UUID format' });

export const paiseSchema = z.string().regex(/^\d+$/, 'Amount must be a positive integer in paise').pipe(
  z.custom<string>((val) => typeof val === 'string' && BigInt(val) > 0n, 'Amount must be positive')
);

export const nonNegativePaiseSchema = z.string().regex(/^\d+$/, 'Amount must be a non-negative integer in paise');

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

export const dateTimeSchema = z.string().datetime({ offset: true });

export const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(100).default(25),
});

export const idempotencyKeySchema = z.object({
  'Idempotency-Key': z.string().min(8).max(128),
});

export const versionSchema = z.object({
  version: z.coerce.number().int().nonnegative(),
});

export const moneySchema = z.object({
  amountPaise: paiseSchema,
  currency: z.literal('INR').default('INR'),
});

export const walletKindSchema = z.enum(['CASH', 'BANK', 'STORED_VALUE']);
export const walletStatusSchema = z.enum(['ACTIVE', 'ARCHIVED']);
export const categoryKindSchema = z.enum(['EXPENSE', 'INCOME']);
export const transactionTypeSchema = z.enum(['EXPENSE', 'INCOME', 'REFUND', 'TRANSFER']);
export const paymentMethodSchema = z.enum(['UPI', 'CASH', 'CARD', 'BANK_TRANSFER', 'OTHER']);
export const transactionSourceSchema = z.enum(['MANUAL', 'AI', 'SCAN', 'RECURRING', 'SPLIT']);
export const allowanceCadenceSchema = z.enum(['WEEKLY', 'MONTHLY', 'CUSTOM', 'IRREGULAR']);
export const cycleStatusSchema = z.enum(['ACTIVE', 'CLOSED']);
export const savingsGoalStatusSchema = z.enum(['ACTIVE', 'COMPLETED', 'ARCHIVED']);
export const savingsActionSchema = z.enum(['RESERVE', 'RELEASE']);
export const recurringTypeSchema = z.enum(['EXPENSE', 'INCOME']);
export const recurringCadenceSchema = z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY', 'CUSTOM']);
export const recurringStatusSchema = z.enum(['ACTIVE', 'PAUSED', 'CANCELLED']);
export const recurringOccurrenceStatusSchema = z.enum(['PLANNED', 'DUE', 'POSTED', 'SKIPPED', 'CANCELLED']);
export const friendshipStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'BLOCKED']);
export const invitationStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED']);
export const groupStatusSchema = z.enum(['ACTIVE', 'ARCHIVED']);
export const groupRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER']);
export const memberStatusSchema = z.enum(['ACTIVE', 'LEFT', 'REMOVED']);
export const sharedExpenseStatusSchema = z.enum(['DRAFT', 'CONFIRMED', 'DISPUTED', 'SETTLED']);
export const splitConfirmationStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED']);
export const obligationStatusSchema = z.enum(['OUTSTANDING', 'PARTIAL', 'SETTLED', 'DISPUTED']);
export const settlementStatusSchema = z.enum(['CONFIRMED', 'REVERSED']);
export const receiptStatusSchema = z.enum(['PENDING', 'CONFIRMED', 'FAILED', 'EXPIRED']);
export const inputSourceSchema = z.enum(['MANUAL', 'AI', 'SCAN']);
export const inputDraftStateSchema = z.enum(['PENDING', 'CONFIRMED', 'EXPIRED']);

export const themeSchema = z.enum(['LIGHT', 'DARK', 'SYSTEM']);
export const lifestyleSchema = z.enum(['DAY_SCHOLAR', 'HOSTELLER', 'PG', 'OTHER']);
export const profileStatusSchema = z.enum(['ACTIVE', 'DELETION_PENDING', 'DISABLED']);

export const baseResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
  });

export const paginatedResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  baseResponseSchema(z.object({
    data: z.array(dataSchema),
    pagination: z.object({
      nextCursor: z.string().nullable(),
      hasMore: z.boolean(),
    }),
  }));

export const errorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    fields: z.record(z.string(), z.array(z.string())).optional(),
  }),
  requestId: z.string(),
});

export type PaginationParams = z.infer<typeof paginationSchema>;
export type IdempotencyKey = z.infer<typeof idempotencyKeySchema>;
export type VersionInput = z.infer<typeof versionSchema>;