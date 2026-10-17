import { prisma } from "../lib/prisma.js";
import ApiError from "../utils/apiError.js";
import { addOccurrence, budgetStatus, cashFlowMinor, utcMonthBounds } from "../domain/personal-tracker.js";

const db = prisma as any;
const defaultCategories = [
  ["Food & Drinks", "EXPENSE", "restaurant"], ["Groceries", "EXPENSE", "shopping_cart"],
  ["Transport", "EXPENSE", "directions_car"], ["Shopping", "EXPENSE", "shopping_bag"],
  ["Bills", "EXPENSE", "receipt"], ["Rent", "EXPENSE", "home"], ["Education", "EXPENSE", "school"],
  ["Entertainment", "EXPENSE", "movie"], ["Health", "EXPENSE", "health_and_safety"],
  ["Travel", "EXPENSE", "flight"], ["Subscriptions", "EXPENSE", "subscriptions"], ["Other", "EXPENSE", "category"],
  ["Salary", "INCOME", "payments"], ["Freelance", "INCOME", "work"], ["Gifts", "INCOME", "redeem"],
  ["Refunds", "INCOME", "currency_exchange"], ["Other Income", "INCOME", "savings"],
] as const;
const includeCategory = { category: { select: { id: true, name: true, kind: true, icon: true, color: true } } };
const serialize = (value: any): any => {
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, serialize(child)]));
  }
  return value;
};
const wherePeriod = (userId: string, from: Date, to: Date, extra: Record<string, unknown> = {}) => ({
  userId, occurredAt: { gte: from, lt: to }, ...extra,
});

async function ensureDefaults(userId: string) {
  await db.personalCategory.createMany({
    data: defaultCategories.map(([name, kind, icon]) => ({ userId, name, kind, icon, isDefault: true })),
    skipDuplicates: true,
  });
  await db.personalTrackerSetting.upsert({
    where: { userId }, create: { userId }, update: {},
  });
}

async function assertCategory(userId: string, categoryId: string | null | undefined, kind?: string, allowArchived = false) {
  if (!categoryId) return;
  const category = await db.personalCategory.findFirst({ where: { id: categoryId, userId } });
  if (!category) throw new ApiError(404, "Category not found", "PERSONAL_CATEGORY_NOT_FOUND");
  if (!allowArchived && category.archivedAt) throw new ApiError(409, "Archived categories cannot be used for new records", "PERSONAL_CATEGORY_ARCHIVED");
  if (kind && category.kind !== kind) throw new ApiError(400, "Choose a category for this transaction type", "PERSONAL_CATEGORY_KIND_MISMATCH");
}

export async function listCategories(userId: string) {
  await ensureDefaults(userId);
  return db.personalCategory.findMany({ where: { userId }, orderBy: [{ kind: "asc" }, { isDefault: "desc" }, { name: "asc" }] });
}

export async function createCategory(userId: string, input: any) {
  try { return await db.personalCategory.create({ data: { ...input, icon: input.icon ?? "category", color: input.color ?? "#4255D4", userId, isDefault: false } }); }
  catch (error) {
    if ((error as any)?.code === "P2002") throw new ApiError(409, "A category with this name already exists", "PERSONAL_CATEGORY_EXISTS");
    throw error;
  }
}

export async function updateCategory(userId: string, categoryId: string, input: any) {
  const current = await db.personalCategory.findFirst({ where: { id: categoryId, userId } });
  if (!current) throw new ApiError(404, "Category not found", "PERSONAL_CATEGORY_NOT_FOUND");
  if (current.isDefault && input.name && input.name !== current.name) throw new ApiError(403, "Default categories cannot be renamed", "PERSONAL_DEFAULT_CATEGORY_LOCKED");
  if (input.kind && input.kind !== current.kind) {
    const used = await db.personalTransaction.count({ where: { userId, categoryId } });
    if (used) throw new ApiError(409, "A category with transaction history cannot change type", "PERSONAL_CATEGORY_IN_USE");
  }
  try { return await db.personalCategory.update({ where: { id: categoryId }, data: input }); }
  catch (error) {
    if ((error as any)?.code === "P2002") throw new ApiError(409, "A category with this name already exists", "PERSONAL_CATEGORY_EXISTS");
    throw error;
  }
}

