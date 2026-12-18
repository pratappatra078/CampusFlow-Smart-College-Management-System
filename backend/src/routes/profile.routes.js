import { Router } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { Student } from "../models/Student.js";
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { Attendance } from "../models/Attendance.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { authenticate, setAuthCookie, signSessionToken } from "../middleware/auth.js";
import { invalidateCachePrefix } from "../utils/cache.js";
import {
  changePasswordSchema,
  formatZodError,
  updateProfileSchema,
} from "../utils/validation.js";
import { calculateAverageGpa } from "../utils/grades.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .select("-passwordHash")
      .lean();
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    let studentStats = null;
    let taughtCourses = [];

    if (user.role === "STUDENT") {
      const student = await Student.findOne({ userId: user._id }).lean();
      if (student) {
        const [enrollments, attendances, records] = await Promise.all([
          Enrollment.find({ studentId: student._id })
            .populate("courseId", "code title credits")
            .lean(),
          Attendance.find({ studentId: student._id }).select("status").lean(),
          AcademicRecord.find({ studentId: student._id }).select("gpaPoints").lean(),
        ]);

        const presentCount = attendances.filter(
          (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "EXCUSED"
        ).length;

        studentStats = {
          id: student._id.toString(),
          studentCode: student.studentCode,
          year: student.year,
          semester: student.semester,
          status: student.status,
          address: student.address || "",
          phone: student.phone || "",
          gpa: calculateAverageGpa(records),
          attendanceRate:
            attendances.length > 0
              ? Math.round((presentCount / attendances.length) * 100)
              : 100,
          enrolledCourses: enrollments
            .filter((e) => e.courseId)
            .map((e) => ({
              id: e.courseId._id.toString(),
              code: e.courseId.code,
              title: e.courseId.title,
              credits: e.courseId.credits,
            })),
        };
      }
    } else if (user.role === "TEACHER") {
      const courses = await Course.find({ teacherId: user._id })
        .select("code title department credits semester")
        .lean();
      taughtCourses = courses.map((c) => ({
        id: c._id.toString(),
        code: c.code,
        title: c.title,
        department: c.department,
        credits: c.credits,
        semester: c.semester,
      }));
    }

    return res.json({
      profile: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department || "",
        bio: user.bio || "",
        phone: user.phone || studentStats?.phone || "",
        address: studentStats?.address || "",
        avatarColor: user.avatarColor || "indigo",
        createdAt: user.createdAt,
        studentStats,
        taughtCourses,
      },
    });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return res.status(500).json({ error: "Failed to load profile" });
  }
});

router.patch("/", authenticate, async (req, res) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const data = parsed.data;
    const updatedUser = await User.findByIdAndUpdate(
      req.user.userId,
      {
        name: data.name,
        ...(data.department !== undefined ? { department: data.department || null } : {}),
        bio: data.bio || "",
        phone: data.phone || "",
        avatarColor: data.avatarColor,
      },
      { new: true }
    )
      .select("-passwordHash")
      .lean();

    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (updatedUser.role === "STUDENT") {
      await Student.findOneAndUpdate(
        { userId: updatedUser._id },
        {
          ...(data.department ? { department: data.department } : {}),
          phone: data.phone || null,
          address: data.address || null,
        }
      );
    }

    // Refresh JWT cookie with updated name
    const sessionPayload = {
      userId: updatedUser._id.toString(),
      email: updatedUser.email,
      name: updatedUser.name,
      role: updatedUser.role,
      studentId: req.user.studentId ?? null,
    };
    const token = signSessionToken(sessionPayload);
    setAuthCookie(res, token);
    invalidateCachePrefix(`auth:user:${updatedUser._id.toString()}`);

    return res.json({
      user: sessionPayload,
      token,
      profile: {
        name: updatedUser.name,
        department: updatedUser.department || "",
        bio: updatedUser.bio || "",
        phone: updatedUser.phone || "",
        avatarColor: updatedUser.avatarColor || "indigo",
      },
    });
  } catch (error) {
    console.error("PATCH /api/profile error:", error);
    return res.status(500).json({ error: "Failed to update profile" });
  }
});

router.patch("/password", authenticate, async (req, res) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await user.save();

    return res.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/profile/password error:", error);
    return res.status(500).json({ error: "Failed to change password" });
  }
});

export default router;
