import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import test, { after, before, beforeEach } from "node:test";
import "dotenv/config";
import { createAccessToken } from "../src/utils/jwt.js";
import { createSessionToken } from "../src/utils/sessionToken.js";

const applicationDatabaseUrl = process.env.DATABASE_URL;
const allowMainDatabase = process.env.SETTLEUP_ALLOW_MAIN_DATABASE_TESTS === "yes";
const integrationDatabaseUrl =
  process.env.SETTLEUP_INTEGRATION_DATABASE_URL ||
  (allowMainDatabase ? applicationDatabaseUrl : undefined);
if (!applicationDatabaseUrl || !integrationDatabaseUrl) {
  throw new Error(
    "Integration tests require SETTLEUP_INTEGRATION_DATABASE_URL pointing to a separate migrated PostgreSQL database, or an explicit one-run SETTLEUP_ALLOW_MAIN_DATABASE_TESTS=yes opt-in",
  );
}
const databaseIdentity = (value: string) => {
  const url = new URL(value);
  if (!(["postgres:", "postgresql:"].includes(url.protocol))) {
    throw new Error("Integration tests require a PostgreSQL URL");
  }
  const host = url.hostname.toLowerCase().replace("-pooler.", ".");
  return `${host}:${url.port || "5432"}${url.pathname}`;
};
if (
  databaseIdentity(applicationDatabaseUrl) === databaseIdentity(integrationDatabaseUrl) &&
  !allowMainDatabase
) {
  throw new Error("Integration database must differ from DATABASE_URL; tests delete all rows in their target database");
}
process.env.DATABASE_URL = integrationDatabaseUrl;
const { default: app } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");

process.env.JWT_ACCESS_SECRET =
  "integration-secret-that-is-at-least-thirty-two-characters";

let baseUrl = "";
let server: ReturnType<typeof app.listen>;

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
});

beforeEach(async () => {
  await prisma.groupInvitation.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.expenseShare.deleteMany();
  await prisma.groupExpense.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.group.deleteMany();
  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
});

test("reported settlements require confirmation before changing balances", async () => {
  const alice = await createAuthenticatedUser("Alice", "alice@example.com");
  const bob = await createAuthenticatedUser("Bob", "bob@example.com");
  const groupResult = await api("/groups", alice.token, {
    method: "POST",
    body: {
      name: "Settlement Group",
      memberEmails: [bob.user.email],
      currency: "INR",
      icon: "group",
    },
  });
  const groupId = groupResult.body.data!.group.id as string;
  await acceptInvite(bob, groupId);
  await api(`/groups/${groupId}/expenses`, alice.token, {
    method: "POST",
    body: {
      description: "Shared dinner",
      totalMinor: 100,
      payerId: alice.user.id,
      expenseDate: new Date().toISOString(),
      split: {
        method: "EQUAL",
        participants: [{ userId: alice.user.id }, { userId: bob.user.id }],
      },
    },
  });

  const suggestions = await api(`/groups/${groupId}/settlements`, bob.token);
  assert.deepEqual(suggestions.body.data!.suggestions, [
    {
      groupId,
      currency: "INR",
      senderId: bob.user.id,
      receiverId: alice.user.id,
      amountMinor: "50",
    },
  ]);
  const reported = await api(`/groups/${groupId}/settlements`, bob.token, {
    method: "POST",
    body: { receiverId: alice.user.id, amountMinor: 50 },
  });
  assert.equal(reported.status, 201);
  const settlementId = reported.body.data!.settlement.id as string;

  const duplicateReport = await api(`/groups/${groupId}/settlements`, bob.token, {
    method: "POST",
    body: { receiverId: alice.user.id, amountMinor: 50 },
  });
  assert.equal(duplicateReport.status, 409);
  assert.equal(duplicateReport.body.code, "SETTLEMENT_ALREADY_PENDING");

  const beforeConfirmation = await api(`/groups/${groupId}`, alice.token);
  assert.equal(beforeConfirmation.body.data!.group.currentUserBalanceMinor, "50");

  const forbidden = await api(
    `/groups/${groupId}/settlements/${settlementId}/confirm`,
    bob.token,
    { method: "POST" },
  );
  assert.equal(forbidden.status, 403);

  const confirmed = await api(
    `/groups/${groupId}/settlements/${settlementId}/confirm`,
    alice.token,
    { method: "POST" },
  );
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.data!.settlement.status, "CONFIRMED");

  const afterConfirmation = await api(`/groups/${groupId}`, alice.token);
  assert.equal(afterConfirmation.body.data!.group.currentUserBalanceMinor, "0");
  assert.ok(
    (afterConfirmation.body.data!.group.balances as Array<{ netMinor: string }>).every(
      (balance) => balance.netMinor === "0",
    ),
  );

  await api(`/groups/${groupId}/expenses`, bob.token, {
    method: "POST",
    body: {
      description: "Another shared dinner",
      totalMinor: 100,
      payerId: bob.user.id,
      expenseDate: new Date().toISOString(),
      split: {
        method: "EQUAL",
        participants: [{ userId: alice.user.id }, { userId: bob.user.id }],
      },
    },
  });
  const ownerReported = await api(`/groups/${groupId}/settlements`, alice.token, {
    method: "POST",
    body: { receiverId: bob.user.id, amountMinor: 50 },
  });
  assert.equal(ownerReported.status, 201);
  const ownerReportId = ownerReported.body.data!.settlement.id as string;
  const ownerSelfConfirmation = await api(
    `/groups/${groupId}/settlements/${ownerReportId}/confirm`,
    alice.token,
    { method: "POST" },
  );
  assert.equal(ownerSelfConfirmation.status, 403);
  const receiverConfirmation = await api(
    `/groups/${groupId}/settlements/${ownerReportId}/confirm`,
    bob.token,
    { method: "POST" },
  );
  assert.equal(receiverConfirmation.status, 200);
});

