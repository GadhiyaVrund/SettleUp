import { prisma } from "../lib/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import {
  calculateAllocations,
  FinancialInvariantError,
  type SplitInput,
} from "../domain/financial.js";
import ApiError from "../utils/apiError.js";
import type { ExpenseBodyInput } from "../validation/group.schemas.js";
import { requireGroupMembership } from "./group.service.js";

const expenseInclude = {
  payer: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  shares: {
    orderBy: { userId: "asc" as const },
    include: { user: { select: { id: true, name: true, email: true } } },
  },
  revisions: {
    orderBy: { version: "desc" as const },
    include: { changedBy: { select: { id: true, name: true } } },
  },
};

function splitInputs(input: ExpenseBodyInput): SplitInput[] {
  return input.split.participants.map((participant) => ({ ...participant }));
}

function allocationOrApiError(input: ExpenseBodyInput) {
  try {
    return calculateAllocations(
      input.totalMinor,
      input.split.method,
      splitInputs(input),
    );
  } catch (error) {
    if (error instanceof FinancialInvariantError) {
      throw new ApiError(400, error.message, error.code);
    }
    throw error;
  }
}

function assertAllMembers(
  memberIds: Set<string>,
  payerId: string,
  participantIds: string[],
) {
  if (!memberIds.has(payerId)) {
    throw new ApiError(
      400,
      "The payer must be a member of this group",
      "PAYER_NOT_GROUP_MEMBER",
    );
  }
  const invalidParticipants = participantIds.filter(
    (participantId) => !memberIds.has(participantId),
  );
  if (invalidParticipants.length > 0) {
    throw new ApiError(
      400,
      "Every split participant must be a member of this group",
      "PARTICIPANT_NOT_GROUP_MEMBER",
      { userIds: invalidParticipants },
    );
  }
}

async function requireLockedExpenseMembership(
  transaction: Prisma.TransactionClient,
  userId: string,
  groupId: string,
  input?: ExpenseBodyInput,
) {
  const group = await transaction.group.findFirst({
    where: { id: groupId, memberships: { some: { userId } } },
    include: { memberships: { select: { userId: true } } },
  });
  if (!group) throw new ApiError(404, "Group not found", "GROUP_NOT_FOUND");
  if (group.archivedAt) throw new ApiError(409, "Archived groups are read-only", "GROUP_ARCHIVED");
  if (input) {
    assertAllMembers(
      new Set(group.memberships.map((membership) => membership.userId)),
      input.payerId,
      input.split.participants.map((participant) => participant.userId),
    );
  }
  return group;
}

function expensePayload(expense: any) {
  return {
    id: expense.id,
    groupId: expense.groupId,
    description: expense.description,
    category: expense.category,
    notes: expense.notes,
    totalMinor: expense.totalMinor.toString(),
    currency: expense.currency,
    splitMethod: expense.splitMethod,
    version: expense.version,
    expenseDate: expense.expenseDate,
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
    payer: expense.payer,
    payers: [{ user: expense.payer, paidMinor: expense.totalMinor.toString() }],
    createdBy: expense.createdBy,
    shares: expense.shares.map((share: any) => ({
      user: share.user,
      owedMinor: share.owedMinor.toString(),
      percentageBasisPoints: share.percentageBasisPoints,
      shareUnits: share.shareUnits,
    })),
    revisions: expense.revisions.map((revision: any) => ({
      id: revision.id,
      version: revision.version,
      changedBy: revision.changedBy,
      changedAt: revision.createdAt,
      snapshot: revision.snapshot,
    })),
  };
}

function revisionSnapshot(expense: any) {
  return {
    description: expense.description,
    category: expense.category,
    notes: expense.notes,
    totalMinor: expense.totalMinor.toString(),
    payerId: expense.payerId,
    currency: expense.currency,
    splitMethod: expense.splitMethod,
    expenseDate: expense.expenseDate.toISOString(),
    shares: expense.shares.map((share: any) => ({
      userId: share.userId,
      owedMinor: share.owedMinor.toString(),
      percentageBasisPoints: share.percentageBasisPoints,
      shareUnits: share.shareUnits,
    })),
  };
}

