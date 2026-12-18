import { Router } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { Student } from "../models/Student.js";
import {
  authenticate,
  clearAuthCookie,
  setAuthCookie,
  signSessionToken,
} from "../middleware/auth.js";
import { getOrSetCache } from "../utils/cache.js";
import {
  formatZodError,
  loginSchema,
  registerSchema,
} from "../utils/validation.js";

const router = Router();

router.post("/login", async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email }).lean();
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const studentProfile =
      user.role === "STUDENT"
        ? await Student.findOne({ userId: user._id }).select("_id").lean()
        : null;

    const sessionPayload = {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      studentId: studentProfile ? studentProfile._id.toString() : null,
    };

    const token = signSessionToken(sessionPayload);
    setAuthCookie(res, token);

    return res.json({ user: sessionPayload, token });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ error: "Unable to process login request" });
  }
});

router.post("/register", async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const { name, email, password, role, department, year } = parsed.data;
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res
        .status(409)
        .json({ error: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdUser = await User.create({
      name,
      email,
      passwordHash,
      role,
      department,
    });

    let studentId = null;
    if (role === "STUDENT") {
      try {
        const randomSuffix = Math.floor(1000 + Math.random() * 9000);
        const studentCode = `CF-${new Date().getFullYear()}-${randomSuffix}`;
        const student = await Student.create({
          userId: createdUser._id,
          studentCode,
          department,
          year: year ?? 1,
          semester: "Fall 2026",
        });
        studentId = student._id.toString();
      } catch (studentErr) {
        await User.findByIdAndDelete(createdUser._id).catch(() => {});
        throw studentErr;
      }
    }

    const sessionPayload = {
      userId: createdUser._id.toString(),
      email: createdUser.email,
      name: createdUser.name,
      role: createdUser.role,
      studentId,
    };

    const token = signSessionToken(sessionPayload);
    setAuthCookie(res, token);

    return res.status(201).json({ user: sessionPayload, token });
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({ error: "Unable to register user" });
  }
});

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  return res.json({ success: true });
});

router.get("/me", authenticate, async (req, res) => {
  try {
    const userPayload = await getOrSetCache(
      `auth:user:${req.user.userId}`,
      60_000,
      async () => {
        const user = await User.findById(req.user.userId)
          .select("-passwordHash")
          .lean();
        if (!user) {
          return null;
        }
        const studentProfile =
          user.role === "STUDENT"
            ? await Student.findOne({ userId: user._id }).select("_id").lean()
            : null;

        return {
          userId: user._id.toString(),
          email: user.email,
          name: user.name,
          role: user.role,
          studentId: studentProfile ? studentProfile._id.toString() : null,
        };
      }
    );

    if (!userPayload) {
      clearAuthCookie(res);
      return res.status(401).json({ error: "User account no longer exists" });
    }

    return res.json({ user: userPayload });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return res.status(500).json({ error: "Unable to verify session" });
  }
});

export default router;