test("three-member ledger recommendations settle the documented example exactly", async () => {
  const memberA = await createAuthenticatedUser("Member A", "ledger-a@example.com");
  const memberB = await createAuthenticatedUser("Member B", "ledger-b@example.com");
  const memberC = await createAuthenticatedUser("Member C", "ledger-c@example.com");
  const created = await api("/groups", memberA.token, {
    method: "POST",
    body: {
      name: "Ledger example",
      currency: "INR",
      icon: "group",
      memberEmails: [memberB.user.email, memberC.user.email],
    },
  });
  const groupId = created.body.data!.group.id as string;
  await acceptInvite(memberB, groupId);
  await acceptInvite(memberC, groupId);
  const participants = [memberA, memberB, memberC].map(({ user }) => ({
    userId: user.id,
  }));

  for (const [description, totalMinor, payerId] of [
    ["A paid", 90_000, memberA.user.id],
    ["B paid", 30_000, memberB.user.id],
  ] as const) {
    const expense = await api(`/groups/${groupId}/expenses`, memberA.token, {
      method: "POST",
      body: {
        description,
        totalMinor,
        payerId,
        expenseDate: new Date().toISOString(),
        split: { method: "EQUAL", participants },
      },
    });
    assert.equal(expense.status, 201);
  }

  const ledger = await api(`/groups/${groupId}/settlements`, memberA.token);
  assert.equal(ledger.body.data!.currency, "INR");
  assert.deepEqual(
    Object.fromEntries(
      (ledger.body.data!.balances as Array<{ userId: string; netMinor: string }>).map(
        (balance) => [balance.userId, balance.netMinor],
      ),
    ),
    {
      [memberA.user.id]: "50000",
      [memberB.user.id]: "-10000",
      [memberC.user.id]: "-40000",
    },
  );
  const suggestions = ledger.body.data!.suggestions as Array<{
    groupId: string;
    currency: string;
    senderId: string;
    receiverId: string;
    amountMinor: string;
  }>;
  assert.equal(suggestions.length, 2);
  assert.ok(suggestions.every((suggestion) =>
    suggestion.groupId === groupId &&
    suggestion.currency === "INR" &&
    suggestion.receiverId === memberA.user.id,
  ));
  assert.deepEqual(
    Object.fromEntries(suggestions.map((suggestion) => [suggestion.senderId, suggestion.amountMinor])),
    { [memberB.user.id]: "10000", [memberC.user.id]: "40000" },
  );
  assert.deepEqual(ledger.body.data!.summary, {
    recommendationCount: 2,
    totalOutstandingMinor: "50000",
    currentUserNetMinor: "50000",
    currentUserPayableMinor: "0",
    currentUserReceivableMinor: "50000",
  });

  for (const [sender, amountMinor] of [
    [memberB, 10_000],
    [memberC, 40_000],
  ] as const) {
    const reported = await api(`/groups/${groupId}/settlements`, sender.token, {
      method: "POST",
      body: { receiverId: memberA.user.id, amountMinor },
    });
    assert.equal(reported.status, 201);
    const settlementId = reported.body.data!.settlement.id as string;
    assert.equal(
      (
        await api(
          `/groups/${groupId}/settlements/${settlementId}/confirm`,
          memberA.token,
          { method: "POST" },
        )
      ).status,
      200,
    );
  }

  const settled = await api(`/groups/${groupId}/settlements`, memberA.token);
  assert.deepEqual(settled.body.data!.suggestions, []);
  assert.ok(
    (settled.body.data!.balances as Array<{ netMinor: string }>).every(
      (balance) => balance.netMinor === "0",
    ),
  );
  assert.equal(settled.body.data!.summary.totalOutstandingMinor, "0");
});

