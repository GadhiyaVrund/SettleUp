import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "../src/utils/password.js";

test("password hashes are salted and verify only the original password", async () => {
  const first = await hashPassword("CorrectHorse7");
  const second = await hashPassword("CorrectHorse7");

  assert.notEqual(first, second);
  assert.equal(await verifyPassword("CorrectHorse7", first), true);
  assert.equal(await verifyPassword("incorrect", first), false);
});

test("malformed password hashes fail closed", async () => {
  assert.equal(await verifyPassword("anything", "not-a-valid-hash"), false);
});
