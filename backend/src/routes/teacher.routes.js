import { Router } from "express";
import { User } from "../models/User.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const router = Router();

router.get("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (_req, res) => {
  try {
    const teachers = await User.find({ role: "TEACHER" })
      .select("name email department")
      .sort({ name: 1 })
      .lean();

    return res.json({
      teachers: teachers.map((t) => ({
        id: t._id.toString(),
        name: t.name,
        email: t.email,
        department: t.department,
      })),
    });
  } catch (error) {
    console.error("GET /api/teachers error:", error);
    return res.status(500).json({ error: "Failed to fetch teachers" });
  }
});

export default router;