test("confirm and cancel serialize concurrent settlement modifications", async () => {
  const alice = await createAuthenticatedUser("Race Alice", "race-a@example.com");
  const bob = await createAuthenticatedUser("Race Bob", "race-b@example.com");
  const created = await api("/groups", alice.token, {
    method: "POST",
    body: {
      name: "Settlement race",
      currency: "INR",
      icon: "group",
      memberEmails: [bob.user.email],
    },
  });
  const groupId = created.body.data!.group.id as string;
  await acceptInvite(bob, groupId);
  await api(`/groups/${groupId}/expenses`, alice.token, {
    method: "POST",
    body: {
      description: "Shared cost",
      totalMinor: 100,
      payerId: alice.user.id,
      expenseDate: new Date().toISOString(),
      split: {
        method: "EQUAL",
        participants: [{ userId: alice.user.id }, { userId: bob.user.id }],
      },
    },
  });
  const reported = await api(`/groups/${groupId}/settlements`, bob.token, {
    method: "POST",
    body: { receiverId: alice.user.id, amountMinor: 50 },
  });
  const settlementId = reported.body.data!.settlement.id as string;
  const results = await Promise.all([
    api(`/groups/${groupId}/settlements/${settlementId}/confirm`, alice.token, {
      method: "POST",
    }),
    api(`/groups/${groupId}/settlements/${settlementId}/cancel`, alice.token, {
      method: "POST",
    }),
  ]);
  assert.deepEqual(
    results.map((result) => result.status).sort(),
    [200, 409],
  );
  const persisted = await prisma.settlement.findUniqueOrThrow({
    where: { id: settlementId },
  });
  assert.ok(persisted.status === "CONFIRMED" || persisted.status === "CANCELLED");
});

test("concurrent expense correction and confirmation preserve a valid ledger", async () => {
  const alice = await createAuthenticatedUser("Edit Alice", "edit-a@example.com");
  const bob = await createAuthenticatedUser("Edit Bob", "edit-b@example.com");
  const created = await api("/groups", alice.token, {
    method: "POST",
    body: {
      name: "Correction race",
      currency: "INR",
      icon: "group",
      memberEmails: [bob.user.email],
    },
  });
  const groupId = created.body.data!.group.id as string;
  await acceptInvite(bob, groupId);
  const expenseBody = {
    description: "Correctable expense",
    totalMinor: 100,
    payerId: alice.user.id,
    expenseDate: new Date().toISOString(),
    split: {
      method: "EQUAL",
      participants: [{ userId: alice.user.id }, { userId: bob.user.id }],
    },
  };
  const expense = await api(`/groups/${groupId}/expenses`, alice.token, {
    method: "POST",
    body: expenseBody,
  });
  assert.equal(expense.status, 201);
  const expenseId = expense.body.data!.expense.id as string;
  const reported = await api(`/groups/${groupId}/settlements`, bob.token, {
    method: "POST",
    body: { receiverId: alice.user.id, amountMinor: 50 },
  });
  const settlementId = reported.body.data!.settlement.id as string;
  const [confirmed, corrected] = await Promise.all([
    api(`/groups/${groupId}/settlements/${settlementId}/confirm`, alice.token, {
      method: "POST",
    }),
    api(`/groups/${groupId}/expenses/${expenseId}`, alice.token, {
      method: "PUT",
      body: { ...expenseBody, payerId: bob.user.id },
    }),
  ]);
  assert.equal(corrected.status, 200);
  assert.ok(confirmed.status === 200 || confirmed.status === 409);
  const ledger = await api(`/groups/${groupId}/settlements`, alice.token);
  const balances = ledger.body.data!.balances as Array<{ userId: string; netMinor: string }>;
  assert.equal(balances.reduce((sum, balance) => sum + BigInt(balance.netMinor), 0n), 0n);
  assert.deepEqual(
    Object.fromEntries(balances.map((balance) => [balance.userId, balance.netMinor])),
    confirmed.status === 200
      ? { [alice.user.id]: "-100", [bob.user.id]: "100" }
      : { [alice.user.id]: "-50", [bob.user.id]: "50" },
  );
  assert.deepEqual(ledger.body.data!.suggestions, [{
    groupId,
    currency: "INR",
    senderId: alice.user.id,
    receiverId: bob.user.id,
    amountMinor: confirmed.status === 200 ? "100" : "50",
  }]);
});

test("separate group ledgers never combine different currencies", async () => {
  const alice = await createAuthenticatedUser("Currency Alice", "currency-a@example.com");
  const bob = await createAuthenticatedUser("Currency Bob", "currency-b@example.com");
  for (const currency of ["INR", "USD"] as const) {
    const created = await api("/groups", alice.token, {
      method: "POST",
      body: {
        name: `${currency} group`,
        currency,
        icon: "group",
        memberEmails: [bob.user.email],
      },
    });
    const groupId = created.body.data!.group.id as string;
    await acceptInvite(bob, groupId);
    await api(`/groups/${groupId}/expenses`, alice.token, {
      method: "POST",
      body: {
        description: `${currency} expense`,
        totalMinor: 100,
        payerId: alice.user.id,
        expenseDate: new Date().toISOString(),
        split: {
          method: "EQUAL",
          participants: [{ userId: alice.user.id }, { userId: bob.user.id }],
        },
      },
    });
    const ledger = await api(`/groups/${groupId}/settlements`, alice.token);
    assert.equal(ledger.body.data!.currency, currency);
    assert.ok(
      (ledger.body.data!.suggestions as Array<{ currency: string }>).every(
        (suggestion) => suggestion.currency === currency,
      ),
    );
  }
});