export async function archiveCategory(userId: string, categoryId: string) {
  const result = await db.personalCategory.updateMany({ where: { id: categoryId, userId }, data: { archivedAt: new Date() } });
  if (!result.count) throw new ApiError(404, "Category not found", "PERSONAL_CATEGORY_NOT_FOUND");
  return db.personalCategory.findUnique({ where: { id: categoryId } });
}

export async function listTransactions(userId: string, query: any) {
  const where: any = { userId };
  if (query.kind) where.kind = query.kind;
  if (query.categoryId) where.categoryId = query.categoryId;
  if (query.currency) where.currency = query.currency;
  if (query.from || query.to) where.occurredAt = { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lt: query.to } : {}) };
  if (query.search) where.OR = [
    { title: { contains: query.search, mode: "insensitive" } },
    { merchant: { contains: query.search, mode: "insensitive" } },
    { notes: { contains: query.search, mode: "insensitive" } },
  ];
  const [transactions, total] = await Promise.all([
    db.personalTransaction.findMany({ where, include: includeCategory,
      orderBy: [{ occurredAt: query.sort === "oldest" ? "asc" : "desc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    db.personalTransaction.count({ where }),
  ]);
  return { transactions: serialize(transactions), page: query.page, pageSize: query.pageSize, total, hasMore: query.page * query.pageSize < total };
}

export async function getTransaction(userId: string, transactionId: string) {
  const item = await db.personalTransaction.findFirst({ where: { id: transactionId, userId }, include: includeCategory });
  if (!item) throw new ApiError(404, "Transaction not found", "PERSONAL_TRANSACTION_NOT_FOUND");
  return serialize(item);
}

export async function createTransaction(userId: string, input: any) {
  await assertCategory(userId, input.categoryId, input.kind);
  return serialize(await db.personalTransaction.create({ data: { ...input, tags: input.tags ?? [], amountMinor: BigInt(input.amountMinor), userId }, include: includeCategory }));
}

export async function updateTransaction(userId: string, transactionId: string, input: any) {
  const current = await db.personalTransaction.findFirst({ where: { id: transactionId, userId } });
  if (!current) throw new ApiError(404, "Transaction not found", "PERSONAL_TRANSACTION_NOT_FOUND");
  const kind = input.kind ?? current.kind;
  if (input.categoryId !== undefined || input.kind !== undefined) await assertCategory(userId,
    input.categoryId === undefined ? current.categoryId : input.categoryId, kind);
  const data = { ...input, ...(input.amountMinor !== undefined ? { amountMinor: BigInt(input.amountMinor) } : {}) };
  return serialize(await db.personalTransaction.update({ where: { id: transactionId }, data, include: includeCategory }));
}

export async function deleteTransaction(userId: string, transactionId: string) {
  const result = await db.personalTransaction.deleteMany({ where: { id: transactionId, userId } });
  if (!result.count) throw new ApiError(404, "Transaction not found", "PERSONAL_TRANSACTION_NOT_FOUND");
}

export async function getSettings(userId: string) {
  await ensureDefaults(userId);
  return db.personalTrackerSetting.findUnique({ where: { userId } });
}
export async function patchSettings(userId: string, input: any) {
  await ensureDefaults(userId);
  return db.personalTrackerSetting.update({ where: { userId }, data: input });
}

export async function getOverview(userId: string, month: string, requestedCurrency?: string) {
  const { start, end } = utcMonthBounds(month);
  const periodWhere = wherePeriod(
    userId,
    start,
    end,
    requestedCurrency ? { currency: requestedCurrency } : {},
  );
  // These reads are independent; issue them together so a dashboard request
  // pays one network round trip rather than three serial database round trips.
  const [kindGroups, categoryGroups, recent] = await Promise.all([
    db.personalTransaction.groupBy({
      by: ["currency", "kind"],
      where: periodWhere,
      _sum: { amountMinor: true },
      _count: { _all: true },
    }),
    db.personalTransaction.groupBy({
      by: ["currency", "categoryId"],
      where: wherePeriod(userId, start, end, {
        kind: "EXPENSE",
        ...(requestedCurrency ? { currency: requestedCurrency } : {}),
      }),
      _sum: { amountMinor: true },
    }),
    db.personalTransaction.findMany({
      where: periodWhere,
      orderBy: { occurredAt: "desc" },
      take: 6,
      include: includeCategory,
    }),
  ]);
  const categoryIds = [...new Set(categoryGroups.map((row: any) => row.categoryId).filter(Boolean))];
  const trendMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 5 + index, 1));
    return utcMonthBounds(date);
  });
  // One indexed, parameterized aggregate replaces six monthly ORM queries.
  const trendStart = trendMonths[0]!.start;
  const [trendRows, categories] = await Promise.all([
    requestedCurrency
      ? db.$queryRaw`
        SELECT date_trunc('month', "occurredAt") AS "monthStart",
               "currency", "kind", SUM("amountMinor")::text AS "amountMinor"
        FROM "PersonalTransaction"
        WHERE "userId" = ${userId}
          AND "occurredAt" >= ${trendStart}
          AND "occurredAt" < ${end}
          AND "currency" = ${requestedCurrency}
        GROUP BY date_trunc('month', "occurredAt"), "currency", "kind"
        ORDER BY date_trunc('month', "occurredAt"), "currency", "kind"
      `
      : db.$queryRaw`
        SELECT date_trunc('month', "occurredAt") AS "monthStart",
               "currency", "kind", SUM("amountMinor")::text AS "amountMinor"
        FROM "PersonalTransaction"
        WHERE "userId" = ${userId}
          AND "occurredAt" >= ${trendStart}
          AND "occurredAt" < ${end}
        GROUP BY date_trunc('month', "occurredAt"), "currency", "kind"
        ORDER BY date_trunc('month', "occurredAt"), "currency", "kind"
      `,
    db.personalCategory.findMany({
      where: { userId, id: { in: categoryIds } },
      select: { id: true, name: true, icon: true, color: true },
    }),
  ]);
  const trendByMonth = new Map<string, any[]>();
  for (const row of trendRows as any[]) {
    const monthKey = (row.monthStart as Date).toISOString().slice(0, 7);
    const rows = trendByMonth.get(monthKey) ?? [];
    rows.push(row);
    trendByMonth.set(monthKey, rows);
  }
  // Resolve category names while shaping the already-aggregated trend.
  const trendGroups = trendMonths.map(({ start: monthStart }) =>
    (trendByMonth.get(monthStart.toISOString().slice(0, 7)) ?? []).map((row) => ({
      currency: row.currency,
      kind: row.kind,
      _sum: { amountMinor: row.amountMinor },
    })),
  );
  const names = new Map(categories.map((category: any) => [category.id, category]));
  const currencies = [...new Set<string>(kindGroups.map((row: any) => row.currency as string))];
  const totals = currencies.map((currency: string) => {
    const income = BigInt(kindGroups.find((row: any) => row.currency === currency && row.kind === "INCOME")?._sum.amountMinor ?? 0n);
    const expense = BigInt(kindGroups.find((row: any) => row.currency === currency && row.kind === "EXPENSE")?._sum.amountMinor ?? 0n);
    return { currency, incomeMinor: income.toString(), expenseMinor: expense.toString(), netCashFlowMinor: cashFlowMinor(income, expense).toString() };
  });
  const spending = categoryGroups.map((row: any) => ({ currency: row.currency, category: names.get(row.categoryId) ?? { id: null, name: "Uncategorized", icon: "category", color: "#6C7285" }, amountMinor: String(row._sum.amountMinor ?? 0n) })).sort((a: any, b: any) => Number(BigInt(b.amountMinor) - BigInt(a.amountMinor)));
  const trend = trendGroups.map((grouped: any[], index: number) => {
    const bounds = trendMonths[index]!;
    const monthCurrencies = requestedCurrency
      ? [requestedCurrency]
      : [...new Set<string>(grouped.map((row: any) => row.currency as string))];
    return {
      month: bounds.start.toISOString().slice(0, 7),
      totals: monthCurrencies.map((currency: string) => ({
        currency,
        incomeMinor: String(grouped.find((row: any) => row.currency === currency && row.kind === "INCOME")?._sum.amountMinor ?? 0n),
        expenseMinor: String(grouped.find((row: any) => row.currency === currency && row.kind === "EXPENSE")?._sum.amountMinor ?? 0n),
      })),
    };
  });
  return { month: start.toISOString().slice(0, 7), from: start, to: end, totals, categorySpending: spending.slice(0, 8), trend, recentTransactions: serialize(recent) };
}

