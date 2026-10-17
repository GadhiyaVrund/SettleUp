import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma.js";
import { toAuthUser } from "../services/auth.service.js";
import ApiError from "../utils/apiError.js";
import { AccessTokenError, verifyAccessToken } from "../utils/jwt.js";
import { extractBearerToken } from "../utils/sessionToken.js";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = extractBearerToken(req.header("authorization"));
  if (!token) {
    throw new ApiError(401, "Authentication is required", "UNAUTHENTICATED");
  }

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch (error) {
    if (error instanceof AccessTokenError) {
      throw new ApiError(
        401,
        error.code === "ACCESS_TOKEN_EXPIRED"
          ? "Access token has expired"
          : "Access token is invalid",
        error.code,
      );
    }
    throw error;
  }

  const session = await prisma.authSession.findFirst({
    where: {
      id: claims.sid,
      userId: claims.sub,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { user: true },
  });
  if (!session) {
    throw new ApiError(401, "Session is no longer valid", "SESSION_REVOKED");
  }

  req.auth = { user: toAuthUser(session.user), sessionId: session.id };
  next();
};
