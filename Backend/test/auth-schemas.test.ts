import assert from "node:assert/strict";
import test from "node:test";
import {
  loginSchema,
  refreshTokenSchema,
  registerSchema,
} from "../src/validation/auth.schemas.js";

test("registration normalizes email and trims the name", () => {
  const result = registerSchema.parse({
    name: "  Hardik Bandhiya  ",
    email: "  HARDIK@EXAMPLE.COM ",
    password: "settleup7",
  });

  assert.equal(result.name, "Hardik Bandhiya");
  assert.equal(result.email, "hardik@example.com");
});

test("refresh requests require an opaque token body", () => {
  assert.equal(
    refreshTokenSchema.safeParse({ refreshToken: "sur_short" }).success,
    false,
  );
  assert.equal(
    refreshTokenSchema.safeParse({ refreshToken: `sur_${"a".repeat(43)}` })
      .success,
    true,
  );
});

test("registration rejects weak passwords and malformed email", () => {
  const result = registerSchema.safeParse({
    name: "Hardik",
    email: "not-an-email",
    password: "password",
  });

  assert.equal(result.success, false);
});

test("login accepts an existing password without applying registration rules", () => {
  const result = loginSchema.parse({
    email: "USER@EXAMPLE.COM",
    password: "legacy-password",
  });

  assert.equal(result.email, "user@example.com");
});
