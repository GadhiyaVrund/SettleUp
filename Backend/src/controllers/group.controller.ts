import type { RequestHandler } from "express";
import {
  createExpense,
  deleteExpense,
  getExpense,
  listExpenses,
  updateExpense,
} from "../services/expense.service.js";
import {
  acceptInvitation,
  archiveGroup,
  cancelInvitation,
  createGroup,
  declineInvitation,
  deleteGroup,
  getGroup,
  inviteMember,
  leaveGroup,
  listGroupInvitations,
  listGroups,
  listIncomingInvitations,
  removeMember,
  updateGroup,
} from "../services/group.service.js";
import {
  cancelSettlement,
  confirmSettlement,
  listSettlements,
  reportSettlement,
} from "../services/settlement.service.js";
import ApiError from "../utils/apiError.js";
import ApiResponse from "../utils/apiResponse.js";
import {
  createGroupSchema,
  expenseBodySchema,
  expenseParamsSchema,
  groupIdParamsSchema,
  groupInvitationParamsSchema,
  groupMemberParamsSchema,
  invitationBodySchema,
  invitationParamsSchema,
  settlementBodySchema,
  settlementParamsSchema,
  updateGroupSchema,
} from "../validation/group.schemas.js";

function authUserId(req: Parameters<RequestHandler>[0]): string {
  if (!req.auth) {
    throw new ApiError(401, "Authentication is required", "UNAUTHENTICATED");
  }
  return req.auth.user.id;
}

export const createGroupHandler: RequestHandler = async (req, res) => {
  const group = await createGroup(authUserId(req), createGroupSchema.parse(req.body));
  res.status(201).json(new ApiResponse("Group created", { group }));
};

export const listGroupsHandler: RequestHandler = async (req, res) => {
  const groups = await listGroups(authUserId(req));
  res.json(new ApiResponse("Groups retrieved", { groups }));
};

export const getGroupHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const group = await getGroup(authUserId(req), groupId);
  res.json(new ApiResponse("Group retrieved", { group }));
};

export const updateGroupHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const group = await updateGroup(authUserId(req), groupId, updateGroupSchema.parse(req.body));
  res.json(new ApiResponse("Group updated", { group }));
};

export const archiveGroupHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const group = await archiveGroup(authUserId(req), groupId);
  res.json(new ApiResponse("Group archived", { group }));
};

export const deleteGroupHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  await deleteGroup(authUserId(req), groupId);
  res.json(new ApiResponse("Group deleted"));
};

export const inviteMemberHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const result = await inviteMember(authUserId(req), groupId, invitationBodySchema.parse(req.body));
  res.status(201).json(new ApiResponse("Invitation created", result));
};

export const listGroupInvitationsHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const invitations = await listGroupInvitations(authUserId(req), groupId);
  res.json(new ApiResponse("Invitations retrieved", { invitations }));
};

export const listIncomingInvitationsHandler: RequestHandler = async (req, res) => {
  const invitations = await listIncomingInvitations(authUserId(req));
  res.json(new ApiResponse("Invitations retrieved", { invitations }));
};

export const acceptInvitationHandler: RequestHandler = async (req, res) => {
  const { invitationId } = invitationParamsSchema.parse(req.params);
  const result = await acceptInvitation(authUserId(req), invitationId);
  res.json(new ApiResponse("Invitation accepted", result));
};

export const declineInvitationHandler: RequestHandler = async (req, res) => {
  const { invitationId } = invitationParamsSchema.parse(req.params);
  await declineInvitation(authUserId(req), invitationId);
  res.json(new ApiResponse("Invitation declined"));
};

export const cancelInvitationHandler: RequestHandler = async (req, res) => {
  const { groupId, invitationId } = groupInvitationParamsSchema.parse(req.params);
  await cancelInvitation(authUserId(req), groupId, invitationId);
  res.json(new ApiResponse("Invitation cancelled"));
};

export const removeMemberHandler: RequestHandler = async (req, res) => {
  const { groupId, userId } = groupMemberParamsSchema.parse(req.params);
  await removeMember(authUserId(req), groupId, userId);
  res.json(new ApiResponse("Member removed"));
};

export const leaveGroupHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  await leaveGroup(authUserId(req), groupId);
  res.json(new ApiResponse("Group left"));
};

export const createExpenseHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const expense = await createExpense(
    authUserId(req),
    groupId,
    expenseBodySchema.parse(req.body),
  );
  res.status(201).json(new ApiResponse("Expense created", { expense }));
};

export const listExpensesHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const expenses = await listExpenses(authUserId(req), groupId);
  res.json(new ApiResponse("Expenses retrieved", { expenses }));
};

export const getExpenseHandler: RequestHandler = async (req, res) => {
  const { groupId, expenseId } = expenseParamsSchema.parse(req.params);
  const expense = await getExpense(authUserId(req), groupId, expenseId);
  res.json(new ApiResponse("Expense retrieved", { expense }));
};

export const updateExpenseHandler: RequestHandler = async (req, res) => {
  const { groupId, expenseId } = expenseParamsSchema.parse(req.params);
  const expense = await updateExpense(
    authUserId(req),
    groupId,
    expenseId,
    expenseBodySchema.parse(req.body),
  );
  res.json(new ApiResponse("Expense updated", { expense }));
};

export const deleteExpenseHandler: RequestHandler = async (req, res) => {
  const { groupId, expenseId } = expenseParamsSchema.parse(req.params);
  await deleteExpense(authUserId(req), groupId, expenseId);
  res.json(new ApiResponse("Expense deleted"));
};

export const listSettlementsHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const result = await listSettlements(authUserId(req), groupId);
  res.json(new ApiResponse("Settlements retrieved", result));
};

export const reportSettlementHandler: RequestHandler = async (req, res) => {
  const { groupId } = groupIdParamsSchema.parse(req.params);
  const settlement = await reportSettlement(
    authUserId(req),
    groupId,
    settlementBodySchema.parse(req.body),
  );
  res.status(201).json(new ApiResponse("Settlement reported", { settlement }));
};

export const confirmSettlementHandler: RequestHandler = async (req, res) => {
  const { groupId, settlementId } = settlementParamsSchema.parse(req.params);
  const settlement = await confirmSettlement(authUserId(req), groupId, settlementId);
  res.json(new ApiResponse("Settlement confirmed", { settlement }));
};

export const cancelSettlementHandler: RequestHandler = async (req, res) => {
  const { groupId, settlementId } = settlementParamsSchema.parse(req.params);
  const settlement = await cancelSettlement(authUserId(req), groupId, settlementId);
  res.json(new ApiResponse("Settlement cancelled", { settlement }));
};
