import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import test, { after, before } from "node:test";
import "dotenv/config";
import { createAccessToken } from "../src/utils/jwt.js";
import { createSessionToken } from "../src/utils/sessionToken.js";

// This file intentionally has no broad beforeEach cleanup. It is safe to run
// alone against the application database and deletes only IDs it created.
const { default: app } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
process.env.JWT_ACCESS_SECRET = "isolated-settlement-test-secret-long-enough";

let server: ReturnType<typeof app.listen>;
let baseUrl = "";
let groupId: string | undefined;
const createdUserIds: string[] = [];

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

after(async () => {
  try {
    if (groupId) {
      await prisma.group.deleteMany({ where: { id: groupId } });
    }
    if (createdUserIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await prisma.$disconnect();
  }
});

async function user(name: string) {
  const created = await prisma.user.create({
    data: { name, email: `settlement-check-${randomUUID()}@example.invalid` },
  });
  createdUserIds.push(created.id);
  const session = createSessionToken();
  const persisted = await prisma.authSession.create({
    data: {
      userId: created.id,
      familyId: randomUUID(),
      tokenHash: session.tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  return { id: created.id, email: created.email, token: createAccessToken(created.id, persisted.id).accessToken };
}

async function api(path: string, token: string, method = "GET", body?: unknown) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/json",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() as {
    code?: string;
    data?: Record<string, any>;
  } };
}

test("isolated two-person payments settle in both directions without duplicate or self-confirmed reports", async () => {
  const alice = await user("Settlement check Alice");
  const bob = await user("Settlement check Bob");
  const createdGroup = await api("/groups", alice.token, "POST", {
    name: "Isolated settlement check",
    icon: "group",
    currency: "INR",
    memberEmails: [bob.email],
  });
  assert.equal(createdGroup.status, 201);
  groupId = createdGroup.body.data!.group.id as string;
  const invitation = await prisma.groupInvitation.findFirstOrThrow({
    where: { groupId, email: bob.email, status: "PENDING" },
  });
  assert.equal((await api(`/groups/invitations/${invitation.id}/accept`, bob.token, "POST")).status, 200);

  async function addExpense(payer: typeof alice) {
    const created = await api(`/groups/${groupId}/expenses`, payer.token, "POST", {
      description: "Two-person settlement check",
      totalMinor: 100,
      payerId: payer.id,
      expenseDate: new Date().toISOString(),
      split: { method: "EQUAL", participants: [{ userId: alice.id }, { userId: bob.id }] },
    });
    assert.equal(created.status, 201);
  }

  async function pay(sender: typeof alice, receiver: typeof alice) {
    const plan = await api(`/groups/${groupId}/settlements`, sender.token);
    assert.equal(plan.status, 200);
    assert.deepEqual(plan.body.data!.suggestions, [{
      groupId,
      currency: "INR",
      senderId: sender.id,
      receiverId: receiver.id,
      amountMinor: "50",
    }]);
    const reported = await api(`/groups/${groupId}/settlements`, sender.token, "POST", {
      receiverId: receiver.id,
      amountMinor: 50,
    });
    assert.equal(reported.status, 201);
    const settlementId = reported.body.data!.settlement.id as string;
    const duplicate = await api(`/groups/${groupId}/settlements`, sender.token, "POST", {
      receiverId: receiver.id,
      amountMinor: 50,
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.code, "SETTLEMENT_ALREADY_PENDING");
    const before = await api(`/groups/${groupId}/settlements`, sender.token);
    assert.equal(before.body.data!.summary.totalOutstandingMinor, "50");
    assert.equal((await api(`/groups/${groupId}/settlements/${settlementId}/confirm`, sender.token, "POST")).status, 403);
    assert.equal((await api(`/groups/${groupId}/settlements/${settlementId}/confirm`, receiver.token, "POST")).status, 200);
    const after = await api(`/groups/${groupId}/settlements`, sender.token);
    assert.deepEqual(after.body.data!.suggestions, []);
    assert.equal(after.body.data!.summary.totalOutstandingMinor, "0");
    assert.ok((after.body.data!.balances as Array<{ netMinor: string }>).every((balance) => balance.netMinor === "0"));
  }

  await addExpense(alice);
  await pay(bob, alice);
  await addExpense(bob);
  await pay(alice, bob);
});
