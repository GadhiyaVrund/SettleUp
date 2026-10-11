import type { Request, Response } from "express";
import apiError from "../utils/apiError.js";
import apiResponse from "../utils/apiResponse.js";
import { getUserById } from "../services/user.service.js";

const getCurrentUser = async (req: Request, res: Response) => {
  const userId = req.user?.id ?? req.userId;

  if (!userId) {
    throw new apiError(401, "Authentication required");
  }

  const user = await getUserById(userId);

  if (!user) {
    return res.status(404).json(
      new apiResponse(404, "Profile setup required", { profileSetupRequired: true }),
    );
  }

  return res.status(200).json(
    new apiResponse(200, "User profile retrieved successfully", user),
  );
};

const createProfile = async (_req: Request, _res: Response) => {
  throw new apiError(410, "Profile creation is handled during registration");
};

export { createProfile, getCurrentUser };

