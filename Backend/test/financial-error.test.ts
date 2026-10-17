import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { FinancialInvariantError } from "../src/domain/financial.js";
import errorMiddleware from "../src/middleware/error.middleware.js";

test("corrupted ledgers return a stable API error instead of a false balance", () => {
  let status = 0;
  let body: Record<string, unknown> | undefined;
  const response = {
    status(value: number) {
      status = value;
      return this;
    },
    json(value: Record<string, unknown>) {
      body = value;
      return this;
    },
  } as unknown as Response;

  errorMiddleware(
    new FinancialInvariantError("shares do not match", "STORED_TOTAL_MISMATCH"),
    {} as Request,
    response,
    () => {},
  );

  assert.equal(status, 500);
  assert.equal(body?.code, "STORED_TOTAL_MISMATCH");
  assert.equal(body?.data, null);
  assert.match(body?.message as string, /ledger is inconsistent/i);
});
