import type { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import apiError  from "../utils/apiError.js";

export const requireAuth = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const { isAuthenticated, userId } = getAuth(req);

    if (!isAuthenticated || !userId) {
        return next(
            new apiError(401, "Authentication required")
        );
    }

    res.locals.clerkUserId = userId;
    next();
};