import { deriveMemberBalances, FinancialInvariantError, obligationPosition, simplifyBalances } from "../domain/financial.js";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import ApiError from "../utils/apiError.js";
import type { SettlementBodyInput } from "../validation/group.schemas.js";
import { requireGroupMembership } from "./group.service.js";

const settlementInclude = {
  sender: { select: { id: true, name: true, email: true } },
  receiver: { select: { id: true, name: true, email: true } },
  reportedBy: { select: { id: true, name: true } },
  confirmedBy: { select: { id: true, name: true } },
};

async function balancesFor(
  groupId: string,
  database: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const group = await database.group.findUniqueOrThrow({
    where: { id: groupId },
    include: {
      memberships: { select: { userId: true } },
      expenses: { include: { shares: true } },
      settlements: { where: { status: "CONFIRMED" } },
    },
  });
  return deriveMemberBalances(
    group.memberships.map((membership) => membership.userId),
    group.expenses.map((expense) => ({
      payerId: expense.payerId,
      totalMinor: expense.totalMinor,
      currency: expense.currency,
      shares: expense.shares,
    })),
    group.settlements.map((settlement) => ({
      senderId: settlement.senderId,
      receiverId: settlement.receiverId,
      amountMinor: settlement.amountMinor,
      currency: settlement.currency,
    })),
    group.currency,
  );
}

function settlementPayload(settlement: any) {
  return {
    ...settlement,
    amountMinor: settlement.amountMinor.toString(),
  };
}

export async function listSettlements(userId: string, groupId: string) {
  const group = await requireGroupMembership(userId, groupId);
  // Keep these queries sequential. The current Prisma PostgreSQL adapter owns
  // one underlying client and warns when two queries overlap on that client.
  const balances = await balancesFor(groupId);
  const settlements = await prisma.settlement.findMany({
    where: { groupId },
    orderBy: { createdAt: "desc" },
    include: settlementInclude,
  });
  const simplified = simplifyBalances(balances);
  const currentBalance = balances.find((balance) => balance.userId === userId);
  if (!currentBalance) {
    throw new FinancialInvariantError("Current member is missing from the ledger", "CURRENT_MEMBER_BALANCE_MISSING");
  }
  const position = obligationPosition(userId, simplified);
  const totalOutstanding = simplified.reduce((sum, suggestion) => sum + suggestion.amountMinor, 0n);
  return {
    currency: group.currency,
    balances: balances.map((balance) => ({
      userId: balance.userId,
      paidMinor: balance.paidMinor.toString(),
      allocatedMinor: balance.owedMinor.toString(),
      netMinor: balance.netMinor.toString(),
    })),
    summary: {
      recommendationCount: simplified.length,
      totalOutstandingMinor: totalOutstanding.toString(),
      currentUserNetMinor: currentBalance.netMinor.toString(),
      currentUserPayableMinor: position.payableMinor.toString(),
      currentUserReceivableMinor: position.receivableMinor.toString(),
    },
    suggestions: simplified.map((suggestion) => ({
      groupId,
      currency: group.currency,
      senderId: suggestion.senderId,
      receiverId: suggestion.receiverId,
      amountMinor: suggestion.amountMinor.toString(),
    })),
    settlements: settlements.map(settlementPayload),
  };
}

