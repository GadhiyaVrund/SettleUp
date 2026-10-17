import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { deriveMemberBalances, FinancialInvariantError, obligationPosition, simplifyBalances } from "../domain/financial.js";
import ApiError from "../utils/apiError.js";
import type { CreateGroupInput, InvitationBodyInput, UpdateGroupInput } from "../validation/group.schemas.js";

// Home/group list screens need the ledger columns, not full related records.
// Keep the canonical balance calculation while avoiding wide User/Expense rows.
const groupSelect = {
    id: true,
    name: true,
    icon: true,
    currency: true,
    description: true,
    adminId: true,
    archivedAt: true,
    createdAt: true,
    updatedAt: true,
    admin: { select: { id: true, name: true, email: true } },
    memberships: {
      orderBy: { joinedAt: "asc" as const },
      select: {
        userId: true,
        role: true,
        user: { select: { id: true, name: true, email: true } },
      },
    },
    expenses: {
      select: {
        payerId: true,
        totalMinor: true,
        currency: true,
        shares: { select: { userId: true, owedMinor: true } },
      },
    },
    settlements: {
      where: { status: "CONFIRMED" as const },
      select: {
        senderId: true,
        receiverId: true,
        amountMinor: true,
        currency: true,
      },
    },
};
const invitationInclude = {
  group: { select: { id: true, name: true, icon: true, currency: true, archivedAt: true } },
  inviter: { select: { id: true, name: true } },
};
const invitationExpiryMs = 7 * 24 * 60 * 60 * 1000;
const normalizeEmail = (email: string) => email.trim().toLowerCase();
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function invitationPayload(invitation: any) {
  return { id: invitation.id, email: invitation.email, status: invitation.status,
    expiresAt: invitation.expiresAt, createdAt: invitation.createdAt,
    group: invitation.group, inviter: invitation.inviter };
}

export function groupPayload(group: any, currentUserId: string) {
  const memberIds = group.memberships.map(({ user }: any) => user.id);
  const balances = deriveMemberBalances(
    memberIds,
    group.expenses.map((expense: any) => ({ payerId: expense.payerId, totalMinor: expense.totalMinor, currency: expense.currency,
      shares: expense.shares.map((share: any) => ({ userId: share.userId, owedMinor: share.owedMinor })) })),
    group.settlements.map((settlement: any) => ({ senderId: settlement.senderId,
      receiverId: settlement.receiverId, amountMinor: settlement.amountMinor, currency: settlement.currency })),
    group.currency,
  );
  const currentBalance = balances.find((balance) => balance.userId === currentUserId);
  if (!currentBalance) {
    throw new FinancialInvariantError("Current member is missing from the ledger", "CURRENT_MEMBER_BALANCE_MISSING");
  }
  const suggestions = simplifyBalances(balances);
  const currentPosition = obligationPosition(currentUserId, suggestions);
  const totalExpenses = group.expenses.reduce((sum: bigint, expense: any) => sum + expense.totalMinor, 0n);
  return {
    id: group.id, name: group.name, icon: group.icon, description: group.description,
    currency: group.currency, adminId: group.adminId, creator: group.admin,
    archivedAt: group.archivedAt, isArchived: group.archivedAt !== null,
    createdAt: group.createdAt, updatedAt: group.updatedAt,
    memberCount: group.memberships.length, totalExpensesMinor: totalExpenses.toString(),
    currentUserBalanceMinor: currentBalance.netMinor.toString(),
    currentUserPayableMinor: currentPosition.payableMinor.toString(),
    currentUserReceivableMinor: currentPosition.receivableMinor.toString(),
    members: group.memberships.map((membership: any) => ({ id: membership.user.id,
      name: membership.user.name, email: membership.user.email,
      role: membership.user.id === group.adminId ? "OWNER" : membership.role })),
    balances: balances.map((balance) => ({ userId: balance.userId,
      paidMinor: balance.paidMinor.toString(), owedMinor: balance.owedMinor.toString(),
      netMinor: balance.netMinor.toString() })),
  };
}

async function requireOwner(userId: string, groupId: string) {
  const group = await prisma.group.findFirst({ where: { id: groupId, memberships: { some: { userId } } } });
  if (!group) throw new ApiError(404, "Group not found", "GROUP_NOT_FOUND");
  if (group.adminId !== userId) throw new ApiError(403, "Only the group owner may perform this action", "GROUP_OWNER_REQUIRED");
  return group;
}