test("corrupted persisted shares produce a visible ledger error", async () => {
  const alice = await createAuthenticatedUser("Audit Alice", "audit-a@example.com");
  const created = await api("/groups", alice.token, {
    method: "POST",
    body: { name: "Audit group", currency: "INR", icon: "group" },
  });
  const groupId = created.body.data!.group.id as string;
  const expense = await api(`/groups/${groupId}/expenses`, alice.token, {
    method: "POST",
    body: {
      description: "Audited expense",
      totalMinor: 100,
      payerId: alice.user.id,
      expenseDate: new Date().toISOString(),
      split: { method: "EQUAL", participants: [{ userId: alice.user.id }] },
    },
  });
  assert.equal(expense.status, 201);
  await prisma.expenseShare.updateMany({
    where: { expenseId: expense.body.data!.expense.id as string },
    data: { owedMinor: 99n },
  });
  const response = await api(`/groups/${groupId}/settlements`, alice.token);
  assert.equal(response.status, 500);
  assert.equal(response.body.code, "STORED_TOTAL_MISMATCH");
  assert.equal(response.body.data, null);
});

test("member removal cannot race an expense into an invalid ledger", async () => {
  const owner = await createAuthenticatedUser("Race Owner", "member-race-owner@example.com");
  const member = await createAuthenticatedUser("Race Member", "member-race-member@example.com");
  const created = await api("/groups", owner.token, {
    method: "POST",
    body: {
      name: "Membership race",
      currency: "INR",
      icon: "group",
      memberEmails: [member.user.email],
    },
  });
  const groupId = created.body.data!.group.id as string;
  await acceptInvite(member, groupId);
  const [expense, removal] = await Promise.all([
    api(`/groups/${groupId}/expenses`, owner.token, {
      method: "POST",
      body: {
        description: "Concurrent purchase",
        totalMinor: 100,
        payerId: owner.user.id,
        expenseDate: new Date().toISOString(),
        split: {
          method: "EQUAL",
          participants: [{ userId: owner.user.id }, { userId: member.user.id }],
        },
      },
    }),
    api(`/groups/${groupId}/members/${member.user.id}`, owner.token, {
      method: "DELETE",
    }),
  ]);
  assert.ok(
    (expense.status === 201 && removal.status === 409) ||
    (expense.status === 400 && removal.status === 200),
    `unexpected race result: expense ${expense.status}, removal ${removal.status}`,
  );
  const group = await api(`/groups/${groupId}`, owner.token);
  assert.equal(group.status, 200);
  assert.equal(
    (group.body.data!.group.balances as Array<{ netMinor: string }>).reduce(
      (sum, balance) => sum + BigInt(balance.netMinor),
      0n,
    ),
    0n,
  );
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await prisma.$disconnect();
});

async function createAuthenticatedUser(name: string, email: string) {
  const user = await prisma.user.create({ data: { name, email } });
  const session = createSessionToken();
  await prisma.authSession.create({
    data: {
      userId: user.id,
      familyId: randomUUID(),
      tokenHash: session.tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const persisted = await prisma.authSession.findUniqueOrThrow({
    where: { tokenHash: session.tokenHash },
  });
  return { user, token: createAccessToken(user.id, persisted.id).accessToken };
}

async function acceptInvite(
  invitee: Awaited<ReturnType<typeof createAuthenticatedUser>>,
  groupId: string,
) {
  const invitation = await prisma.groupInvitation.findFirstOrThrow({
    where: { groupId, email: invitee.user.email, status: "PENDING" },
  });
  const response = await api(
    `/groups/invitations/${invitation.id}/accept`,
    invitee.token,
    { method: "POST" },
  );
  assert.equal(response.status, 200);
}

async function api(
  path: string,
  token: string | null,
  options: { method?: string; body?: unknown } = {},
) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      accept: "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return {
    status: response.status,
    body: (await response.json()) as {
      success: boolean;
      code?: string;
      data: Record<string, any> | null;
    },
  };
}

test("JWT login, rotation, reuse detection, logout, and persistence work", async () => {
  const registration = await api("/auth/register", null, {
    method: "POST",
    body: {
      name: "JWT User",
      email: "jwt@example.com",
      password: "password1",
    },
  });
  assert.equal(registration.status, 201);
  const first = registration.body.data!;
  assert.equal((first.accessToken as string).split(".").length, 3);
  assert.match(first.refreshToken as string, /^sur_/);

  const me = await api("/auth/me", first.accessToken as string);
  assert.equal(me.status, 200);
  assert.equal(me.body.data!.user.email, "jwt@example.com");

  const rotated = await api("/auth/refresh", null, {
    method: "POST",
    body: { refreshToken: first.refreshToken },
  });
  assert.equal(rotated.status, 200);
  assert.notEqual(rotated.body.data!.refreshToken, first.refreshToken);

  const oldAccess = await api("/auth/me", first.accessToken as string);
  assert.equal(oldAccess.status, 401);
  assert.equal(oldAccess.body.code, "SESSION_REVOKED");

  const reused = await api("/auth/refresh", null, {
    method: "POST",
    body: { refreshToken: first.refreshToken },
  });
  assert.equal(reused.status, 401);
  assert.equal(reused.body.code, "REFRESH_TOKEN_REUSED");

  const familyRevoked = await api("/auth/refresh", null, {
    method: "POST",
    body: { refreshToken: rotated.body.data!.refreshToken },
  });
  assert.equal(familyRevoked.status, 401);

  const duplicate = await api("/auth/register", null, {
    method: "POST",
    body: {
      name: "JWT User",
      email: "jwt@example.com",
      password: "password1",
    },
  });
  assert.equal(duplicate.status, 409);

  const invalidLogin = await api("/auth/login", null, {
    method: "POST",
    body: { email: "jwt@example.com", password: "wrong-password" },
  });
  assert.equal(invalidLogin.status, 401);

  const login = await api("/auth/login", null, {
    method: "POST",
    body: { email: "jwt@example.com", password: "password1" },
  });
  assert.equal(login.status, 200);
  const logout = await api("/auth/logout", null, {
    method: "POST",
    body: { refreshToken: login.body.data!.refreshToken },
  });
  assert.equal(logout.status, 200);
  const loggedOutAccess = await api(
    "/auth/me",
    login.body.data!.accessToken as string,
  );
  assert.equal(loggedOutAccess.status, 401);
});

test("concurrent refresh permits one rotation and revokes the token family", async () => {
  const registration = await api("/auth/register", null, {
    method: "POST",
    body: {
      name: "Concurrent User",
      email: "concurrent@example.com",
      password: "password1",
    },
  });
  const refreshToken = registration.body.data!.refreshToken;
  const responses = await Promise.all([
    api("/auth/refresh", null, { method: "POST", body: { refreshToken } }),
    api("/auth/refresh", null, { method: "POST", body: { refreshToken } }),
  ]);
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [200, 401],
  );
  const winner = responses.find((response) => response.status === 200)!;
  const afterReuseDetection = await api("/auth/refresh", null, {
    method: "POST",
    body: { refreshToken: winner.body.data!.refreshToken },
  });
  assert.equal(afterReuseDetection.status, 401);
});