export async function reportSettlement(
  userId: string,
  groupId: string,
  input: SettlementBodyInput,
) {
  if (input.receiverId === userId) {
    throw new ApiError(400, "Sender and receiver must differ", "INVALID_SETTLEMENT_PARTIES");
  }
  const created = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    const group = await transaction.group.findFirst({
      where: { id: groupId, memberships: { some: { userId } } },
      include: { memberships: { select: { userId: true } } },
    });
    if (!group) throw new ApiError(404, "Group not found", "GROUP_NOT_FOUND");
    if (group.archivedAt) throw new ApiError(409, "Archived groups are read-only", "GROUP_ARCHIVED");
    if (!group.memberships.some((member) => member.userId === input.receiverId)) {
      throw new ApiError(400, "Receiver must be a group member", "RECEIVER_NOT_GROUP_MEMBER");
    }
    const balances = await balancesFor(groupId, transaction);
    const sender = balances.find((balance) => balance.userId === userId)!;
    const receiver = balances.find((balance) => balance.userId === input.receiverId)!;
    const maximum = (-sender.netMinor < receiver.netMinor)
      ? -sender.netMinor
      : receiver.netMinor;
    if (sender.netMinor >= 0n || receiver.netMinor <= 0n || BigInt(input.amountMinor) > maximum) {
      throw new ApiError(
        400,
        "Settlement exceeds the current debt between debtor and creditor",
        "SETTLEMENT_EXCEEDS_BALANCE",
      );
    }
    const alreadyPending = await transaction.settlement.findFirst({
      where: { groupId, senderId: userId, receiverId: input.receiverId, status: "PENDING" },
      select: { id: true },
    });
    if (alreadyPending) {
      throw new ApiError(409, "A payment to this member is awaiting confirmation or cancellation", "SETTLEMENT_ALREADY_PENDING");
    }
    return transaction.settlement.create({
      data: {
        groupId,
        senderId: userId,
        receiverId: input.receiverId,
        reportedById: userId,
        amountMinor: BigInt(input.amountMinor),
        currency: group.currency,
      },
      include: settlementInclude,
    });
  }, { timeout: 30_000 });
  return settlementPayload(created);
}

export async function confirmSettlement(
  userId: string,
  groupId: string,
  settlementId: string,
) {
  const group = await requireGroupMembership(userId, groupId, false);
  const membership = group.memberships.find((member) => member.userId === userId)!;
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    const settlement = await transaction.settlement.findFirst({
      where: { id: settlementId, groupId },
    });
    if (!settlement) throw new ApiError(404, "Settlement not found", "SETTLEMENT_NOT_FOUND");
    if (settlement.status !== "PENDING") {
      throw new ApiError(409, "Settlement is no longer pending", "SETTLEMENT_NOT_PENDING");
    }
    if (settlement.senderId === userId ||
        (settlement.receiverId !== userId && membership.role !== "ADMIN")) {
      throw new ApiError(403, "The sender cannot confirm their own payment; the receiver or another group admin must confirm", "SETTLEMENT_CONFIRM_FORBIDDEN");
    }
    const balances = await balancesFor(groupId, transaction);
    const sender = balances.find((balance) => balance.userId === settlement.senderId)!;
    const receiver = balances.find((balance) => balance.userId === settlement.receiverId)!;
    const maximum = (-sender.netMinor < receiver.netMinor) ? -sender.netMinor : receiver.netMinor;
    if (sender.netMinor >= 0n || receiver.netMinor <= 0n || settlement.amountMinor > maximum) {
      throw new ApiError(409, "Balances changed; this settlement is no longer valid", "SETTLEMENT_STALE");
    }
    return await transaction.settlement.update({
      where: { id: settlement.id },
      data: {
        status: "CONFIRMED",
        confirmedById: userId,
        confirmedAt: new Date(),
      },
      include: settlementInclude,
    });
  }, { timeout: 30_000 });
  return settlementPayload(updated);
}

export async function cancelSettlement(
  userId: string,
  groupId: string,
  settlementId: string,
) {
  const group = await requireGroupMembership(userId, groupId, false);
  const membership = group.memberships.find((member) => member.userId === userId)!;
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    const settlement = await transaction.settlement.findFirst({ where: { id: settlementId, groupId } });
    if (!settlement) throw new ApiError(404, "Settlement not found", "SETTLEMENT_NOT_FOUND");
    if (settlement.reportedById !== userId && membership.role !== "ADMIN") {
      throw new ApiError(403, "Only the reporter or group admin may cancel", "SETTLEMENT_CANCEL_FORBIDDEN");
    }
    if (settlement.status !== "PENDING") {
      throw new ApiError(409, "Settlement is no longer pending", "SETTLEMENT_NOT_PENDING");
    }
    return transaction.settlement.update({
      where: { id: settlement.id },
      data: { status: "CANCELLED", cancelledAt: new Date() },
      include: settlementInclude,
    });
  }, { timeout: 30_000 });
  return settlementPayload(updated);
}
