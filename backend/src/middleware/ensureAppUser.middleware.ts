import type { NextFunction, Request, Response } from "express";
import apiError from "../utils/apiError.js";
import { prisma } from "../lib/prisma.js";

export const requireAppUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const userId = req.user?.id ?? req.userId;

  if (!userId) {
    return next(new apiError(401, "Authentication required"));
  }

  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!existingUser) {
    return next(new apiError(404, "Profile setup required"));
  }

  res.locals.appUser = existingUser;
  return next();
};