function budgetEnd(budget: any) {
  if (budget.endDate) return budget.endDate;
  const start = budget.startDate as Date;
  const period = budget.period === "WEEKLY" ? "WEEKLY" : budget.period === "YEARLY" ? "YEARLY" : "MONTHLY";
  return addOccurrence(start, period);
}

export async function listBudgets(userId: string) {
  const budgets = await db.personalBudget.findMany({ where: { userId }, include: { category: { select: { id: true, name: true, color: true } } }, orderBy: [{ startDate: "desc" }, { createdAt: "desc" }] });
  return Promise.all(budgets.map(async (budget: any) => {
    const end = budgetEnd(budget);
    const agg = await db.personalTransaction.aggregate({ where: wherePeriod(userId, budget.startDate, end,
      { kind: "EXPENSE", currency: budget.currency, ...(budget.categoryId ? { categoryId: budget.categoryId } : {}) }), _sum: { amountMinor: true } });
    const spent = BigInt(agg._sum.amountMinor ?? 0n);
    return serialize({ ...budget, endDate: end, spentMinor: spent, remainingMinor: budget.amountMinor - spent,
      utilizationPercent: Number(spent * 10_000n / budget.amountMinor) / 100, status: budgetStatus(spent, budget.amountMinor) });
  }));
}

