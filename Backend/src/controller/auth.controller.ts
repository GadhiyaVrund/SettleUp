import type { Request, Response } from "express";
import apiError from "../utils/apiError.js";
import apiResponse from "../utils/apiResponse.js";
import { registerSchema, loginSchema, refreshTokenSchema, logoutSchema } from "../validators/auth.validator.js";
import { createSessionTokens, createUserRecord, getAuthenticatedUser, revokeRefreshTokenByValue, revokeUserSessions, rotateRefreshToken, verifyCredentials } from "../services/auth.service.js";
import { normalizeEmail } from "../utils/auth.js";
import { prisma } from "../lib/prisma.js";

export const register = async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new apiError(400, "Invalid registration payload");
  }

  const user = await createUserRecord({
    name: parsed.data.name,
    email: parsed.data.email,
    password: parsed.data.password,
    phone: parsed.data.phone ?? null,
  });

  return res.status(201).json(
    new apiResponse(201, "User registered successfully", user),
  );
};

export const login = async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new apiError(400, "Invalid login payload");
  }

  const user = await verifyCredentials(parsed.data.email, parsed.data.password);
  const { accessToken, refreshToken } = await createSessionTokens(user.id, user.email);

  return res.status(200).json(
    new apiResponse(200, "Login successful", {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        createdAt: user.createdAt,
      },
      accessToken,
      refreshToken,
    }),
  );
};

export const refresh = async (req: Request, res: Response) => {
  const parsed = refreshTokenSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new apiError(400, "Invalid refresh token payload");
  }

  const { accessToken, refreshToken, user } = await rotateRefreshToken(parsed.data.refreshToken);

  return res.status(200).json(
    new apiResponse(200, "Token refreshed successfully", {
      user,
      accessToken,
      refreshToken,
    }),
  );
};

export const logout = async (req: Request, res: Response) => {
  const parsed = logoutSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new apiError(400, "Invalid logout payload");
  }

  await revokeRefreshTokenByValue(parsed.data.refreshToken);

  return res.status(200).json(new apiResponse(200, "Logged out successfully", null));
};

export const logoutAll = async (req: Request, res: Response) => {
  if (!req.user?.id) {
    throw new apiError(401, "Authentication required");
  }

  await revokeUserSessions(req.user.id);

  return res.status(200).json(new apiResponse(200, "All sessions revoked successfully", null));
};

export const getMe = async (req: Request, res: Response) => {
  if (!req.user?.id) {
    throw new apiError(401, "Authentication required");
  }

  const user = await getAuthenticatedUser(req.user.id);

  if (!user) {
    throw new apiError(401, "Authentication required");
  }

  return res.status(200).json(new apiResponse(200, "User profile retrieved successfully", user));
};

export const healthCheck = (_req: Request, res: Response) =>
  res.status(200).json(new apiResponse(200, "Backend health check passed", { status: "ok" }));