test("all split methods persist atomically and balances remain exact", async () => {
  const alice = await createAuthenticatedUser("Alice", "alice@example.com");
  const bob = await createAuthenticatedUser("Bob", "bob@example.com");
  const charlie = await createAuthenticatedUser("Charlie", "charlie@example.com");

  const createdGroup = await api("/groups", alice.token, {
    method: "POST",
    body: {
      name: "Integration Group",
      icon: "travel",
      currency: "INR",
      memberEmails: [bob.user.email, charlie.user.email],
    },
  });
  assert.equal(createdGroup.status, 201);
  const groupId = createdGroup.body.data!.group.id as string;
  await acceptInvite(bob, groupId);
  await acceptInvite(charlie, groupId);
  const now = new Date().toISOString();

  const cases = [
    {
      description: "Equal",
      totalMinor: 100,
      payerId: alice.user.id,
      split: {
        method: "EQUAL",
        participants: [alice.user, bob.user, charlie.user].map((user) => ({
          userId: user.id,
        })),
      },
      expected: [33, 33, 34],
    },
    {
      description: "Exact",
      totalMinor: 100,
      payerId: bob.user.id,
      split: {
        method: "EXACT",
        participants: [
          { userId: alice.user.id, amountMinor: 20 },
          { userId: bob.user.id, amountMinor: 30 },
          { userId: charlie.user.id, amountMinor: 50 },
        ],
      },
      expected: [20, 30, 50],
    },
    {
      description: "Percentage",
      totalMinor: 101,
      payerId: charlie.user.id,
      split: {
        method: "PERCENTAGE",
        participants: [
          { userId: alice.user.id, percentageBasisPoints: 5_000 },
          { userId: bob.user.id, percentageBasisPoints: 5_000 },
        ],
      },
      expected: [50, 51],
    },
    {
      description: "Shares",
      totalMinor: 10,
      payerId: alice.user.id,
      split: {
        method: "SHARES",
        participants: [
          { userId: alice.user.id, shares: 1 },
          { userId: bob.user.id, shares: 2 },
          { userId: charlie.user.id, shares: 3 },
        ],
      },
      expected: [2, 3, 5],
    },
  ] as const;

  for (const expenseCase of cases) {
    const result = await api(`/groups/${groupId}/expenses`, alice.token, {
      method: "POST",
      body: { ...expenseCase, expenseDate: now, expected: undefined },
    });
    assert.equal(result.status, 201, expenseCase.description);
    const shares = result.body.data!.expense.shares as Array<{
      owedMinor: string;
    }>;
    assert.deepEqual(
      shares.map((share) => Number(share.owedMinor)).sort((a, b) => a - b),
      expenseCase.expected,
    );
    assert.equal(
      shares.reduce((sum, share) => sum + BigInt(share.owedMinor), 0n),
      BigInt(expenseCase.totalMinor),
    );
  }

  const persisted = await prisma.groupExpense.findMany({
    where: { groupId },
    include: { shares: true },
  });
  assert.equal(persisted.length, 4);
  for (const expense of persisted) {
    assert.equal(
      expense.shares.reduce((sum, share) => sum + share.owedMinor, 0n),
      expense.totalMinor,
    );
  }

  const groupResult = await api(`/groups/${groupId}`, alice.token);
  assert.equal(groupResult.status, 200);
  assert.equal(groupResult.body.data!.group.totalExpensesMinor, "311");
  const balances = groupResult.body.data!.group.balances as Array<{
    netMinor: string;
  }>;
  assert.equal(
    balances.reduce((sum, balance) => sum + BigInt(balance.netMinor), 0n),
    0n,
  );
});

