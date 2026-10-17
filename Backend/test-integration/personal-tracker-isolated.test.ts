import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import test, { after, before } from "node:test";
import "dotenv/config";
import { createAccessToken } from "../src/utils/jwt.js";
import { createSessionToken } from "../src/utils/sessionToken.js";

// Safe for a non-empty application database: this test only deletes its own IDs.
const { default: app } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
process.env.JWT_ACCESS_SECRET = "isolated-personal-tracker-test-secret-long-enough";

let server: ReturnType<typeof app.listen>;
let baseUrl = "";
let groupId: string | undefined;
const createdUserIds: string[] = [];

before(async () => {
  await new Promise<void>((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

after(async () => {
  try {
    if (groupId) await prisma.group.deleteMany({ where: { id: groupId } });
    if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});

async function createTestUser(name: string) {
  const row = await prisma.user.create({ data: { name, email: `personal-tracker-${randomUUID()}@example.invalid` } });
  createdUserIds.push(row.id);
  const sessionToken = createSessionToken();
  const session = await prisma.authSession.create({ data: { userId: row.id, familyId: randomUUID(),
    tokenHash: sessionToken.tokenHash, expiresAt: new Date(Date.now() + 60 * 60 * 1000) } });
  return { id: row.id, email: row.email, token: createAccessToken(row.id, session.id).accessToken };
}

async function api(path: string, token: string, method = "GET", payload?: unknown) {
  const response = await fetch(`${baseUrl}${path}`, { method,
    headers: { authorization: `Bearer ${token}`, accept: "application/json",
      ...(payload === undefined ? {} : { "content-type": "application/json" }) },
    body: payload === undefined ? undefined : JSON.stringify(payload) });
  const contentType = response.headers.get("content-type") ?? "";
  return { status: response.status, text: contentType.includes("json") ? "" : await response.text(),
    body: contentType.includes("json") ? await response.json() as { code?: string; data?: Record<string, any> } : null };
}

test("personal records, budgets, recurrence, goals, reports and group isolation persist by owner", async () => {
  const alice = await createTestUser("Personal tracker Alice");
  const bob = await createTestUser("Personal tracker Bob");
  const categories = await api("/personal/categories", alice.token);
  assert.equal(categories.status, 200);
  const grocery = (categories.body!.data!.categories as Array<{ id: string; name: string }>).find((c) => c.name === "Groceries")!;
  const custom = await api("/personal/categories", alice.token, "POST", { name: "Consulting", kind: "INCOME", icon: "work", color: "#138A61" });
  assert.equal(custom.status, 201);

  const occurredAt = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 10, 12));
  const expense = await api("/personal/transactions", alice.token, "POST", { kind: "EXPENSE", amountMinor: "999", currency: "INR",
    title: "Test groceries", categoryId: grocery.id, occurredAt: occurredAt.toISOString(), tags: ["test"] });
  assert.equal(expense.status, 201);
  const expenseId = expense.body!.data!.transaction.id as string;
  assert.equal((await api(`/personal/transactions/${expenseId}`, bob.token)).status, 404);
  assert.equal((await api(`/personal/transactions/${expenseId}`, bob.token, "PATCH", { title: "stolen" })).status, 404);

  const income = await api("/personal/transactions", alice.token, "POST", { kind: "INCOME", amountMinor: "5000", currency: "INR",
    title: "Consulting income", categoryId: custom.body!.data!.category.id, occurredAt: occurredAt.toISOString() });
  assert.equal(income.status, 201);
  const month = occurredAt.toISOString().slice(0, 7);
  const overview = await api(`/personal/analytics/overview?month=${month}&currency=INR`, alice.token);
  assert.equal(overview.status, 200);
  assert.deepEqual(overview.body!.data!.totals[0], { currency: "INR", incomeMinor: "5000", expenseMinor: "999", netCashFlowMinor: "4001" });
  const bobReport = await api(`/personal/reports/summary?from=${encodeURIComponent(occurredAt.toISOString())}&to=${encodeURIComponent(new Date(occurredAt.getTime() + 86400000).toISOString())}`, bob.token);
  assert.deepEqual(bobReport.body!.data!.totals, []);
  assert.equal((await api(`/personal/transactions/${expenseId}`, alice.token)).status, 200);

  const budget = await api("/personal/budgets", alice.token, "POST", { categoryId: grocery.id, currency: "INR", amountMinor: "2000",
    period: "MONTHLY", startDate: new Date(Date.UTC(occurredAt.getUTCFullYear(), occurredAt.getUTCMonth(), 1)).toISOString() });
  assert.equal(budget.status, 201);
  const budgets = await api("/personal/budgets", alice.token);
  assert.equal((budgets.body!.data!.budgets[0] as any).spentMinor, "999");
  assert.equal((await api("/personal/budgets", bob.token)).body!.data!.budgets.length, 0);
  assert.equal((await api(`/personal/budgets/${budget.body!.data!.budget.id}`, bob.token, "PATCH", { amountMinor: "1" })).status, 404);

  const past = new Date(Date.now() - 2 * 86400000);
  const recurring = await api("/personal/recurring", alice.token, "POST", { title: "One test subscription", amountMinor: "1234", currency: "INR",
    kind: "EXPENSE", frequency: "WEEKLY", startDate: past.toISOString(), endDate: past.toISOString(), status: "ACTIVE" });
  assert.equal(recurring.status, 201);
  await api("/personal/recurring", alice.token);
  const generated = await api("/personal/recurring/generate-due", alice.token, "POST");
  assert.equal(generated.body!.data!.generated, 0);
  const posted = await api(`/personal/transactions?search=${encodeURIComponent("One test subscription")}`, alice.token);
  assert.equal(posted.body!.data!.transactions.length, 1);

  const goal = await api("/personal/goals", alice.token, "POST", { name: "Test emergency fund", targetAmountMinor: "10000", currency: "INR" });
  assert.equal(goal.status, 201);
  const contribution = await api(`/personal/goals/${goal.body!.data!.goal.id}/contributions`, alice.token, "POST", { amountMinor: "2500", contributionDate: occurredAt.toISOString(), note: "test only" });
  assert.equal(contribution.status, 201);
  const goals = await api("/personal/goals", alice.token);
  assert.equal((goals.body!.data!.goals[0] as any).contributedMinor, "2500");
  assert.equal((await api("/personal/goals", bob.token)).body!.data!.goals.length, 0);

  const csv = await api(`/personal/reports/export?from=${encodeURIComponent(occurredAt.toISOString())}&to=${encodeURIComponent(new Date(occurredAt.getTime() + 86400000).toISOString())}`, alice.token);
  assert.equal(csv.status, 200);
  assert.match(csv.text, /Test groceries/);

  const createdGroup = await api("/groups", alice.token, "POST", { name: "Personal isolation check", icon: "group", currency: "INR", memberEmails: [bob.email] });
  assert.equal(createdGroup.status, 201);
  groupId = createdGroup.body!.data!.group.id as string;
  const invitations = await api(`/groups/${groupId}/invitations`, alice.token);
  const invitation = invitations.body!.data!.invitations[0] as { id: string };
  assert.equal((await api(`/groups/invitations/${invitation.id}/accept`, bob.token, "POST")).status, 200);
  const shared = await api(`/groups/${groupId}/expenses`, alice.token, "POST", { description: "Shared only", totalMinor: 10000,
    payerId: alice.id, expenseDate: occurredAt.toISOString(), split: { method: "EQUAL", participants: [{ userId: alice.id }, { userId: bob.id }] } });
  assert.equal(shared.status, 201);
  const groupBefore = await api(`/groups/${groupId}`, alice.token);
  const personalUpdate = await api(`/personal/transactions/${expenseId}`, alice.token, "PATCH", { amountMinor: "1100" });
  assert.equal(personalUpdate.status, 200);
  assert.equal((await api(`/groups/${groupId}`, alice.token)).body!.data!.group.currentUserBalanceMinor,
    groupBefore.body!.data!.group.currentUserBalanceMinor);
  assert.equal((await api(`/personal/transactions/${expenseId}`, alice.token, "DELETE")).status, 200);
  assert.equal((await api(`/groups/${groupId}`, alice.token)).body!.data!.group.totalExpensesMinor,
    groupBefore.body!.data!.group.totalExpensesMinor);
});
