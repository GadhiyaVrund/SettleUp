import crypto from "node:crypto";
import argon2 from "argon2";
import apiError from "../utils/apiError.js";
import { generateAccessToken, generateRefreshToken, getRefreshTokenExpiry, hashRefreshToken, normalizeEmail } from "../utils/auth.js";
import { prisma } from "../lib/prisma.js";

export const safeUserFields = {
  id: true,
  name: true,
  email: true,
  phone: true,
  createdAt: true,
} as const;

export type SafeUser = {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  createdAt: Date;
};

export const getUserByEmail = async (email: string) =>
  prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: {
      ...safeUserFields,
      passwordHash: true,
    },
  });

export const getUserById = async (userId: string) =>
  prisma.user.findUnique({
    where: { id: userId },
    select: safeUserFields,
  });

export const createUserRecord = async ({
  name,
  email,
  password,
  phone,
}: {
  name: string;
  email: string;
  password: string;
  phone?: string | null;
}) => {
  const normalizedEmail = normalizeEmail(email);

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new apiError(409, "Email already registered");
  }

  const passwordHash = await argon2.hash(password);

  return prisma.user.create({
    data: {
      name,
      email: normalizedEmail,
      phone: phone?.trim() || null,
      passwordHash,
    },
    select: safeUserFields,
  });
};

export const verifyCredentials = async (email: string, password: string) => {
  const user = await getUserByEmail(email);

  if (!user || !user.passwordHash) {
    throw new apiError(401, "Invalid credentials");
  }

  const passwordMatches = await argon2.verify(user.passwordHash, password);

  if (!passwordMatches) {
    throw new apiError(401, "Invalid credentials");
  }

  return user;
};

export const createSessionTokens = async (userId: string, email: string) => {
  const accessToken = generateAccessToken(userId, email);
  const refreshToken = generateRefreshToken();
  const familyId = crypto.randomUUID();
  const expiresAt = getRefreshTokenExpiry();

  await prisma.refreshToken.create({
    data: {
      familyId,
      userId,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt,
    },
  });

  return { accessToken, refreshToken, expiresAt };
};

export const revokeRefreshTokenByValue = async (refreshToken: string) => {
  const tokenHash = hashRefreshToken(refreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
  });

  if (!storedToken || storedToken.revokedAt || storedToken.expiresAt <= new Date()) {
    return;
  }

  await prisma.refreshToken.update({
    where: { id: storedToken.id },
    data: { revokedAt: new Date() },
  });
};

export const revokeUserSessions = async (userId: string) =>
  prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

export const rotateRefreshToken = async (refreshToken: string) => {
  const tokenHash = hashRefreshToken(refreshToken);

  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string; userId: string; familyId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null; replacedByHash: string | null }>>`
      SELECT * FROM "RefreshToken"
      WHERE "tokenHash" = ${tokenHash}
      FOR UPDATE
    `;

    const storedToken = rows[0];

    if (!storedToken) {
      throw new apiError(401, "Invalid or expired session");
    }

    if (storedToken.revokedAt || storedToken.expiresAt <= new Date()) {
      await tx.refreshToken.updateMany({
        where: { familyId: storedToken.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new apiError(401, "Invalid or expired session");
    }

    if (storedToken.replacedByHash) {
      await tx.refreshToken.updateMany({
        where: { familyId: storedToken.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new apiError(401, "Session has already been rotated");
    }

    const user = await tx.user.findUnique({
      where: { id: storedToken.userId },
      select: { id: true, email: true, name: true, phone: true, createdAt: true },
    });

    if (!user) {
      throw new apiError(401, "Invalid or expired session");
    }

    const replacementRefreshToken = generateRefreshToken();
    const replacementHash = hashRefreshToken(replacementRefreshToken);
    const replacementExpiresAt = getRefreshTokenExpiry();

    await tx.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        revokedAt: new Date(),
        replacedByHash: replacementHash,
      },
    });

    const newToken = await tx.refreshToken.create({
      data: {
        familyId: storedToken.familyId,
        userId: storedToken.userId,
        tokenHash: replacementHash,
        expiresAt: replacementExpiresAt,
      },
    });

    return {
      user,
      accessToken: generateAccessToken(user.id, user.email),
      refreshToken: replacementRefreshToken,
      expiresAt: newToken.expiresAt,
    };
  });

  return result;
};

export const getAuthenticatedUser = async (userId: string) =>
  prisma.user.findUnique({
    where: { id: userId },
    select: safeUserFields,
  });
