import assert from "node:assert/strict";
import test from "node:test";
import { addOccurrence, budgetStatus, cashFlowMinor, utcMonthBounds } from "../src/domain/personal-tracker.js";
import { transactionInput, transactionPatch, listTransactionsQuery, budgetInput } from "../src/validation/personal-tracker.schemas.js";

test("personal cash flow uses exact minor units and keeps income minus expense explicit", () => {
  assert.equal(cashFlowMinor(12_345_678_901_234n, 8_901_234_567_890n), 3_444_444_333_344n);
});

test("UTC month boundaries are start-inclusive and end-exclusive, including year rollover", () => {
  const { start, end } = utcMonthBounds("2026-12");
  assert.equal(start.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(end.toISOString(), "2027-01-01T00:00:00.000Z");
});

test("monthly and yearly recurrence clamp month ends deterministically", () => {
  assert.equal(addOccurrence(new Date("2024-01-31T09:15:00.000Z"), "MONTHLY").toISOString(), "2024-02-29T09:15:00.000Z");
  assert.equal(addOccurrence(new Date("2024-02-29T09:15:00.000Z"), "YEARLY").toISOString(), "2025-02-28T09:15:00.000Z");
  assert.equal(addOccurrence(new Date("2026-10-12T09:15:00.000Z"), "WEEKLY").toISOString(), "2026-10-19T09:15:00.000Z");
});

test("budget presentation thresholds are stable and exact at 75 and 100 percent", () => {
  assert.equal(budgetStatus(74n, 100n), "WITHIN");
  assert.equal(budgetStatus(75n, 100n), "APPROACHING");
  assert.equal(budgetStatus(100n, 100n), "EXHAUSTED");
  assert.equal(budgetStatus(101n, 100n), "OVER");
});

test("personal transaction API accepts exact minor-unit strings and rejects client ownership fields", () => {
  const valid = transactionInput.parse({ kind: "EXPENSE", amountMinor: "8999999999999999", currency: "inr",
    title: "Café ✨", occurredAt: "2026-10-12T08:00:00.000Z", tags: [] });
  assert.equal(valid.currency, "INR");
  assert.equal(valid.amountMinor, "8999999999999999");
  assert.equal(transactionInput.safeParse({ ...valid, userId: "someone-else" }).success, false);
  assert.equal(transactionInput.safeParse({ ...valid, amountMinor: "0" }).success, false);
  assert.equal(transactionInput.safeParse({ ...valid, amountMinor: "9000000000000001" }).success, false);
  assert.equal(transactionPatch.safeParse({}).success, false);
});

test("transaction range filters require valid exclusive date ordering and pagination is capped", () => {
  assert.equal(listTransactionsQuery.safeParse({ page: "1", pageSize: "101" }).success, false);
  assert.equal(listTransactionsQuery.safeParse({ from: "2026-10-13T00:00:00.000Z", to: "2026-10-12T00:00:00.000Z" }).success, false);
  assert.equal(budgetInput.safeParse({ amountMinor: "1000", currency: "INR", startDate: "2026-10-01T00:00:00.000Z", endDate: "2026-10-01T00:00:00.000Z" }).success, false);
});
