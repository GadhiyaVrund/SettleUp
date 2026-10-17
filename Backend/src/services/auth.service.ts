import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../types/auth.js";
import ApiError from "../utils/apiError.js";
import { createAccessToken } from "../utils/jwt.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import {
  createRefreshToken,
  hashSessionToken,
} from "../utils/sessionToken.js";
import type { LoginInput, RegisterInput } from "../validation/auth.schemas.js";

export interface AuthResult {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  user: AuthUser;
}

const refreshLocks = new Map<string, Promise<void>>();

async function withRefreshLock<T>(
  tokenHash: string,
  action: () => Promise<T>,
): Promise<T> {
  const previous = refreshLocks.get(tokenHash) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chain = previous.then(() => gate);
  refreshLocks.set(tokenHash, chain);
  await previous;
  try {
    return await action();
  } finally {
    release();
    if (refreshLocks.get(tokenHash) === chain) refreshLocks.delete(tokenHash);
  }
}

function refreshTtlDays(): number {
  const configured = Number.parseInt(
    process.env.AUTH_SESSION_TTL_DAYS ?? "30",
    10,
  );
  return Number.isFinite(configured) && configured > 0 && configured <= 365
    ? configured
    : 30;
}

function refreshExpiry(): Date {
  return new Date(Date.now() + refreshTtlDays() * 24 * 60 * 60 * 1000);
}

export function toAuthUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

async function issueSession(
  user: Parameters<typeof toAuthUser>[0],
): Promise<AuthResult> {
  const familyId = randomUUID();
  const { token: refreshToken, tokenHash } = createRefreshToken();
  const refreshTokenExpiresAt = refreshExpiry();
  const session = await prisma.authSession.create({
    data: {
      userId: user.id,
      familyId,
      tokenHash,
      expiresAt: refreshTokenExpiresAt,
    },
  });
  return {
    ...createAccessToken(user.id, session.id),
    refreshToken,
    refreshTokenExpiresAt,
    user: toAuthUser(user),
  };
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new ApiError(
      409,
      "An account already exists for this email",
      "EMAIL_ALREADY_REGISTERED",
    );
  }

  const passwordHash = await hashPassword(input.password);
  const familyId = randomUUID();
  const refresh = createRefreshToken();
  const refreshTokenExpiresAt = refreshExpiry();
  try {
    const result = await prisma.$transaction(async (transaction) => {
      const created = await transaction.user.create({
        data: { name: input.name, email: input.email, passwordHash },
      });
      const session = await transaction.authSession.create({
        data: {
          userId: created.id,
          familyId,
          tokenHash: refresh.tokenHash,
          expiresAt: refreshTokenExpiresAt,
        },
      });
      return { user: created, session };
    });
    return {
      ...createAccessToken(result.user.id, result.session.id),
      refreshToken: refresh.token,
      refreshTokenExpiresAt,
      user: toAuthUser(result.user),
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        409,
        "An account already exists for this email",
        "EMAIL_ALREADY_REGISTERED",
      );
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const candidate = await prisma.user.findUnique({
    where: { email: input.email },
  });
  const valid =
    candidate?.passwordHash != null &&
    (await verifyPassword(input.password, candidate.passwordHash));
  if (!candidate || !valid) {
    throw new ApiError(
      401,
      "Email or password is incorrect",
      "INVALID_CREDENTIALS",
    );
  }
  return issueSession(candidate);
}

export async function refresh(refreshToken: string): Promise<AuthResult> {
  const tokenHash = hashSessionToken(refreshToken);
  return withRefreshLock(tokenHash, () => rotateRefreshToken(tokenHash));
}

async function rotateRefreshToken(tokenHash: string): Promise<AuthResult> {
  const current = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
  if (!current) {
    throw new ApiError(401, "Refresh token is invalid", "INVALID_REFRESH_TOKEN");
  }

  const now = new Date();
  if (current.revokedAt || current.expiresAt <= now) {
    await prisma.authSession.updateMany({
      where: { familyId: current.familyId, revokedAt: null },
      data: { revokedAt: now },
    });
    throw new ApiError(
      401,
      "Refresh token reuse was detected; sign in again",
      current.replacedByTokenHash
        ? "REFRESH_TOKEN_REUSED"
        : "REFRESH_TOKEN_EXPIRED",
    );
  }

  const next = createRefreshToken();
  const nextExpiry = refreshExpiry();
  const rotated = await prisma.$transaction(async (transaction) => {
    const claim = await transaction.authSession.updateMany({
      where: { id: current.id, revokedAt: null, expiresAt: { gt: now } },
      data: {
        revokedAt: now,
        lastUsedAt: now,
        replacedByTokenHash: next.tokenHash,
      },
    });
    if (claim.count !== 1) return null;
    return await transaction.authSession.create({
      data: {
        userId: current.userId,
        familyId: current.familyId,
        tokenHash: next.tokenHash,
        expiresAt: nextExpiry,
      },
    });
  });

  if (!rotated) {
    await prisma.authSession.updateMany({
      where: { familyId: current.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new ApiError(
      401,
      "Concurrent refresh or token reuse was detected; sign in again",
      "REFRESH_TOKEN_REUSED",
    );
  }

  return {
    ...createAccessToken(current.userId, rotated.id),
    refreshToken: next.token,
    refreshTokenExpiresAt: nextExpiry,
    user: toAuthUser(current.user),
  };
}

export async function logout(refreshToken: string): Promise<void> {
  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashSessionToken(refreshToken) },
    select: { familyId: true },
  });
  if (!session) return;
  await prisma.authSession.updateMany({
    where: { familyId: session.familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function logoutAll(userId: string): Promise<void> {
  await prisma.authSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