async function assertBudgetCategory(userId: string, categoryId?: string | null) {
  if (categoryId) await assertCategory(userId, categoryId, "EXPENSE");
}
export async function createBudget(userId: string, input: any) {
  await assertBudgetCategory(userId, input.categoryId);
  return serialize(await db.personalBudget.create({ data: { ...input, period: input.period ?? "MONTHLY", amountMinor: BigInt(input.amountMinor), userId } }));
}
export async function updateBudget(userId: string, budgetId: string, input: any) {
  const current = await db.personalBudget.findFirst({ where: { id: budgetId, userId } });
  if (!current) throw new ApiError(404, "Budget not found", "PERSONAL_BUDGET_NOT_FOUND");
  if (input.categoryId !== undefined) await assertBudgetCategory(userId, input.categoryId);
  return serialize(await db.personalBudget.update({ where: { id: budgetId }, data: { ...input, ...(input.amountMinor ? { amountMinor: BigInt(input.amountMinor) } : {}) } }));
}
export async function deleteBudget(userId: string, budgetId: string) {
  const result = await db.personalBudget.deleteMany({ where: { id: budgetId, userId } });
  if (!result.count) throw new ApiError(404, "Budget not found", "PERSONAL_BUDGET_NOT_FOUND");
}

export async function listRecurring(userId: string) {
  await generateDueTransactions(userId);
  return serialize(await db.personalRecurringRule.findMany({ where: { userId }, include: includeCategory, orderBy: [{ status: "asc" }, { nextOccurrence: "asc" }] }));
}

export async function createRecurring(userId: string, input: any) {
  await assertCategory(userId, input.categoryId, input.kind);
  return serialize(await db.personalRecurringRule.create({ data: { ...input, status: input.status ?? "ACTIVE", userId, amountMinor: BigInt(input.amountMinor), nextOccurrence: input.startDate }, include: includeCategory }));
}

