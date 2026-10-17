import type { RequestHandler } from "express";
import ApiError from "../utils/apiError.js";
import ApiResponse from "../utils/apiResponse.js";
import * as service from "../services/personal-tracker.service.js";
import {
  budgetInput, budgetParams, budgetPatch, categoryInput, categoryParams, categoryPatch,
  contributionInput, goalInput, goalParams, goalPatch, listTransactionsQuery,
  monthQuery, rangeQuery, recurringInput, recurringParams, recurringPatch,
  settingsPatch, transactionInput, transactionParams, transactionPatch,
} from "../validation/personal-tracker.schemas.js";

function userId(req: Parameters<RequestHandler>[0]): string {
  if (!req.auth) throw new ApiError(401, "Authentication is required", "UNAUTHENTICATED");
  return req.auth.user.id;
}

export const listTransactions: RequestHandler = async (req, res) => res.json(new ApiResponse("Personal transactions retrieved", await service.listTransactions(userId(req), listTransactionsQuery.parse(req.query))));
export const createTransaction: RequestHandler = async (req, res) => res.status(201).json(new ApiResponse("Personal transaction created", { transaction: await service.createTransaction(userId(req), transactionInput.parse(req.body)) }));
export const getTransaction: RequestHandler = async (req, res) => {
  const { transactionId } = transactionParams.parse(req.params);
  res.json(new ApiResponse("Personal transaction retrieved", { transaction: await service.getTransaction(userId(req), transactionId) }));
};
export const updateTransaction: RequestHandler = async (req, res) => {
  const { transactionId } = transactionParams.parse(req.params);
  res.json(new ApiResponse("Personal transaction updated", { transaction: await service.updateTransaction(userId(req), transactionId, transactionPatch.parse(req.body)) }));
};
export const deleteTransaction: RequestHandler = async (req, res) => {
  const { transactionId } = transactionParams.parse(req.params);
  await service.deleteTransaction(userId(req), transactionId);
  res.json(new ApiResponse("Personal transaction deleted"));
};

export const listCategories: RequestHandler = async (req, res) => res.json(new ApiResponse("Personal categories retrieved", { categories: await service.listCategories(userId(req)) }));
export const createCategory: RequestHandler = async (req, res) => res.status(201).json(new ApiResponse("Personal category created", { category: await service.createCategory(userId(req), categoryInput.parse(req.body)) }));
export const updateCategory: RequestHandler = async (req, res) => {
  const { categoryId } = categoryParams.parse(req.params);
  res.json(new ApiResponse("Personal category updated", { category: await service.updateCategory(userId(req), categoryId, categoryPatch.parse(req.body)) }));
};
export const archiveCategory: RequestHandler = async (req, res) => {
  const { categoryId } = categoryParams.parse(req.params);
  res.json(new ApiResponse("Personal category archived", { category: await service.archiveCategory(userId(req), categoryId) }));
};

export const overview: RequestHandler = async (req, res) => {
  const query = monthQuery.parse(req.query);
  const month = query.month ?? new Date().toISOString().slice(0, 7);
  res.json(new ApiResponse("Personal overview retrieved", await service.getOverview(userId(req), month, query.currency)));
};

export const listBudgets: RequestHandler = async (req, res) => res.json(new ApiResponse("Personal budgets retrieved", { budgets: await service.listBudgets(userId(req)) }));
export const createBudget: RequestHandler = async (req, res) => res.status(201).json(new ApiResponse("Personal budget created", { budget: await service.createBudget(userId(req), budgetInput.parse(req.body)) }));
export const updateBudget: RequestHandler = async (req, res) => {
  const { budgetId } = budgetParams.parse(req.params);
  res.json(new ApiResponse("Personal budget updated", { budget: await service.updateBudget(userId(req), budgetId, budgetPatch.parse(req.body)) }));
};
export const deleteBudget: RequestHandler = async (req, res) => {
  const { budgetId } = budgetParams.parse(req.params);
  await service.deleteBudget(userId(req), budgetId);
  res.json(new ApiResponse("Personal budget deleted"));
};

export const listRecurring: RequestHandler = async (req, res) => res.json(new ApiResponse("Recurring templates retrieved", { rules: await service.listRecurring(userId(req)) }));
export const createRecurring: RequestHandler = async (req, res) => res.status(201).json(new ApiResponse("Recurring template created", { rule: await service.createRecurring(userId(req), recurringInput.parse(req.body)) }));
export const updateRecurring: RequestHandler = async (req, res) => {
  const { ruleId } = recurringParams.parse(req.params);
  res.json(new ApiResponse("Recurring template updated", { rule: await service.updateRecurring(userId(req), ruleId, recurringPatch.parse(req.body)) }));
};
export const deleteRecurring: RequestHandler = async (req, res) => {
  const { ruleId } = recurringParams.parse(req.params);
  await service.deleteRecurring(userId(req), ruleId);
  res.json(new ApiResponse("Recurring template deleted"));
};
export const generateRecurring: RequestHandler = async (req, res) => res.json(new ApiResponse("Due personal transactions posted", { generated: await service.generateDueTransactions(userId(req)) }));

export const listGoals: RequestHandler = async (req, res) => res.json(new ApiResponse("Savings goals retrieved", { goals: await service.listGoals(userId(req)) }));
export const createGoal: RequestHandler = async (req, res) => res.status(201).json(new ApiResponse("Savings goal created", { goal: await service.createGoal(userId(req), goalInput.parse(req.body)) }));
export const updateGoal: RequestHandler = async (req, res) => {
  const { goalId } = goalParams.parse(req.params);
  res.json(new ApiResponse("Savings goal updated", { goal: await service.updateGoal(userId(req), goalId, goalPatch.parse(req.body)) }));
};
export const addContribution: RequestHandler = async (req, res) => {
  const { goalId } = goalParams.parse(req.params);
  res.status(201).json(new ApiResponse("Goal contribution recorded", { contribution: await service.addGoalContribution(userId(req), goalId, contributionInput.parse(req.body)) }));
};
export const archiveGoal: RequestHandler = async (req, res) => {
  const { goalId } = goalParams.parse(req.params);
  res.json(new ApiResponse("Savings goal archived", { goal: await service.updateGoal(userId(req), goalId, { archivedAt: new Date() }) }));
};

export const settings: RequestHandler = async (req, res) => res.json(new ApiResponse("Personal tracker settings retrieved", await service.getSettings(userId(req))));
export const updateSettings: RequestHandler = async (req, res) => res.json(new ApiResponse("Personal tracker settings updated", await service.patchSettings(userId(req), settingsPatch.parse(req.body))));
export const reportSummary: RequestHandler = async (req, res) => res.json(new ApiResponse("Personal report retrieved", await service.reportSummary(userId(req), rangeQuery.parse(req.query))));
export const exportCsv: RequestHandler = async (req, res) => {
  const range = rangeQuery.parse(req.query);
  const csv = await service.exportCsv(userId(req), range);
  res.status(200).type("text/csv; charset=utf-8").setHeader("Content-Disposition", `attachment; filename="settleup-personal-${range.from.toISOString().slice(0, 10)}-${range.to.toISOString().slice(0, 10)}.csv"`).send(csv);
};
