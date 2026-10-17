import type { RequestHandler } from "express";
import ApiError from "../utils/apiError.js";
import ApiResponse from "../utils/apiResponse.js";

export const getCurrentUser: RequestHandler = (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "Authentication is required", "UNAUTHENTICATED");
  }
  res.json(new ApiResponse("Current user", { user: req.auth.user }));
};
