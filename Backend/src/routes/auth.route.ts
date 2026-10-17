import { Router } from "express";
import {
  getAuthUser,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshSession,
  registerUser,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/refresh", refreshSession);
router.post("/logout", logoutUser);
router.post("/logout-all", requireAuth, logoutAllSessions);
router.get("/me", requireAuth, getAuthUser);

export default router;
