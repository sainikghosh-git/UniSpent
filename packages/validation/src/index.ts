import { z } from 'zod';
import {
  paiseSchema,
  dateSchema,
  uuidSchema,
  paginationSchema,
  versionSchema,
  walletKindSchema,
  walletStatusSchema,
  categoryKindSchema,
  transactionTypeSchema,
  paymentMethodSchema,
  transactionSourceSchema,
  allowanceCadenceSchema,
  cycleStatusSchema,
  savingsGoalStatusSchema,
  savingsActionSchema,
  recurringTypeSchema,
  recurringCadenceSchema,
  recurringStatusSchema,
  recurringOccurrenceStatusSchema,
  groupStatusSchema,
  sharedExpenseStatusSchema,
  splitConfirmationStatusSchema,
  settlementStatusSchema,
  receiptStatusSchema,
  inputSourceSchema,
  themeSchema,
  lifestyleSchema,
  idempotencyKeySchema,
} from '@unispent/shared/schemas';

// Wallet
export const walletInputSchema = z.object({
  name: z.string().min(1).max(100),
  kind: walletKindSchema,
  accountId: z.string().min(1).max(100),
  includeInBudget: z.boolean().default(true),
});

export const walletPatchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  kind: walletKindSchema.optional(),
  status: walletStatusSchema.optional(),
  includeInBudget: z.boolean().optional(),
});

