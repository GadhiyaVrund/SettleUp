import { createHash, randomBytes } from "node:crypto";

const TOKEN_PREFIX = "sur_";

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function createRefreshToken(): {
  token: string;
  tokenHash: string;
} {
  const token = TOKEN_PREFIX + randomBytes(32).toString("base64url");
  return { token, tokenHash: hashSessionToken(token) };
}

export const createSessionToken = createRefreshToken;

export function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}
