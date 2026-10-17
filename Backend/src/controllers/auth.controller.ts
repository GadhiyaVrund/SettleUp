import type { RequestHandler } from "express";
import {
  login,
  logout,
  logoutAll,
  refresh,
  register,
} from "../services/auth.service.js";
import ApiError from "../utils/apiError.js";
import ApiResponse from "../utils/apiResponse.js";
import {
  loginSchema,
  refreshTokenSchema,
  registerSchema,
} from "../validation/auth.schemas.js";

export const registerUser: RequestHandler = async (req, res) => {
  const result = await register(registerSchema.parse(req.body));
  res.status(201).json(new ApiResponse("Account created", result));
};

export const loginUser: RequestHandler = async (req, res) => {
  const result = await login(loginSchema.parse(req.body));
  res.json(new ApiResponse("Signed in", result));
};

export const refreshSession: RequestHandler = async (req, res) => {
  const input = refreshTokenSchema.parse(req.body);
  const result = await refresh(input.refreshToken);
  res.json(new ApiResponse("Session refreshed", result));
};

export const logoutUser: RequestHandler = async (req, res) => {
  const input = refreshTokenSchema.parse(req.body);
  await logout(input.refreshToken);
  res.json(new ApiResponse("Signed out"));
};

export const logoutAllSessions: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "Authentication is required", "UNAUTHENTICATED");
  }
  await logoutAll(req.auth.user.id);
  res.json(new ApiResponse("Signed out on all devices"));
};

export const getAuthUser: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new ApiError(401, "Authentication is required", "UNAUTHENTICATED");
  }
  res.json(new ApiResponse("Current user", { user: req.auth.user }));
};