test("invalid financial inputs never leave partial expense records", async () => {
  const alice = await createAuthenticatedUser("Alice", "alice@example.com");
  const bob = await createAuthenticatedUser("Bob", "bob@example.com");
  const outsider = await createAuthenticatedUser("Outside", "outside@example.com");
  const groupResult = await api("/groups", alice.token, {
    method: "POST",
    body: {
      name: "Safe Group",
      memberEmails: [bob.user.email],
      currency: "INR",
      icon: "home",
    },
  });
  const groupId = groupResult.body.data!.group.id as string;
  await acceptInvite(bob, groupId);
  const baseExpense = {
    description: "Invalid",
    totalMinor: 100,
    payerId: alice.user.id,
    expenseDate: new Date().toISOString(),
  };

  const invalidCases = [
    {
      code: "PERCENTAGE_TOTAL_MISMATCH",
      split: {
        method: "PERCENTAGE",
        participants: [
          { userId: alice.user.id, percentageBasisPoints: 4_999 },
          { userId: bob.user.id, percentageBasisPoints: 5_000 },
        ],
      },
    },
    {
      code: "EXACT_TOTAL_MISMATCH",
      split: {
        method: "EXACT",
        participants: [
          { userId: alice.user.id, amountMinor: 40 },
          { userId: bob.user.id, amountMinor: 59 },
        ],
      },
    },
    {
      code: "DUPLICATE_PARTICIPANT",
      split: {
        method: "EQUAL",
        participants: [
          { userId: alice.user.id },
          { userId: alice.user.id },
        ],
      },
    },
  ];

  for (const invalidCase of invalidCases) {
    const response = await api(`/groups/${groupId}/expenses`, alice.token, {
      method: "POST",
      body: { ...baseExpense, split: invalidCase.split },
    });
    assert.equal(response.status, 400);
    assert.equal(response.body.code, invalidCase.code);
  }

  const outsiderResponse = await api(`/groups/${groupId}/expenses`, alice.token, {
    method: "POST",
    body: {
      ...baseExpense,
      payerId: outsider.user.id,
      split: {
        method: "EQUAL",
        participants: [{ userId: alice.user.id }],
      },
    },
  });
  assert.equal(outsiderResponse.status, 400);
  assert.equal(outsiderResponse.body.code, "PAYER_NOT_GROUP_MEMBER");

  const outsiderParticipantResponse = await api(
    `/groups/${groupId}/expenses`,
    alice.token,
    {
      method: "POST",
      body: {
        ...baseExpense,
        split: {
          method: "EQUAL",
          participants: [
            { userId: alice.user.id },
            { userId: outsider.user.id },
          ],
        },
      },
    },
  );
  assert.equal(outsiderParticipantResponse.status, 400);
  assert.equal(
    outsiderParticipantResponse.body.code,
    "PARTICIPANT_NOT_GROUP_MEMBER",
  );
  assert.equal(await prisma.groupExpense.count({ where: { groupId } }), 0);
  assert.equal(await prisma.expenseShare.count(), 0);
});

test("updates replace shares, deletes remove them, and group access is isolated", async () => {
  const alice = await createAuthenticatedUser("Alice", "alice@example.com");
  const bob = await createAuthenticatedUser("Bob", "bob@example.com");
  const groupResult = await api("/groups", alice.token, {
    method: "POST",
    body: {
      name: "Editable",
      memberEmails: [bob.user.email],
      currency: "INR",
      icon: "group",
    },
  });
  const groupId = groupResult.body.data!.group.id as string;
  await acceptInvite(bob, groupId);
  const created = await api(`/groups/${groupId}/expenses`, alice.token, {
    method: "POST",
    body: {
      description: "Before",
      totalMinor: 101,
      payerId: alice.user.id,
      expenseDate: new Date().toISOString(),
      split: {
        method: "EQUAL",
        participants: [{ userId: alice.user.id }, { userId: bob.user.id }],
      },
    },
  });
  const expenseId = created.body.data!.expense.id as string;

  const updated = await api(
    `/groups/${groupId}/expenses/${expenseId}`,
    alice.token,
    {
      method: "PUT",
      body: {
        description: "After",
        totalMinor: 90,
        payerId: bob.user.id,
        expenseDate: new Date().toISOString(),
        split: {
          method: "EXACT",
          participants: [
            { userId: alice.user.id, amountMinor: 30 },
            { userId: bob.user.id, amountMinor: 60 },
          ],
        },
      },
    },
  );
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data!.expense.description, "After");
  assert.equal(await prisma.expenseShare.count({ where: { expenseId } }), 2);

  const afterUpdate = await api(`/groups/${groupId}`, alice.token);
  assert.equal(afterUpdate.body.data!.group.totalExpensesMinor, "90");
  const updatedBalances = afterUpdate.body.data!.group.balances as Array<{
    userId: string;
    paidMinor: string;
    owedMinor: string;
    netMinor: string;
  }>;
  assert.deepEqual(
    Object.fromEntries(
      updatedBalances.map((balance) => [balance.userId, balance.netMinor]),
    ),
    { [alice.user.id]: "-30", [bob.user.id]: "30" },
  );
  assert.equal(
    updatedBalances.reduce(
      (sum, balance) => sum + BigInt(balance.netMinor),
      0n,
    ),
    0n,
  );

  const privateGroup = await api("/groups", bob.token, {
    method: "POST",
    body: { name: "Bob only", currency: "INR", icon: "group" },
  });
  const privateGroupId = privateGroup.body.data!.group.id as string;
  const denied = await api(`/groups/${privateGroupId}`, alice.token);
  assert.equal(denied.status, 404);

  const deleted = await api(
    `/groups/${groupId}/expenses/${expenseId}`,
    alice.token,
    { method: "DELETE" },
  );
  assert.equal(deleted.status, 200);
  assert.equal(await prisma.groupExpense.count({ where: { id: expenseId } }), 0);
  assert.equal(await prisma.expenseShare.count({ where: { expenseId } }), 0);

  const afterDelete = await api(`/groups/${groupId}`, alice.token);
  assert.equal(afterDelete.body.data!.group.totalExpensesMinor, "0");
  assert.ok(
    (afterDelete.body.data!.group.balances as Array<{ netMinor: string }>).every(
      (balance) => balance.netMinor === "0",
    ),
  );
});

