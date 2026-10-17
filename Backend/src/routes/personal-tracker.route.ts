import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import * as controller from "../controllers/personal-tracker.controller.js";

const router = Router();
router.use(requireAuth);

router.route("/transactions").get(controller.listTransactions).post(controller.createTransaction);
router.route("/transactions/:transactionId").get(controller.getTransaction).patch(controller.updateTransaction).delete(controller.deleteTransaction);
router.route("/categories").get(controller.listCategories).post(controller.createCategory);
router.route("/categories/:categoryId").patch(controller.updateCategory).delete(controller.archiveCategory);
router.get("/analytics/overview", controller.overview);
router.route("/budgets").get(controller.listBudgets).post(controller.createBudget);
router.route("/budgets/:budgetId").patch(controller.updateBudget).delete(controller.deleteBudget);
router.post("/recurring/generate-due", controller.generateRecurring);
router.route("/recurring").get(controller.listRecurring).post(controller.createRecurring);
router.route("/recurring/:ruleId").patch(controller.updateRecurring).delete(controller.deleteRecurring);
router.route("/goals").get(controller.listGoals).post(controller.createGoal);
router.patch("/goals/:goalId", controller.updateGoal);
router.post("/goals/:goalId/contributions", controller.addContribution);
router.post("/goals/:goalId/archive", controller.archiveGoal);
router.route("/settings").get(controller.settings).patch(controller.updateSettings);
router.get("/reports/summary", controller.reportSummary);
router.get("/reports/export", controller.exportCsv);

export default router;
