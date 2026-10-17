import { Router } from "express";
import {
  acceptInvitationHandler,
  archiveGroupHandler,
  cancelInvitationHandler,
  createExpenseHandler,
  createGroupHandler,
  declineInvitationHandler,
  deleteGroupHandler,
  deleteExpenseHandler,
  getGroupHandler,
  getExpenseHandler,
  inviteMemberHandler,
  leaveGroupHandler,
  listGroupInvitationsHandler,
  listExpensesHandler,
  listGroupsHandler,
  listIncomingInvitationsHandler,
  removeMemberHandler,
  updateGroupHandler,
  updateExpenseHandler,
  listSettlementsHandler,
  reportSettlementHandler,
  confirmSettlementHandler,
  cancelSettlementHandler,
} from "../controllers/group.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);
router.route("/").get(listGroupsHandler).post(createGroupHandler);
router.get("/invitations/incoming", listIncomingInvitationsHandler);
router.post("/invitations/:invitationId/accept", acceptInvitationHandler);
router.post("/invitations/:invitationId/decline", declineInvitationHandler);
router.route("/:groupId").get(getGroupHandler).patch(updateGroupHandler).delete(deleteGroupHandler);
router.post("/:groupId/archive", archiveGroupHandler);
router.post("/:groupId/leave", leaveGroupHandler);
router.route("/:groupId/invitations").get(listGroupInvitationsHandler).post(inviteMemberHandler);
router.delete("/:groupId/invitations/:invitationId", cancelInvitationHandler);
router.delete("/:groupId/members/:userId", removeMemberHandler);
router
  .route("/:groupId/expenses")
  .get(listExpensesHandler)
  .post(createExpenseHandler);
router
  .route("/:groupId/expenses/:expenseId")
  .get(getExpenseHandler)
  .put(updateExpenseHandler)
  .delete(deleteExpenseHandler);
router
  .route("/:groupId/settlements")
  .get(listSettlementsHandler)
  .post(reportSettlementHandler);
router.post(
  "/:groupId/settlements/:settlementId/confirm",
  confirmSettlementHandler,
);
router.post(
  "/:groupId/settlements/:settlementId/cancel",
  cancelSettlementHandler,
);

export default router;
