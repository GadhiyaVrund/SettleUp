import { z } from "zod";

const currency = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, "Currency must be a three-letter ISO code")
  .transform((value) => value.toUpperCase());

export const createGroupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  icon: z.string().trim().min(1).max(16).default("group"),
  currency: currency.default("INR"),
  memberEmails: z
    .array(z.string().trim().email().transform((value) => value.toLowerCase()))
    .max(50)
    .default([]),
});

export const updateGroupSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    icon: z.string().trim().min(1).max(16).optional(),
    description: z.string().trim().max(300).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "At least one setting is required");

export const invitationBodySchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
});

const userId = z.string().trim().min(1).max(191);
const positiveSafeInteger = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

const equalSplit = z.object({
  method: z.literal("EQUAL"),
  participants: z.array(z.object({ userId })).min(1).max(100),
});

const exactSplit = z.object({
  method: z.literal("EXACT"),
  participants: z
    .array(z.object({ userId, amountMinor: positiveSafeInteger }))
    .min(1)
    .max(100),
});

const percentageSplit = z.object({
  method: z.literal("PERCENTAGE"),
  participants: z
    .array(
      z.object({
        userId,
        percentageBasisPoints: z.number().int().min(1).max(10_000),
      }),
    )
    .min(1)
    .max(100),
});

const sharesSplit = z.object({
  method: z.literal("SHARES"),
  participants: z
    .array(z.object({ userId, shares: z.number().int().min(1).max(1_000_000) }))
    .min(1)
    .max(100),
});

export const expenseBodySchema = z.object({
  description: z.string().trim().min(1).max(160),
  category: z
    .enum(["general", "food", "transport", "housing", "utilities", "entertainment", "shopping", "health", "travel", "other"])
    .default("general"),
  notes: z.string().trim().max(1000).nullable().optional(),
  totalMinor: positiveSafeInteger,
  payerId: userId,
  requestId: z.string().uuid().optional(),
  expectedUpdatedAt: z.coerce.date().optional(),
  expenseDate: z.coerce.date().refine(
    (value) => value.getTime() <= Date.now() + 24 * 60 * 60 * 1000,
    "Expense date cannot be more than one day in the future",
  ),
  split: z.discriminatedUnion("method", [
    equalSplit,
    exactSplit,
    percentageSplit,
    sharesSplit,
  ]),
});

export const groupIdParamsSchema = z.object({ groupId: z.string().min(1) });
export const groupMemberParamsSchema = groupIdParamsSchema.extend({
  userId: z.string().min(1),
});
export const invitationParamsSchema = z.object({
  invitationId: z.string().min(1),
});
export const groupInvitationParamsSchema = groupIdParamsSchema.extend({
  invitationId: z.string().min(1),
});
export const expenseParamsSchema = groupIdParamsSchema.extend({
  expenseId: z.string().min(1),
});

export const settlementBodySchema = z.object({
  receiverId: userId,
  amountMinor: positiveSafeInteger,
});

export const settlementParamsSchema = groupIdParamsSchema.extend({
  settlementId: z.string().min(1),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type InvitationBodyInput = z.infer<typeof invitationBodySchema>;
export type ExpenseBodyInput = z.infer<typeof expenseBodySchema>;
export type SettlementBodyInput = z.infer<typeof settlementBodySchema>;
