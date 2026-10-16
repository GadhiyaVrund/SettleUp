import crypto from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { authConfig } from "../config/auth.js";

export type AccessTokenPayload = JwtPayload & {
  sub: string;
  type: "access";
  email?: string;
};

export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export const parseDurationToMs = (value: string): number => {
  const trimmed = value.trim();

  if (!trimmed) {
    throw new Error("JWT duration cannot be empty.");
  }

  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }

  const match = /^([0-9]+)(ms|s|m|h|d|w)$/i.exec(trimmed);

  if (!match) {
    throw new Error(`Unsupported JWT duration format: ${value}`);
  }

  const amount = Number(match[1]);
  const rawUnit = match[2];

  if (!rawUnit) {
    throw new Error(`Unsupported JWT duration format: ${value}`);
  }

  const unit = rawUnit.toLowerCase();

  const multipliers: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
    w: 7 * 24 * 60 * 60 * 1000,
  };

  const multiplier = multipliers[unit];

  if (!multiplier) {
    throw new Error(`Unsupported JWT duration format: ${value}`);
  }

  return amount * multiplier;
};

export const generateAccessToken = (userId: string, email: string): string => {
  return jwt.sign(
    { sub: userId, type: "access", email },
    authConfig.accessTokenSecret,
    {
      algorithm: authConfig.accessTokenAlgorithm as jwt.Algorithm,
      expiresIn: authConfig.accessTokenTtl as string,
    } as jwt.SignOptions,
  );
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const payload = jwt.verify(token, authConfig.accessTokenSecret, {
    algorithms: [authConfig.accessTokenAlgorithm],
  }) as JwtPayload & { sub?: string; type?: string };

  if (!payload || typeof payload !== "object") {
    throw new Error("Malformed token payload.");
  }

  if (!payload.sub || !payload.type || payload.type !== "access") {
    throw new Error("Token claims are invalid.");
  }

  return payload as AccessTokenPayload;
};

export const generateRefreshToken = (): string => crypto.randomBytes(32).toString("hex");

export const hashRefreshToken = (refreshToken: string): string =>
  crypto.createHash("sha256").update(refreshToken).digest("hex");

export const getRefreshTokenExpiry = (): Date =>
  new Date(Date.now() + parseDurationToMs(authConfig.refreshTokenTtl));
