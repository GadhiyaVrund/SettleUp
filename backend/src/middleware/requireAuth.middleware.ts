import type { NextFunction, Request, Response } from "express";
import apiError from "../utils/apiError.js";
import { verifyAccessToken } from "../utils/auth.js";
import { getUserById } from "../services/auth.service.js";

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const authorization = req.get("authorization");

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return next(new apiError(401, "Authentication required"));
  }

  const accessToken = authorization.slice("Bearer ".length).trim();

  if (!accessToken) {
    return next(new apiError(401, "Authentication required"));
  }

  try {
    const payload = verifyAccessToken(accessToken);
    const user = await getUserById(payload.sub);

    if (!user) {
      return next(new apiError(401, "Authentication required"));
    }

    req.user = user;
    req.userId = user.id;
    res.locals.userId = user.id;
    return next();
  } catch {
    return next(new apiError(401, "Invalid or expired token"));
  }
};