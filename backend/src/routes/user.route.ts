import { Router } from "express";
import { getCurrentUser } from "../controller/user.controller.js";
import { requireAppUser } from "../middleware/ensureAppUser.middleware.js";
import { requireAuth } from "../middleware/requireAuth.middleware.js";

const router = Router();

router.get("/me", requireAuth, getCurrentUser);
router.get("/profile", requireAuth, requireAppUser, getCurrentUser);

router.get("/", requireAuth, requireAppUser, (_req, res) => {
  res.send("Welcome to the User API");
});

export default router;
