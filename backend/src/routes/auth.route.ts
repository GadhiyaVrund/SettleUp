import { Router } from "express";
import rateLimit from "express-rate-limit";
import { healthCheck, login, logout, logoutAll, refresh, register, getMe } from "../controller/auth.controller.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests", data: null },
});

router.get("/health", healthCheck);
router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/refresh", authLimiter, refresh);
router.post("/logout", authLimiter, logout);
router.post("/logout-all", requireAuth, logoutAll);
router.get("/me", requireAuth, getMe);

export default router;