export async function updateRecurring(userId: string, ruleId: string, input: any) {
  const current = await db.personalRecurringRule.findFirst({ where: { id: ruleId, userId } });
  if (!current) throw new ApiError(404, "Recurring rule not found", "PERSONAL_RECURRING_NOT_FOUND");
  const kind = input.kind ?? current.kind;
  if (input.categoryId !== undefined || input.kind !== undefined) await assertCategory(userId,
    input.categoryId === undefined ? current.categoryId : input.categoryId, kind);
  return serialize(await db.personalRecurringRule.update({ where: { id: ruleId }, data: { ...input,
    ...(input.amountMinor ? { amountMinor: BigInt(input.amountMinor) } : {}),
    ...(input.startDate && input.startDate > current.nextOccurrence ? { nextOccurrence: input.startDate } : {}),
  }, include: includeCategory }));
}
export async function deleteRecurring(userId: string, ruleId: string) {
  const result = await db.personalRecurringRule.deleteMany({ where: { id: ruleId, userId } });
  if (!result.count) throw new ApiError(404, "Recurring rule not found", "PERSONAL_RECURRING_NOT_FOUND");
}

export async function generateDueTransactions(userId: string, now = new Date()) {
  return db.$transaction(async (tx: any) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
    const rules = await tx.personalRecurringRule.findMany({ where: { userId, status: "ACTIVE", nextOccurrence: { lte: now } }, orderBy: { id: "asc" } });
    const occurrences: any[] = [];
    const ruleUpdates: any[] = [];
    for (const rule of rules) {
      let occurrence = rule.nextOccurrence;
      for (let count = 0; count < 120 && occurrence <= now && (!rule.endDate || occurrence <= rule.endDate); count++) {
        occurrences.push({
          userId, categoryId: rule.categoryId, recurringRuleId: rule.id,
          occurrenceDate: occurrence, occurredAt: occurrence, kind: rule.kind,
          amountMinor: rule.amountMinor, currency: rule.currency, title: rule.title,
          merchant: rule.merchant, paymentMethod: rule.paymentMethod, notes: rule.notes,
        });
        occurrence = addOccurrence(occurrence, rule.frequency);
      }
      ruleUpdates.push({ id: rule.id, data: {
        nextOccurrence: rule.endDate && occurrence > rule.endDate ? rule.endDate : occurrence,
        ...(rule.endDate && occurrence > rule.endDate ? { status: "PAUSED" } : {}),
      } });
    }
    if (occurrences.length) {
      await tx.personalTransaction.createMany({ data: occurrences, skipDuplicates: true });
    }
    for (const update of ruleUpdates) {
      await tx.personalRecurringRule.update({ where: { id: update.id }, data: update.data });
    }
    return occurrences.length;
  }, { timeout: 30_000 });
}

export async function listGoals(userId: string) {
  const goals = await db.personalSavingsGoal.findMany({ where: { userId }, include: { contributions: { orderBy: { contributionDate: "desc" } } }, orderBy: { createdAt: "desc" } });
  return serialize(goals.map((goal: any) => {
    const contributed = goal.contributions.reduce((sum: bigint, item: any) => sum + item.amountMinor, 0n);
    return { ...goal, contributedMinor: contributed, remainingMinor: goal.targetAmountMinor > contributed ? goal.targetAmountMinor - contributed : 0n,
      progressPercent: Number(contributed * 10_000n / goal.targetAmountMinor) / 100 };
  }));
}
export async function createGoal(userId: string, input: any) {
  return serialize(await db.personalSavingsGoal.create({ data: { ...input, targetAmountMinor: BigInt(input.targetAmountMinor), userId } }));
}
export async function updateGoal(userId: string, goalId: string, input: any) {
  const result = await db.personalSavingsGoal.updateMany({ where: { id: goalId, userId }, data: { ...input,
    ...(input.targetAmountMinor ? { targetAmountMinor: BigInt(input.targetAmountMinor) } : {}) } });
  if (!result.count) throw new ApiError(404, "Savings goal not found", "PERSONAL_GOAL_NOT_FOUND");
  return serialize(await db.personalSavingsGoal.findUnique({ where: { id: goalId } }));
}
export async function addGoalContribution(userId: string, goalId: string, input: any) {
  return prisma.$transaction(async (tx) => {
    const goal = await tx.personalSavingsGoal.findFirst({ where: { id: goalId, userId, archivedAt: null } });
    if (!goal) throw new ApiError(404, "Savings goal not found", "PERSONAL_GOAL_NOT_FOUND");
    const contribution = await tx.personalGoalContribution.create({ data: { ...input, amountMinor: BigInt(input.amountMinor), goalId } });
    return serialize(contribution);
  });
}

