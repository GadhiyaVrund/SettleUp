import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import {
  AccessTokenError,
  createAccessToken,
  verifyAccessToken,
} from "../src/utils/jwt.js";

process.env.JWT_ACCESS_SECRET = "test-secret-that-is-at-least-thirty-two-characters";
process.env.JWT_ISSUER = "settleup-test";
process.env.JWT_AUDIENCE = "settleup-test-client";

test("access JWTs verify signature, issuer, audience, subject, and session", () => {
  const { accessToken } = createAccessToken("user_1", "session_1");
  assert.equal(accessToken.split(".").length, 3);
  assert.deepEqual(verifyAccessToken(accessToken), {
    sub: "user_1",
    sid: "session_1",
    type: "access",
  });
});

test("tampered JWT signatures are rejected", () => {
  const { accessToken } = createAccessToken("user_1", "session_1");
  const tampered = `${accessToken.slice(0, -1)}${accessToken.endsWith("a") ? "b" : "a"}`;
  assert.throws(
    () => verifyAccessToken(tampered),
    (error: unknown) =>
      error instanceof AccessTokenError &&
      error.code === "INVALID_ACCESS_TOKEN",
  );
});

test("expired access JWTs are rejected with a stable code", () => {
  const expired = jwt.sign(
    { sid: "session_1", type: "access" },
    process.env.JWT_ACCESS_SECRET!,
    {
      algorithm: "HS256",
      audience: "settleup-test-client",
      issuer: "settleup-test",
      subject: "user_1",
      expiresIn: -1,
    },
  );
  assert.throws(
    () => verifyAccessToken(expired),
    (error: unknown) =>
      error instanceof AccessTokenError &&
      error.code === "ACCESS_TOKEN_EXPIRED",
  );
});