// Category
export const categoryInputSchema = z.object({
  kind: categoryKindSchema,
  label: z.string().min(1).max(100),
  iconKey: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export const categoryPatchSchema = z.object({
  label: z.string().min(1).max(100).optional(),
  iconKey: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  archivedAt: dateSchema.nullable().optional(),
});

// Transaction
export const transactionInputSchema = z.object({
  type: transactionTypeSchema,
  walletId: uuidSchema,
  destinationWalletId: uuidSchema.optional(),
  categoryId: uuidSchema.optional(),
  amountPaise: paiseSchema,
  effectiveDate: dateSchema,
  description: z.string().max(500).optional(),
  method: paymentMethodSchema,
  source: transactionSourceSchema.default('MANUAL'),
  refundOf: uuidSchema.optional(),
}).refine(
  (data) => data.type !== 'TRANSFER' || data.destinationWalletId !== undefined,
  { message: 'Transfer requires destinationWalletId', path: ['destinationWalletId'] }
).refine(
  (data) => data.type !== 'REFUND' || data.refundOf !== undefined,
  { message: 'Refund requires refundOf', path: ['refundOf'] }
);

export const transactionPatchSchema = z.object({
  walletId: uuidSchema.optional(),
  destinationWalletId: uuidSchema.optional().nullable(),
  categoryId: uuidSchema.optional().nullable(),
  amountPaise: paiseSchema.optional(),
  effectiveDate: dateSchema.optional(),
  description: z.string().max(500).optional().nullable(),
  method: paymentMethodSchema.optional(),
  source: transactionSourceSchema.optional(),
}).refine(
  (data) => data.amountPaise === undefined || BigInt(data.amountPaise) > 0n,
  { message: 'Amount must be positive', path: ['amountPaise'] }
);

export const reversalSchema = z.object({
  reason: z.string().min(1).max(500),
});

// Wallet Transfer
export const transferInputSchema = z.object({
  sourceWalletId: uuidSchema,
  destinationWalletId: uuidSchema,
  amountPaise: paiseSchema,
  effectiveDate: dateSchema,
  description: z.string().max(500).optional(),
}).refine(
  (data) => data.sourceWalletId !== data.destinationWalletId,
  { message: 'Source and destination wallets must be different', path: ['destinationWalletId'] }
);

// Allowance Cycle
export const cycleInputSchema = z.object({
  startDate: dateSchema,
  endExclusive: dateSchema,
  nextAllowanceDate: dateSchema.optional(),
  expectedPaise: paiseSchema.optional(),
  cadence: allowanceCadenceSchema,
  carryover: z.boolean().default(false),
}).refine(
  (data) => new Date(data.startDate) < new Date(data.endExclusive),
  { message: 'endExclusive must be after startDate', path: ['endExclusive'] }
);

export const cyclePatchSchema = z.object({
  endExclusive: dateSchema.optional(),
  nextAllowanceDate: dateSchema.optional().nullable(),
  expectedPaise: paiseSchema.optional().nullable(),
  cadence: allowanceCadenceSchema.optional(),
  carryover: z.boolean().optional(),
  status: cycleStatusSchema.optional(),
}).refine(
  (data) => !data.endExclusive || true,
  { message: 'endExclusive must be after startDate', path: ['endExclusive'] }
);

// Budget
export const budgetInputSchema = z.object({
  cycleId: uuidSchema,
  categoryId: uuidSchema.optional(),
  limitPaise: paiseSchema,
  alertThreshold: z.coerce.number().int().min(0).max(100).default(80),
});

export const budgetPatchSchema = z.object({
  limitPaise: paiseSchema.optional(),
  alertThreshold: z.coerce.number().int().min(0).max(100).optional(),
});

// Savings Goal
export const savingsGoalInputSchema = z.object({
  label: z.string().min(1).max(100),
  targetPaise: paiseSchema,
  targetDate: dateSchema.optional(),
});

export const savingsGoalPatchSchema = z.object({
  label: z.string().min(1).max(100).optional(),
  targetPaise: paiseSchema.optional(),
  targetDate: dateSchema.optional().nullable(),
  status: savingsGoalStatusSchema.optional(),
});

// Savings Contribution
export const savingsContributionInputSchema = z.object({
  goalId: uuidSchema,
  walletId: uuidSchema,
  amountPaise: paiseSchema,
  action: savingsActionSchema,
});

// Recurring Rule
export const recurringRuleInputSchema = z.object({
  type: recurringTypeSchema,
  walletId: uuidSchema,
  categoryId: uuidSchema.optional(),
  amountPaise: paiseSchema,
  cadence: recurringCadenceSchema,
  anchorDate: dateSchema,
  timezone: z.string().default('Asia/Kolkata'),
  autoPost: z.boolean().default(false),
});

export const recurringRulePatchSchema = z.object({
  walletId: uuidSchema.optional(),
  categoryId: uuidSchema.optional().nullable(),
  amountPaise: paiseSchema.optional(),
  cadence: recurringCadenceSchema.optional(),
  anchorDate: dateSchema.optional(),
  timezone: z.string().optional(),
  autoPost: z.boolean().optional(),
  status: recurringStatusSchema.optional(),
});

// Recurring Occurrence
export const recurringOccurrencePatchSchema = z.object({
  status: recurringOccurrenceStatusSchema.optional(),
});

// Friendship
export const friendshipActionSchema = z.object({
  addresseeEmail: z.string().email().optional(),
  addresseePhone: z.string().optional(),
  guestName: z.string().min(1).max(100).optional(),
}).refine(
  (data) => data.addresseeEmail || data.guestName,
  { message: 'Either addresseeEmail or guestName is required' }
);

// Group
export const groupInputSchema = z.object({
  label: z.string().min(1).max(100),
});

export const groupPatchSchema = z.object({
  label: z.string().min(1).max(100).optional(),
  status: groupStatusSchema.optional(),
});

// Shared Expense
export const sharedExpenseInputSchema = z.object({
  groupId: uuidSchema,
  payerMemberId: uuidSchema,
  amountPaise: paiseSchema,
  date: dateSchema,
  categoryHint: z.string().max(100).optional(),
  description: z.string().max(500).optional(),
});

export const sharedExpensePatchSchema = z.object({
  amountPaise: paiseSchema.optional(),
  date: dateSchema.optional(),
  categoryHint: z.string().max(100).optional().nullable(),
  description: z.string().max(500).optional().nullable(),
  status: sharedExpenseStatusSchema.optional(),
});

// Expense Split
export const expenseSplitInputSchema = z.object({
  memberId: uuidSchema,
  sharePaise: paiseSchema,
});

export const expenseSplitPatchSchema = z.object({
  sharePaise: paiseSchema.optional(),
  confirmationStatus: splitConfirmationStatusSchema.optional(),
});

// Settlement
export const settlementInputSchema = z.object({
  groupId: uuidSchema,
  receiverMemberId: uuidSchema,
  amountPaise: paiseSchema,
  effectiveDate: dateSchema,
});

export const settlementPatchSchema = z.object({
  status: settlementStatusSchema.optional(),
});

// Receipt
export const receiptInputSchema = z.object({
  transactionId: uuidSchema.optional(),
  storageKey: z.string().min(1),
  mediaType: z.string().min(1),
  size: z.number().int().positive(),
  contentHash: z.string().optional(),
  maskedRefHash: z.string().optional(),
  status: receiptStatusSchema.default('PENDING'),
  deleteAfter: dateSchema.optional(),
});

// Input Draft
export const inputDraftInputSchema = z.object({
  source: inputSourceSchema,
  validatedCandidates: z.array(z.object({
    candidateId: uuidSchema,
    kind: transactionTypeSchema,
    amountPaise: paiseSchema,
    description: z.string().max(200),
    effectiveDate: dateSchema.nullable(),
    categorySuggestion: z.string().max(100).optional(),
    paymentMethod: paymentMethodSchema.nullable().optional(),
    needsReview: z.array(z.string()).optional(),
  })).min(1).max(10),
  expiresAt: dateSchema,
  confirmKey: z.string().min(16).max(128),
});

export const inputDraftConfirmSchema = z.object({
  confirmKey: z.string().min(16).max(128),
  candidates: z.array(z.object({
    candidateId: uuidSchema,
    type: transactionTypeSchema,
    amountPaise: paiseSchema,
    description: z.string().max(200),
    effectiveDate: dateSchema,
    walletId: uuidSchema,
    categoryId: uuidSchema.optional(),
    method: paymentMethodSchema,
  })).min(1).max(10),
});

// AI Parse Expense
export const aiParseExpenseInputSchema = z.object({
  text: z.string().min(1).max(2000),
  locale: z.enum(['en', 'hi', 'hi-en']).default('en'),
});

export const aiParseExpenseCandidateSchema = z.object({
  candidateId: uuidSchema,
  kind: transactionTypeSchema,
  amountPaise: paiseSchema,
  description: z.string().max(200),
  effectiveDate: dateSchema.nullable(),
  categorySuggestion: z.string().max(100).optional(),
  paymentMethod: paymentMethodSchema.nullable().optional(),
  needsReview: z.array(z.string()).optional(),
});

export const aiParseExpenseOutputSchema = z.object({
  draftId: uuidSchema,
  requiresConfirmation: z.boolean(),
  candidates: z.array(aiParseExpenseCandidateSchema).min(1).max(10),
});

// Receipt Parse
export const receiptParseInputSchema = z.object({
  extractedText: z.string().min(1).max(5000),
  mediaType: z.string().optional(),
  locale: z.enum(['en', 'hi', 'hi-en']).default('en'),
});

// Onboarding
export const onboardingInputSchema = z.object({
  displayName: z.string().min(1).max(100),
  lifestyle: lifestyleSchema,
  timezone: z.string().default('Asia/Kolkata'),
  allowanceCycle: cycleInputSchema.optional(),
  wallets: z.array(walletInputSchema).min(1).max(10).optional(),
  initialBudgets: z.array(budgetInputSchema).max(20).optional(),
  initialSavingsGoals: z.array(savingsGoalInputSchema).max(10).optional(),
  notificationPreferences: z.object({
    allowance: z.boolean().default(true),
    budget: z.boolean().default(true),
    bills: z.boolean().default(true),
    groups: z.boolean().default(true),
    weekly: z.boolean().default(true),
  }).optional(),
});

// Profile
export const profilePatchSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  timezone: z.string().optional(),
  lifestyle: lifestyleSchema.optional(),
  theme: themeSchema.optional(),
  privacyMode: z.boolean().optional(),
  notificationPreferences: z.object({
    allowance: z.boolean().optional(),
    budget: z.boolean().optional(),
    bills: z.boolean().optional(),
    groups: z.boolean().optional(),
    weekly: z.boolean().optional(),
  }).optional(),
});

// Deletion
export const deletionInputSchema = z.object({
  confirmDeletion: z.literal(true),
  reason: z.string().max(500).optional(),
});

// Export
export const exportInputSchema = z.object({
  format: z.enum(['PDF', 'CSV']),
  dateRange: z.object({
    startDate: dateSchema,
    endExclusive: dateSchema,
  }),
  includeReceipts: z.boolean().default(false),
});

// Analytics
export const analyticsQuerySchema = z.object({
  startDate: dateSchema.optional(),
  endExclusive: dateSchema.optional(),
  categoryId: uuidSchema.optional(),
  walletId: uuidSchema.optional(),
});

// Forecast
export const forecastQuerySchema = z.object({
  lookbackDays: z.coerce.number().int().positive().max(90).default(30),
  assumptions: z.boolean().default(false),
});

// Safe to Spend
export const safeToSpendQuerySchema = z.object({
  cycleId: uuidSchema.optional(),
});

// Common
export const idempotencyKeyHeaderSchema = idempotencyKeySchema;
export const versionHeaderSchema = versionSchema;
export const paginationQuerySchema = paginationSchema;