export async function reportSummary(userId: string, range: any) {
  const where: any = wherePeriod(userId, range.from, range.to, { ...(range.currency ? { currency: range.currency } : {}), ...(range.categoryId ? { categoryId: range.categoryId } : {}), ...(range.kind ? { kind: range.kind } : {}) });
  const [groups, byCategory, count, highest] = await Promise.all([
    db.personalTransaction.groupBy({ by: ["currency", "kind"], where, _sum: { amountMinor: true } }),
    db.personalTransaction.groupBy({ by: ["currency", "categoryId"], where: { ...where, kind: "EXPENSE" }, _sum: { amountMinor: true }, orderBy: { _sum: { amountMinor: "desc" } }, take: 10 }),
    db.personalTransaction.count({ where }),
    db.personalTransaction.aggregate({ where, _max: { amountMinor: true } }),
  ]);
  const currencies = [...new Set<string>(groups.map((row: any) => row.currency as string))];
  const totals = currencies.map((currency: string) => {
    const income = BigInt(groups.find((row: any) => row.currency === currency && row.kind === "INCOME")?._sum.amountMinor ?? 0n);
    const expense = BigInt(groups.find((row: any) => row.currency === currency && row.kind === "EXPENSE")?._sum.amountMinor ?? 0n);
    return { currency, incomeMinor: income.toString(), expenseMinor: expense.toString(), netCashFlowMinor: cashFlowMinor(income, expense).toString() };
  });
  const categories = await db.personalCategory.findMany({ where: { userId, id: { in: byCategory.map((row: any) => row.categoryId).filter(Boolean) } }, select: { id: true, name: true } });
  return { from: range.from, to: range.to, totals, transactionCount: count,
    highestTransactionMinor: String(highest._max.amountMinor ?? 0n),
    highestExpenseCategories: byCategory.map((row: any) => ({ currency: row.currency, category: categories.find((category: any) => category.id === row.categoryId)?.name ?? "Uncategorized", amountMinor: String(row._sum.amountMinor ?? 0n) })) };
}

export async function exportCsv(userId: string, range: any) {
  const where = wherePeriod(userId, range.from, range.to, { ...(range.currency ? { currency: range.currency } : {}), ...(range.categoryId ? { categoryId: range.categoryId } : {}), ...(range.kind ? { kind: range.kind } : {}) });
  const count = await db.personalTransaction.count({ where });
  if (count > 50_000) throw new ApiError(413, "Narrow the date range to export no more than 50,000 transactions", "PERSONAL_EXPORT_TOO_LARGE");
  const rows = await db.personalTransaction.findMany({ where, include: includeCategory, orderBy: [{ occurredAt: "asc" }, { id: "asc" }] });
  const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [
    ["Date", "Type", "Title", "Category", "Amount minor units", "Currency", "Merchant", "Payment method", "Notes", "Tags"].map(cell).join(","),
    ...rows.map((row: any) => [row.occurredAt.toISOString(), row.kind, row.title, row.category?.name ?? "", row.amountMinor.toString(), row.currency, row.merchant, row.paymentMethod, row.notes, row.tags.join("|")].map(cell).join(",")),
  ].join("\r\n");
}