test("group ownership, invitations, membership safety, settings, archive, leave, and delete are enforced", async () => {
  const owner = await createAuthenticatedUser("Owner", "owner@example.com");
  const member = await createAuthenticatedUser("Member", "member@example.com");
  const third = await createAuthenticatedUser("Third", "third@example.com");

  const created = await api("/groups", owner.token, {
    method: "POST",
    body: { name: "Project team", icon: "work", currency: "INR", memberEmails: [member.user.email] },
  });
  assert.equal(created.status, 201);
  const groupId = created.body.data!.group.id as string;
  assert.equal(created.body.data!.group.memberCount, 1);
  assert.equal((created.body.data!.group.members as any[])[0].role, "OWNER");

  assert.equal((await api(`/groups/${groupId}`, member.token)).status, 404);
  const incoming = await api("/groups/invitations/incoming", member.token);
  assert.equal((incoming.body.data!.invitations as any[]).length, 1);
  await acceptInvite(member, groupId);
  assert.equal((await api(`/groups/${groupId}`, member.token)).status, 200);

  const duplicate = await api(`/groups/${groupId}/invitations`, owner.token, {
    method: "POST", body: { email: member.user.email },
  });
  assert.equal(duplicate.status, 409);
  const unauthorized = await api(`/groups/${groupId}/invitations`, member.token, {
    method: "POST", body: { email: third.user.email },
  });
  assert.equal(unauthorized.status, 403);

  const inviteThird = await api(`/groups/${groupId}/invitations`, owner.token, {
    method: "POST", body: { email: third.user.email },
  });
  assert.equal(inviteThird.status, 201);
  const invitationId = inviteThird.body.data!.invitation.id as string;
  assert.equal((await api(`/groups/${groupId}/invitations/${invitationId}`, owner.token, { method: "DELETE" })).status, 200);
  assert.equal((await api(`/groups/invitations/${invitationId}/accept`, third.token, { method: "POST" })).status, 404);

  const updated = await api(`/groups/${groupId}`, owner.token, {
    method: "PATCH", body: { name: "Project launch", icon: "celebration", description: "Shared launch costs" },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data!.group.description, "Shared launch costs");
  assert.equal((await api(`/groups/${groupId}`, member.token, { method: "PATCH", body: { name: "Hijacked" } })).status, 403);

  await api(`/groups/${groupId}/expenses`, owner.token, {
    method: "POST",
    body: { description: "Dinner", totalMinor: 100, payerId: owner.user.id,
      expenseDate: new Date().toISOString(), split: { method: "EQUAL",
        participants: [{ userId: owner.user.id }, { userId: member.user.id }] } },
  });
  const removeInDebt = await api(`/groups/${groupId}/members/${member.user.id}`, owner.token, { method: "DELETE" });
  assert.equal(removeInDebt.status, 409);
  assert.equal(removeInDebt.body.code, "MEMBER_BALANCE_NOT_SETTLED");
  const leaveInDebt = await api(`/groups/${groupId}/leave`, member.token, { method: "POST" });
  assert.equal(leaveInDebt.status, 409);

  const unsafeDelete = await api(`/groups/${groupId}`, owner.token, { method: "DELETE" });
  assert.equal(unsafeDelete.status, 409);
  assert.equal(unsafeDelete.body.code, "GROUP_HAS_FINANCIAL_HISTORY");
  assert.equal((await api(`/groups/${groupId}/archive`, owner.token, { method: "POST" })).status, 200);
  assert.equal((await api(`/groups/${groupId}/expenses`, owner.token, {
    method: "POST", body: { description: "Blocked", totalMinor: 1, payerId: owner.user.id,
      expenseDate: new Date().toISOString(), split: { method: "EQUAL", participants: [{ userId: owner.user.id }] } },
  })).status, 409);

  const leaveGroupResult = await api("/groups", owner.token, {
    method: "POST", body: { name: "Leave test", icon: "group", currency: "INR", memberEmails: [member.user.email] },
  });
  const leaveGroupId = leaveGroupResult.body.data!.group.id as string;
  await acceptInvite(member, leaveGroupId);
  assert.equal((await api(`/groups/${leaveGroupId}/leave`, member.token, { method: "POST" })).status, 200);
  assert.equal((await api(`/groups/${leaveGroupId}`, member.token)).status, 404);

  const empty = await api("/groups", owner.token, {
    method: "POST", body: { name: "Temporary", icon: "group", currency: "INR" },
  });
  const emptyId = empty.body.data!.group.id as string;
  assert.equal((await api(`/groups/${emptyId}`, owner.token, { method: "DELETE" })).status, 200);
  assert.equal(await prisma.group.count({ where: { id: emptyId } }), 0);
});

test("production expense flow is idempotent, versioned, isolated, and exact for Flatmates", async () => {
  const memberA = await createAuthenticatedUser("Member A", "a@flatmates.test");
  const memberB = await createAuthenticatedUser("Member B", "b@flatmates.test");
  const memberC = await createAuthenticatedUser("Member C", "c@flatmates.test");
  const outsider = await createAuthenticatedUser("Outsider", "outside@flatmates.test");
  const createdGroup = await api("/groups", memberA.token, {
    method: "POST",
    body: { name: "Flatmates", icon: "home", currency: "INR", memberEmails: [memberB.user.email, memberC.user.email] },
  });
  const groupId = createdGroup.body.data!.group.id as string;
  await acceptInvite(memberB, groupId);
  await acceptInvite(memberC, groupId);

  const requestId = "11111111-1111-4111-8111-111111111111";
  const expenseBody = {
    description: "Groceries",
    category: "food",
    notes: "Weekly vegetables and staples",
    totalMinor: 120_000,
    payerId: memberA.user.id,
    requestId,
    expenseDate: new Date().toISOString(),
    split: { method: "EQUAL", participants: [memberA, memberB, memberC].map(({ user }) => ({ userId: user.id })) },
  };
  const first = await api(`/groups/${groupId}/expenses`, memberA.token, { method: "POST", body: expenseBody });
  const duplicate = await api(`/groups/${groupId}/expenses`, memberA.token, { method: "POST", body: expenseBody });
  assert.equal(first.status, 201);
  assert.equal(duplicate.status, 201);
  assert.equal(first.body.data!.expense.id, duplicate.body.data!.expense.id);
  assert.equal(await prisma.groupExpense.count({ where: { groupId } }), 1);
  const reusedForDifferentPayload = await api(`/groups/${groupId}/expenses`, memberA.token, {
    method: "POST", body: { ...expenseBody, description: "Different purchase" },
  });
  assert.equal(reusedForDifferentPayload.status, 409);
  assert.equal(reusedForDifferentPayload.body.code, "IDEMPOTENCY_KEY_REUSED");

  const expense = first.body.data!.expense;
  assert.equal(expense.category, "food");
  assert.equal(expense.notes, "Weekly vegetables and staples");
  assert.deepEqual((expense.shares as any[]).map((share) => share.owedMinor), ["40000", "40000", "40000"]);
  assert.equal((expense.payers as any[])[0].paidMinor, "120000");

  for (const account of [memberA, memberB, memberC]) {
    const visible = await api(`/groups/${groupId}/expenses/${expense.id}`, account.token);
    assert.equal(visible.status, 200);
  }
  assert.equal((await api(`/groups/${groupId}/expenses/${expense.id}`, outsider.token)).status, 404);

  const group = await api(`/groups/${groupId}`, memberA.token);
  const balances = Object.fromEntries((group.body.data!.group.balances as any[]).map((item) => [item.userId, item.netMinor]));
  assert.deepEqual(balances, {
    [memberA.user.id]: "80000",
    [memberB.user.id]: "-40000",
    [memberC.user.id]: "-40000",
  });

  const updateBody = {
    ...expenseBody,
    requestId: undefined,
    expectedUpdatedAt: expense.updatedAt,
    description: "Groceries and cleaning supplies",
  };
  const [winner, conflict] = await Promise.all([
    api(`/groups/${groupId}/expenses/${expense.id}`, memberA.token, { method: "PUT", body: updateBody }),
    api(`/groups/${groupId}/expenses/${expense.id}`, memberA.token, { method: "PUT", body: updateBody }),
  ]);
  assert.deepEqual([winner.status, conflict.status].sort(), [200, 409]);
  const details = await api(`/groups/${groupId}/expenses/${expense.id}`, memberA.token);
  assert.equal(details.body.data!.expense.version, 2);
  assert.equal((details.body.data!.expense.revisions as any[]).length, 1);
});