function matchesCreateRequest(expense: any, input: ExpenseBodyInput, allocations: ReturnType<typeof calculateAllocations>) {
  const notes = input.notes && input.notes.length > 0 ? input.notes : null;
  if (expense.description !== input.description || expense.category !== input.category ||
      expense.notes !== notes || expense.totalMinor !== BigInt(input.totalMinor) ||
      expense.payerId !== input.payerId || expense.splitMethod !== input.split.method ||
      expense.expenseDate.getTime() !== input.expenseDate.getTime() ||
      expense.shares.length !== allocations.length) return false;
  return allocations.every((allocation) => {
    const share = expense.shares.find((item: any) => item.userId === allocation.userId);
    return share?.owedMinor === BigInt(allocation.owedMinor) &&
      share.percentageBasisPoints === allocation.percentageBasisPoints &&
      share.shareUnits === allocation.shareUnits;
  });
}

async function validateExpenseMembership(
  userId: string,
  groupId: string,
  input: ExpenseBodyInput,
) {
  const group = await requireGroupMembership(userId, groupId, false);
  const memberIds = new Set(group.memberships.map((member) => member.userId));
  assertAllMembers(
    memberIds,
    input.payerId,
    input.split.participants.map((participant) => participant.userId),
  );
  return group;
}

export async function createExpense(
  userId: string,
  groupId: string,
  input: ExpenseBodyInput,
) {
  const group = await validateExpenseMembership(userId, groupId, input);
  const allocations = allocationOrApiError(input);
  const expense = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    await requireLockedExpenseMembership(transaction, userId, groupId, input);
    if (input.requestId) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.requestId}))`;
      const existing = await transaction.groupExpense.findUnique({
        where: { createdById_createRequestId: { createdById: userId, createRequestId: input.requestId } },
        include: expenseInclude,
      });
      if (existing) {
        if (existing.groupId !== groupId || !matchesCreateRequest(existing, input, allocations)) {
          throw new ApiError(409, "This request identifier was already used", "IDEMPOTENCY_KEY_REUSED");
        }
        return existing;
      }
    }
    const created = await transaction.groupExpense.create({
      data: {
        groupId,
        payerId: input.payerId,
        createdById: userId,
        description: input.description,
        category: input.category,
        notes: input.notes && input.notes.length > 0 ? input.notes : null,
        totalMinor: BigInt(input.totalMinor),
        currency: group.currency,
        splitMethod: input.split.method,
        expenseDate: input.expenseDate,
        ...(input.requestId ? { createRequestId: input.requestId } : {}),
      },
    });
    await transaction.expenseShare.createMany({
      data: allocations.map((allocation) => ({
        expenseId: created.id,
        userId: allocation.userId,
        owedMinor: BigInt(allocation.owedMinor),
        percentageBasisPoints: allocation.percentageBasisPoints,
        shareUnits: allocation.shareUnits,
      })),
    });
    await transaction.group.update({
      where: { id: groupId },
      data: { updatedAt: new Date() },
    });
    return await transaction.groupExpense.findUniqueOrThrow({
      where: { id: created.id },
      include: expenseInclude,
    });
  }, { timeout: 30_000 });
  return expensePayload(expense);
}

export async function listExpenses(userId: string, groupId: string) {
  await requireGroupMembership(userId, groupId);
  const expenses = await prisma.groupExpense.findMany({
    where: { groupId },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    include: expenseInclude,
  });
  return expenses.map(expensePayload);
}

export async function getExpense(userId: string, groupId: string, expenseId: string) {
  await requireGroupMembership(userId, groupId);
  const expense = await prisma.groupExpense.findFirst({
    where: { id: expenseId, groupId },
    include: expenseInclude,
  });
  if (!expense) throw new ApiError(404, "Expense not found", "EXPENSE_NOT_FOUND");
  return expensePayload(expense);
}

async function requireEditableExpense(
  userId: string,
  groupId: string,
  expenseId: string,
) {
  await requireGroupMembership(userId, groupId, false);
  const membership = await prisma.membership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) {
    throw new ApiError(404, "Group not found", "GROUP_NOT_FOUND");
  }
  const expense = await prisma.groupExpense.findFirst({
    where: { id: expenseId, groupId },
  });
  if (!expense) {
    throw new ApiError(404, "Expense not found", "EXPENSE_NOT_FOUND");
  }
  if (expense.createdById !== userId && membership.role !== "ADMIN") {
    throw new ApiError(
      403,
      "Only the creator or a group admin may change this expense",
      "EXPENSE_EDIT_FORBIDDEN",
    );
  }
  return expense;
}

export async function updateExpense(
  userId: string,
  groupId: string,
  expenseId: string,
  input: ExpenseBodyInput,
) {
  await requireEditableExpense(userId, groupId, expenseId);
  const group = await validateExpenseMembership(userId, groupId, input);
  const allocations = allocationOrApiError(input);
  const expense = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    await requireLockedExpenseMembership(transaction, userId, groupId, input);
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${expenseId}))`;
    const current = await transaction.groupExpense.findFirst({
      where: { id: expenseId, groupId }, include: { shares: true },
    });
    if (!current) throw new ApiError(404, "Expense not found", "EXPENSE_NOT_FOUND");
    if (input.expectedUpdatedAt && current.updatedAt.getTime() !== input.expectedUpdatedAt.getTime()) {
      throw new ApiError(409, "This expense changed on another device. Refresh and try again.", "EXPENSE_EDIT_CONFLICT",
        { currentUpdatedAt: current.updatedAt });
    }
    await transaction.groupExpenseRevision.create({
      data: { expenseId, changedById: userId, version: current.version, snapshot: revisionSnapshot(current) },
    });
    const updated = await transaction.groupExpense.updateMany({
      where: { id: expenseId, groupId, version: current.version },
      data: {
        payerId: input.payerId,
        description: input.description,
        category: input.category,
        notes: input.notes && input.notes.length > 0 ? input.notes : null,
        totalMinor: BigInt(input.totalMinor),
        currency: group.currency,
        splitMethod: input.split.method,
        expenseDate: input.expenseDate,
        version: { increment: 1 },
      },
    });
    if (updated.count !== 1) throw new ApiError(409, "This expense changed on another device. Refresh and try again.", "EXPENSE_EDIT_CONFLICT");
    await transaction.expenseShare.deleteMany({ where: { expenseId } });
    await transaction.expenseShare.createMany({
      data: allocations.map((allocation) => ({
        expenseId,
        userId: allocation.userId,
        owedMinor: BigInt(allocation.owedMinor),
        percentageBasisPoints: allocation.percentageBasisPoints,
        shareUnits: allocation.shareUnits,
      })),
    });
    await transaction.group.update({
      where: { id: groupId },
      data: { updatedAt: new Date() },
    });
    return await transaction.groupExpense.findUniqueOrThrow({
      where: { id: expenseId },
      include: expenseInclude,
    });
  }, { timeout: 30_000 });
  return expensePayload(expense);
}

export async function deleteExpense(
  userId: string,
  groupId: string,
  expenseId: string,
) {
  await requireEditableExpense(userId, groupId, expenseId);
  await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    await requireLockedExpenseMembership(transaction, userId, groupId);
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${expenseId}))`;
    const existing = await transaction.groupExpense.findFirst({ where: { id: expenseId, groupId } });
    if (!existing) throw new ApiError(404, "Expense not found", "EXPENSE_NOT_FOUND");
    await transaction.groupExpense.delete({ where: { id: expenseId } });
    await transaction.group.update({
      where: { id: groupId },
      data: { updatedAt: new Date() },
    });
  }, { timeout: 30_000 });
}
