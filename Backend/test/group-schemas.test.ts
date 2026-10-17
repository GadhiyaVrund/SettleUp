import assert from "node:assert/strict";
import test from "node:test";
import {
  createGroupSchema,
  expenseBodySchema,
} from "../src/validation/group.schemas.js";

const base = {
  description: "Dinner",
  totalMinor: 12_345,
  payerId: "user-a",
  expenseDate: "2026-10-10T12:00:00.000Z",
};

test("group input normalizes currency and member email addresses", () => {
  const parsed = createGroupSchema.parse({
    name: "  Goa Trip  ",
    icon: "travel",
    currency: "inr",
    memberEmails: [" FRIEND@Example.COM "],
  });
  assert.equal(parsed.name, "Goa Trip");
  assert.equal(parsed.currency, "INR");
  assert.deepEqual(parsed.memberEmails, ["friend@example.com"]);
});

test("all four expense contracts parse without decimal money", () => {
  const inputs = [
    { method: "EQUAL", participants: [{ userId: "user-a" }] },
    {
      method: "EXACT",
      participants: [{ userId: "user-a", amountMinor: 12_345 }],
    },
    {
      method: "PERCENTAGE",
      participants: [
        { userId: "user-a", percentageBasisPoints: 5_000 },
        { userId: "user-b", percentageBasisPoints: 5_000 },
      ],
    },
    {
      method: "SHARES",
      participants: [
        { userId: "user-a", shares: 1 },
        { userId: "user-b", shares: 2 },
      ],
    },
  ];
  for (const split of inputs) {
    assert.equal(expenseBodySchema.parse({ ...base, split }).split.method, split.method);
  }
});

test("expense contract rejects fractional, unsafe, and future money inputs", () => {
  const split = { method: "EQUAL", participants: [{ userId: "user-a" }] };
  assert.equal(
    expenseBodySchema.safeParse({ ...base, totalMinor: 10.5, split }).success,
    false,
  );
  assert.equal(
    expenseBodySchema.safeParse({
      ...base,
      totalMinor: Number.MAX_SAFE_INTEGER + 1,
      split,
    }).success,
    false,
  );
  assert.equal(
    expenseBodySchema.safeParse({
      ...base,
      expenseDate: "2100-01-01T00:00:00.000Z",
      split,
    }).success,
    false,
  );
});
