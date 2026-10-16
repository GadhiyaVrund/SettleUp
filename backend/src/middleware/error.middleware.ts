import type { ErrorRequestHandler } from "express";
import { Prisma } from "../generated/prisma/client.js";
import ApiError from "../utils/apiError.js";

const getPrismaUniqueErrorMessage = (error: Prisma.PrismaClientKnownRequestError) => {
  const target = Array.isArray(error.meta?.target) ? error.meta.target : [];

  if (target.includes("email")) {
    return "Email already registered";
  }

  if (target.includes("phone")) {
    return "Phone number already registered";
  }

  return "User already exists";
};

const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  if (!(err instanceof ApiError)) {
    console.error("Unhandled server error:", err instanceof Error ? err.message : err);
  }

  let statusCode = 500;
  let message = "Internal Server Error";

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    statusCode = 409;
    message = getPrismaUniqueErrorMessage(err);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
  });
};

export default errorMiddleware;