async function createPendingInvitation(groupId: string, inviterId: string, email: string) {
  const normalized = normalizeEmail(email);
  const inviter = await prisma.user.findUniqueOrThrow({ where: { id: inviterId }, select: { email: true } });
  if (normalizeEmail(inviter.email) === normalized) throw new ApiError(400, "You are already a member of this group", "ALREADY_GROUP_MEMBER");
  const member = await prisma.membership.findFirst({ where: { groupId,
    user: { email: { equals: normalized, mode: "insensitive" } } } });
  if (member) throw new ApiError(409, "This user is already a member", "ALREADY_GROUP_MEMBER");
  const existing = await prisma.groupInvitation.findFirst({ where: { groupId, email: normalized, status: "PENDING" } });
  if (existing && existing.expiresAt > new Date()) throw new ApiError(409, "An invitation is already pending", "INVITATION_ALREADY_PENDING");
  if (existing) await prisma.groupInvitation.update({ where: { id: existing.id }, data: { status: "EXPIRED" } });
  const token = randomBytes(32).toString("base64url");
  let invitation;
  try {
    invitation = await prisma.groupInvitation.create({ data: { groupId, inviterId, email: normalized,
      tokenHash: hashToken(token), expiresAt: new Date(Date.now() + invitationExpiryMs) }, include: invitationInclude });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new ApiError(409, "An invitation is already pending", "INVITATION_ALREADY_PENDING");
    }
    throw error;
  }
  return { invitation: invitationPayload(invitation), token };
}

export async function createGroup(userId: string, input: CreateGroupInput) {
  const emails = [...new Set(input.memberEmails.map(normalizeEmail))];
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  if (emails.includes(normalizeEmail(owner.email))) {
    throw new ApiError(400, "You are already a member of this group", "ALREADY_GROUP_MEMBER");
  }
  const group = await prisma.$transaction(async (tx) => {
    const created = await tx.group.create({ data: { name: input.name, icon: input.icon,
      currency: input.currency, adminId: userId, inviteHash: randomBytes(24).toString("base64url") } });
    await tx.membership.create({ data: { groupId: created.id, userId, role: "ADMIN" } });
    if (emails.length) {
      await tx.groupInvitation.createMany({ data: emails.map((email) => ({
        groupId: created.id,
        inviterId: userId,
        email,
        tokenHash: hashToken(randomBytes(32).toString("base64url")),
        expiresAt: new Date(Date.now() + invitationExpiryMs),
      })) });
    }
    return tx.group.findUniqueOrThrow({ where: { id: created.id }, select: groupSelect });
  });
  return groupPayload(group, userId);
}

export async function listGroups(userId: string) {
  const groups = await prisma.group.findMany({ where: { memberships: { some: { userId } } },
    orderBy: [{ archivedAt: "asc" }, { updatedAt: "desc" }], select: groupSelect });
  return groups.map((group) => groupPayload(group, userId));
}

export async function getGroup(userId: string, groupId: string) {
  const group = await prisma.group.findFirst({ where: { id: groupId, memberships: { some: { userId } } }, select: groupSelect });
  if (!group) throw new ApiError(404, "Group not found", "GROUP_NOT_FOUND");
  return groupPayload(group, userId);
}

export async function updateGroup(userId: string, groupId: string, input: UpdateGroupInput) {
  await requireOwner(userId, groupId);
  const data: { name?: string; icon?: string; description?: string | null } = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.icon !== undefined) data.icon = input.icon;
  if (input.description !== undefined) data.description = input.description === "" ? null : input.description;
  const group = await prisma.group.update({ where: { id: groupId },
    data, select: groupSelect });
  return groupPayload(group, userId);
}

export async function archiveGroup(userId: string, groupId: string) {
  await requireOwner(userId, groupId);
  const group = await prisma.group.update({ where: { id: groupId }, data: { archivedAt: new Date() }, select: groupSelect });
  return groupPayload(group, userId);
}

export async function deleteGroup(userId: string, groupId: string) {
  await requireOwner(userId, groupId);
  const history = await prisma.group.findUniqueOrThrow({ where: { id: groupId },
    select: { _count: { select: { expenses: true, settlements: true } } } });
  if (history._count.expenses || history._count.settlements) throw new ApiError(409,
    "Groups with financial history must be archived", "GROUP_HAS_FINANCIAL_HISTORY");
  await prisma.group.delete({ where: { id: groupId } });
}

export async function inviteMember(userId: string, groupId: string, input: InvitationBodyInput) {
  const group = await requireOwner(userId, groupId);
  if (group.archivedAt) throw new ApiError(409, "Archived groups cannot be changed", "GROUP_ARCHIVED");
  return createPendingInvitation(groupId, userId, input.email);
}

export async function listGroupInvitations(userId: string, groupId: string) {
  await requireOwner(userId, groupId);
  const invitations = await prisma.groupInvitation.findMany({ where: { groupId, status: "PENDING" },
    orderBy: { createdAt: "desc" }, include: invitationInclude });
  return invitations.map(invitationPayload);
}

export async function listIncomingInvitations(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  const email = normalizeEmail(user.email);
  await prisma.groupInvitation.updateMany({ where: { email, status: "PENDING", expiresAt: { lte: new Date() } }, data: { status: "EXPIRED" } });
  const invitations = await prisma.groupInvitation.findMany({ where: { email, status: "PENDING",
    expiresAt: { gt: new Date() }, group: { archivedAt: null } }, orderBy: { createdAt: "desc" }, include: invitationInclude });
  return invitations.map(invitationPayload);
}

