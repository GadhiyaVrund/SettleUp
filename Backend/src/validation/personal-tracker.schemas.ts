import { z } from "zod";

const id = z.string().cuid();
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);
const amountMinor = z.string().regex(/^[1-9]\d{0,15}$/).refine((v) => BigInt(v) <= 9_000_000_000_000_000n, "Amount exceeds the supported limit");
const date = z.string().datetime({ offset: true }).transform((v) => new Date(v));
const optionalText = (max: number) => z.string().trim().max(max).optional().nullable();
const transactionKind = z.enum(["EXPENSE", "INCOME"]);

export const transactionInput = z.object({
  kind: transactionKind,
  amountMinor,
  currency,
  title: z.string().trim().min(1).max(120),
  categoryId: id.optional().nullable(),
  merchant: optionalText(120),
  paymentMethod: optionalText(60),
  notes: optionalText(2000),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
  occurredAt: date,
}).strict();

export const transactionPatch = transactionInput.partial().strict().refine((v) => Object.keys(v).length > 0, "At least one field is required");
export const transactionParams = z.object({ transactionId: id });
export const categoryParams = z.object({ categoryId: id });
export const budgetParams = z.object({ budgetId: id });
export const recurringParams = z.object({ ruleId: id });
export const goalParams = z.object({ goalId: id });

export const categoryInput = z.object({
  name: z.string().trim().min(1).max(50),
  kind: transactionKind,
  icon: z.string().trim().min(1).max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
}).strict();
export const categoryPatch = categoryInput.partial().strict().refine((v) => Object.keys(v).length > 0, "At least one field is required");

const budgetShape = z.object({
  categoryId: id.optional().nullable(), currency,
  amountMinor,
  period: z.enum(["MONTHLY", "WEEKLY", "YEARLY"]).optional(),
  startDate: date, endDate: date.optional().nullable(),
}).strict();
export const budgetInput = budgetShape.refine((v) => !v.endDate || v.endDate > v.startDate, { message: "End date must be after start date", path: ["endDate"] });
export const budgetPatch = budgetShape.partial().strict()
  .refine((v) => Object.keys(v).length > 0, "At least one field is required")
  .refine((v) => !v.endDate || !v.startDate || v.endDate > v.startDate, { message: "End date must be after start date", path: ["endDate"] });

const recurringShape = z.object({
  categoryId: id.optional().nullable(), title: z.string().trim().min(1).max(120),
  amountMinor, currency, kind: transactionKind,
  frequency: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]),
  startDate: date, endDate: date.optional().nullable(),
  status: z.enum(["ACTIVE", "PAUSED"]).optional(),
  merchant: optionalText(120), paymentMethod: optionalText(60), notes: optionalText(2000),
}).strict();
export const recurringInput = recurringShape.refine((v) => !v.endDate || v.endDate >= v.startDate, { message: "End date cannot be before start date", path: ["endDate"] });
export const recurringPatch = recurringShape.partial().strict()
  .refine((v) => Object.keys(v).length > 0, "At least one field is required")
  .refine((v) => !v.endDate || !v.startDate || v.endDate >= v.startDate, { message: "End date cannot be before start date", path: ["endDate"] });

export const goalInput = z.object({
  name: z.string().trim().min(1).max(100), targetAmountMinor: amountMinor,
  currency, targetDate: date.optional().nullable(),
}).strict();
export const goalPatch = goalInput.partial().strict().refine((v) => Object.keys(v).length > 0, "At least one field is required");
export const contributionInput = z.object({ amountMinor, contributionDate: date, note: optionalText(500) }).strict();
export const settingsPatch = z.object({ preferredCurrency: currency, defaultTransactionKind: transactionKind }).partial().strict().refine((v) => Object.keys(v).length > 0, "At least one setting is required");

export const listTransactionsQuery = z.object({
  search: z.string().trim().max(100).optional(),
  kind: transactionKind.optional(), categoryId: id.optional(), currency: currency.optional(),
  from: date.optional(), to: date.optional(), sort: z.enum(["newest", "oldest"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(30),
}).strict().refine((v) => !v.from || !v.to || v.from < v.to, { message: "End date must be after start date", path: ["to"] });

export const rangeQuery = z.object({ from: date, to: date, currency: currency.optional(), categoryId: id.optional(), kind: transactionKind.optional() })
  .strict().refine((v) => v.from < v.to, { message: "End date must be after start date", path: ["to"] });
export const monthQuery = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(), currency: currency.optional() }).strict();
