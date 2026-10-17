import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

export interface AccessClaims {
  sub: string;
  sid: string;
  type: "access";
}

export class AccessTokenError extends Error {
  constructor(readonly code: "ACCESS_TOKEN_EXPIRED" | "INVALID_ACCESS_TOKEN") {
    super(code);
    this.name = "AccessTokenError";
  }
}

function secret(): string {
  const value = process.env.JWT_ACCESS_SECRET;
  if (!value || value.length < 32) {
    throw new Error("JWT_ACCESS_SECRET must contain at least 32 characters");
  }
  return value;
}

function ttlSeconds(): number {
  const minutes = Number.parseInt(process.env.JWT_ACCESS_TTL_MINUTES ?? "15", 10);
  const safeMinutes = Number.isFinite(minutes) && minutes > 0 && minutes <= 60
    ? minutes
    : 15;
  return safeMinutes * 60;
}

function issuer(): string {
  return process.env.JWT_ISSUER?.trim() || "settleup-api";
}

function audience(): string {
  return process.env.JWT_AUDIENCE?.trim() || "settleup-client";
}

export function createAccessToken(userId: string, sessionId: string): {
  accessToken: string;
  accessTokenExpiresAt: Date;
} {
  const lifetime = ttlSeconds();
  const accessToken = jwt.sign(
    { sid: sessionId, type: "access" },
    secret(),
    {
      algorithm: "HS256",
      audience: audience(),
      issuer: issuer(),
      subject: userId,
      jwtid: randomUUID(),
      expiresIn: lifetime,
    },
  );
  return {
    accessToken,
    accessTokenExpiresAt: new Date(Date.now() + lifetime * 1000),
  };
}

export function verifyAccessToken(token: string): AccessClaims {
  try {
    const payload = jwt.verify(token, secret(), {
      algorithms: ["HS256"],
      audience: audience(),
      issuer: issuer(),
    });
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      typeof payload.sid !== "string" ||
      payload.type !== "access"
    ) {
      throw new AccessTokenError("INVALID_ACCESS_TOKEN");
    }
    return { sub: payload.sub, sid: payload.sid, type: "access" };
  } catch (error) {
    if (error instanceof AccessTokenError) throw error;
    if (error instanceof jwt.TokenExpiredError) {
      throw new AccessTokenError("ACCESS_TOKEN_EXPIRED");
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AccessTokenError("INVALID_ACCESS_TOKEN");
    }
    throw error;
  }
}