async function respondToInvitation(userId: string, invitationId: string, accept: boolean) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  return prisma.$transaction(async (tx) => {
    const invitation = await tx.groupInvitation.findFirst({ where: { id: invitationId,
      email: normalizeEmail(user.email), status: "PENDING" }, include: { group: true } });
    if (!invitation) throw new ApiError(404, "Invitation not found", "INVITATION_NOT_FOUND");
    if (invitation.expiresAt <= new Date()) {
      await tx.groupInvitation.update({ where: { id: invitation.id }, data: { status: "EXPIRED" } });
      throw new ApiError(410, "Invitation has expired", "INVITATION_EXPIRED");
    }
    if (invitation.group.archivedAt) throw new ApiError(409, "This group is archived", "GROUP_ARCHIVED");
    if (accept) await tx.membership.upsert({ where: { groupId_userId: { groupId: invitation.groupId, userId } },
      create: { groupId: invitation.groupId, userId, role: "MEMBER" }, update: {} });
    await tx.groupInvitation.update({ where: { id: invitation.id }, data: { status: accept ? "ACCEPTED" : "DECLINED" } });
    return { groupId: invitation.groupId };
  });
}

export const acceptInvitation = (userId: string, invitationId: string) => respondToInvitation(userId, invitationId, true);
export const declineInvitation = (userId: string, invitationId: string) => respondToInvitation(userId, invitationId, false);

export async function cancelInvitation(userId: string, groupId: string, invitationId: string) {
  await requireOwner(userId, groupId);
  const result = await prisma.groupInvitation.updateMany({ where: { id: invitationId, groupId, status: "PENDING" }, data: { status: "CANCELLED" } });
  if (!result.count) throw new ApiError(404, "Invitation not found", "INVITATION_NOT_FOUND");
}

async function ensureMemberCanBeRemoved(
  groupId: string,
  userId: string,
  database: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const group = await database.group.findUniqueOrThrow({ where: { id: groupId }, select: groupSelect });
  const balances = deriveMemberBalances(group.memberships.map((m) => m.userId),
    group.expenses.map((e) => ({ payerId: e.payerId, totalMinor: e.totalMinor, currency: e.currency, shares: e.shares })),
    group.settlements.map((s) => ({ senderId: s.senderId, receiverId: s.receiverId, amountMinor: s.amountMinor, currency: s.currency })),
    group.currency);
  if (balances.find((b) => b.userId === userId)?.netMinor !== 0n) throw new ApiError(409,
    "Settle this member's outstanding balance first", "MEMBER_BALANCE_NOT_SETTLED");
  const expenses = await database.groupExpense.count({ where: { groupId,
    OR: [{ payerId: userId }, { createdById: userId }, { shares: { some: { userId } } }] } });
  const settlements = await database.settlement.count({ where: { groupId,
    OR: [{ senderId: userId }, { receiverId: userId }, { reportedById: userId }] } });
  if (expenses || settlements) throw new ApiError(409, "This member is part of retained financial history", "MEMBER_HAS_FINANCIAL_HISTORY");
}

export async function removeMember(ownerId: string, groupId: string, memberId: string) {
  await requireOwner(ownerId, groupId);
  await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    const group = await transaction.group.findFirst({ where: { id: groupId, adminId: ownerId,
      memberships: { some: { userId: ownerId } } } });
    if (!group) throw new ApiError(403, "Only the group owner may perform this action", "GROUP_OWNER_REQUIRED");
    if (group.adminId === memberId) throw new ApiError(400, "The owner cannot be removed", "OWNER_CANNOT_BE_REMOVED");
    const membership = await transaction.membership.findUnique({ where: { groupId_userId: { groupId, userId: memberId } } });
    if (!membership) throw new ApiError(404, "Member not found", "MEMBER_NOT_FOUND");
    await ensureMemberCanBeRemoved(groupId, memberId, transaction);
    await transaction.membership.delete({ where: { groupId_userId: { groupId, userId: memberId } } });
  }, { timeout: 30_000 });
}

export async function leaveGroup(userId: string, groupId: string) {
  await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
    const group = await transaction.group.findFirst({ where: { id: groupId, memberships: { some: { userId } } } });
    if (!group) throw new ApiError(404, "Group not found", "GROUP_NOT_FOUND");
    if (group.adminId === userId) throw new ApiError(409, "The owner must archive or delete the group", "OWNER_CANNOT_LEAVE");
    await ensureMemberCanBeRemoved(groupId, userId, transaction);
    await transaction.membership.delete({ where: { groupId_userId: { groupId, userId } } });
  }, { timeout: 30_000 });
}

export async function requireGroupMembership(userId: string, groupId: string, allowArchived = true) {
  const group = await prisma.group.findFirst({ where: { id: groupId, memberships: { some: { userId } } },
    include: { memberships: { select: { userId: true, role: true } } } });
  if (!group) throw new ApiError(404, "Group not found", "GROUP_NOT_FOUND");
  if (!allowArchived && group.archivedAt) {
    throw new ApiError(409, "Archived groups are read-only", "GROUP_ARCHIVED");
  }
  return group;
}
