import assert from "node:assert/strict";
import test from "node:test";
import {
  createSessionToken,
  extractBearerToken,
  hashSessionToken,
} from "../src/utils/sessionToken.js";

test("session tokens are random and store only a deterministic hash", () => {
  const first = createSessionToken();
  const second = createSessionToken();

  assert.match(first.token, /^sur_[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first.token, second.token);
  assert.equal(first.tokenHash, hashSessionToken(first.token));
  assert.notEqual(first.tokenHash, first.token);
});

test("bearer tokens require the complete authorization scheme", () => {
  assert.equal(extractBearerToken("Bearer ey.example"), "ey.example");
  assert.equal(extractBearerToken("bearer ey.example"), "ey.example");
  assert.equal(extractBearerToken("ey.example"), null);
  assert.equal(extractBearerToken(undefined), null);
});
