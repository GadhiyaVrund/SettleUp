import { Router } from "express";
import authRoutes from "./auth.route.js";
import groupRoutes from "./group.route.js";
import userRoutes from "./user.route.js";
import personalTrackerRoutes from "./personal-tracker.route.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({
    success: true,
    message: "SettleUp API is healthy",
    data: { status: "ok" },
  });
});
router.use("/auth", authRoutes);
router.use("/groups", groupRoutes);
router.use("/users", userRoutes);
router.use("/personal", personalTrackerRoutes);

export default router;
