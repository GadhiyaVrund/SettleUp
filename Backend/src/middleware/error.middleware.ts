import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { FinancialInvariantError } from "../domain/financial.js";
import ApiError from "../utils/apiError.js";

const errorMiddleware: ErrorRequestHandler = (error, _req, res, _next) => {
  let statusCode = 500;
  let message = "Internal Server Error";
  let code = "INTERNAL_SERVER_ERROR";
  let details: unknown = null;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code;
    details = error.details;
  } else if (error instanceof FinancialInvariantError) {
    statusCode = 500;
    message = "The financial ledger is inconsistent. Contact support.";
    code = error.code;
    if (process.env.MODE !== "production") console.error(error);
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = "The request contains invalid values";
    code = "VALIDATION_ERROR";
    details = error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
  } else if (process.env.MODE !== "production") {
    console.error(error);
  }

  res.status(statusCode).json({
    success: false,
    message,
    code,
    details,
    data: null,
  });
};

export default errorMiddleware;
