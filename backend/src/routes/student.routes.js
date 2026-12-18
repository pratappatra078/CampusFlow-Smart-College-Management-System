import { Router } from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { Student } from "../models/Student.js";
import { Enrollment } from "../models/Enrollment.js";
import { Attendance } from "../models/Attendance.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { invalidateCachePrefix } from "../utils/cache.js";
import {
  createStudentSchema,
  formatZodError,
  updateStudentSchema,
} from "../utils/validation.js";
import { calculateAverageGpa } from "../utils/grades.js";

const router = Router();

router.get("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    const search = String(req.query.search || "").trim().toLowerCase();
    const department = String(req.query.department || "").trim();
    const status = String(req.query.status || "").trim();
    const courseId = String(req.query.courseId || "").trim();

    const filter = {};
    if (department && department !== "ALL") filter.department = department;
    if (status && status !== "ALL") filter.status = status;

    if (courseId && courseId !== "ALL") {
      const courseEnrollments = await Enrollment.find({ courseId })
        .select("studentId")
        .lean();
      filter._id = { $in: courseEnrollments.map((e) => e.studentId) };
    }

    const students = await Student.find(filter)
      .populate("userId", "name email")
      .sort({ createdAt: -1 })
      .lean();

    const studentIds = students.map((s) => s._id);

    const [enrollments, attendances, records] = await Promise.all([
      Enrollment.find({ studentId: { $in: studentIds } })
        .populate("courseId", "code title")
        .lean(),
      Attendance.find({ studentId: { $in: studentIds } })
        .select("studentId status")
        .lean(),
      AcademicRecord.find({ studentId: { $in: studentIds } })
        .select("studentId gpaPoints")
        .lean(),
    ]);

    let formatted = students.map((s) => {
      const sid = s._id.toString();
      const sEnrollments = enrollments
        .filter((e) => e.studentId.toString() === sid && e.courseId)
        .map((e) => ({
          id: e.courseId._id.toString(),
          code: e.courseId.code,
          title: e.courseId.title,
        }));

      const sAttendances = attendances.filter((a) => a.studentId.toString() === sid);
      const presentCount = sAttendances.filter(
        (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "EXCUSED"
      ).length;
      const attendanceRate =
        sAttendances.length > 0
          ? Math.round((presentCount / sAttendances.length) * 100)
          : 100;

      const sRecords = records.filter((r) => r.studentId.toString() === sid);
      const gpa = calculateAverageGpa(sRecords);

      return {
        id: sid,
        userId: s.userId?._id?.toString() ?? "",
        name: s.userId?.name ?? "Unknown",
        email: s.userId?.email ?? "",
        studentCode: s.studentCode,
        department: s.department,
        year: s.year,
        semester: s.semester,
        phone: s.phone,
        address: s.address,
        status: s.status,
        enrollmentDate: s.enrollmentDate,
        enrolledCourses: sEnrollments,
        attendanceRate,
        gpa,
        recordsCount: sRecords.length,
      };
    });

    if (search) {
      formatted = formatted.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          s.email.toLowerCase().includes(search) ||
          s.studentCode.toLowerCase().includes(search) ||
          s.department.toLowerCase().includes(search)
      );
    }

    return res.json({ students: formatted });
  } catch (error) {
    console.error("GET /api/students error:", error);
    return res.status(500).json({ error: "Failed to fetch students" });
  }
});

router.post("/", authenticate, authorizeRoles("ADMIN"), async (req, res) => {
  try {
    const parsed = createStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const data = parsed.data;
    const passwordHash = await bcrypt.hash(data.password || "Student@123", 10);

    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: "STUDENT",
      department: data.department,
    });

    try {
      const student = await Student.create({
        userId: user._id,
        studentCode: data.studentCode,
        department: data.department,
        year: data.year,
        semester: data.semester,
        phone: data.phone || null,
        address: data.address || null,
        status: data.status,
      });

      if (data.courseIds && data.courseIds.length > 0) {
        await Enrollment.insertMany(
          data.courseIds.map((courseId) => ({
            studentId: student._id,
            courseId,
          })),
          { ordered: false }
        ).catch(() => {});
      }

      invalidateCachePrefix("analytics:");
      invalidateCachePrefix("courses:");

      return res.status(201).json({
        student: {
          id: student._id.toString(),
          userId: user._id.toString(),
          name: user.name,
          email: user.email,
          studentCode: student.studentCode,
          department: student.department,
          year: student.year,
          semester: student.semester,
          status: student.status,
        },
      });
    } catch (innerError) {
      await User.findByIdAndDelete(user._id);
      throw innerError;
    }
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({ error: "A student with that email or student ID already exists" });
    }
    console.error("POST /api/students error:", error);
    return res.status(500).json({ error: "Failed to create student" });
  }
});

router.get("/:id", authenticate, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: "Invalid student ID" });
  }
  if (req.user.role === "STUDENT" && req.user.studentId !== id) {
    return res
      .status(403)
      .json({ error: "You can only view your own student profile" });
  }

  try {
    const student = await Student.findById(id)
      .populate("userId", "name email")
      .lean();
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }

    const [enrollments, attendances, allAttendanceStatuses, academicRecords] = await Promise.all([
      Enrollment.find({ studentId: id })
        .populate({
          path: "courseId",
          populate: { path: "teacherId", select: "name email" },
        })
        .lean(),
      Attendance.find({ studentId: id })
        .populate("courseId", "code title")
        .sort({ date: -1 })
        .limit(30)
        .lean(),
      Attendance.find({ studentId: id }).select("status").lean(),
      AcademicRecord.find({ studentId: id })
        .populate("courseId", "code title credits")
        .sort({ recordedAt: -1 })
        .lean(),
    ]);

    const gpa = calculateAverageGpa(academicRecords);
    const presentCount = allAttendanceStatuses.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "EXCUSED"
    ).length;
    const attendanceRate =
      allAttendanceStatuses.length > 0
        ? Math.round((presentCount / allAttendanceStatuses.length) * 100)
        : 100;

    return res.json({
      student: {
        id: student._id.toString(),
        studentCode: student.studentCode,
        department: student.department,
        year: student.year,
        semester: student.semester,
        phone: student.phone,
        address: student.address,
        status: student.status,
        gpa,
        attendanceRate,
        user: {
          id: student.userId?._id?.toString() ?? "",
          name: student.userId?.name ?? "",
          email: student.userId?.email ?? "",
        },
        enrollments: enrollments
          .filter((e) => e.courseId)
          .map((e) => ({
            course: {
              id: e.courseId._id.toString(),
              code: e.courseId.code,
              title: e.courseId.title,
              credits: e.courseId.credits,
            },
          })),
        academicRecords: academicRecords.map((r) => ({
          id: r._id.toString(),
          assessment: r.assessment,
          score: r.score,
          maxScore: r.maxScore,
          grade: r.grade,
          gpaPoints: r.gpaPoints,
          course: { code: r.courseId?.code ?? "N/A" },
        })),
        attendances: attendances.map((a) => ({
          id: a._id.toString(),
          date: a.date,
          status: a.status,
          course: { code: a.courseId?.code ?? "N/A" },
        })),
      },
    });
  } catch (error) {
    console.error("GET /api/students/:id error:", error);
    return res.status(500).json({ error: "Failed to load student details" });
  }
});

router.patch("/:id", authenticate, authorizeRoles("ADMIN"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid student ID" });
    }
    const parsed = updateStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const existing = await Student.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Student not found" });
    }

    const data = parsed.data;
    if (data.name || data.email || data.department) {
      await User.findByIdAndUpdate(existing.userId, {
        ...(data.name ? { name: data.name } : {}),
        ...(data.email ? { email: data.email } : {}),
        ...(data.department ? { department: data.department } : {}),
      });
    }

    if (data.courseIds) {
      await Enrollment.deleteMany({ studentId: existing._id });
      if (data.courseIds.length > 0) {
        await Enrollment.insertMany(
          data.courseIds.map((courseId) => ({
            studentId: existing._id,
            courseId,
          })),
          { ordered: false }
        ).catch(() => {});
      }
    }

    const updated = await Student.findByIdAndUpdate(
      existing._id,
      {
        ...(data.studentCode ? { studentCode: data.studentCode } : {}),
        ...(data.department ? { department: data.department } : {}),
        ...(data.year !== undefined ? { year: data.year } : {}),
        ...(data.semester ? { semester: data.semester } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.address !== undefined ? { address: data.address || null } : {}),
        ...(data.status ? { status: data.status } : {}),
      },
      { new: true }
    ).populate("userId", "name email");

    invalidateCachePrefix("analytics:");
    invalidateCachePrefix("courses:");
    invalidateCachePrefix(`auth:user:${existing.userId.toString()}`);

    return res.json({ student: updated });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "Email or Student ID is already in use" });
    }
    console.error("PATCH /api/students/:id error:", error);
    return res.status(500).json({ error: "Failed to update student" });
  }
});

router.delete("/:id", authenticate, authorizeRoles("ADMIN"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid student ID" });
    }
    const existing = await Student.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Student not found" });
    }

    await Promise.all([
      Enrollment.deleteMany({ studentId: existing._id }),
      Attendance.deleteMany({ studentId: existing._id }),
      AcademicRecord.deleteMany({ studentId: existing._id }),
      Student.findByIdAndDelete(existing._id),
      User.findByIdAndDelete(existing.userId),
    ]);

    invalidateCachePrefix("analytics:");
    invalidateCachePrefix("courses:");
    invalidateCachePrefix("records:");
    invalidateCachePrefix(`auth:user:${existing.userId.toString()}`);

    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/students/:id error:", error);
    return res.status(500).json({ error: "Failed to delete student" });
  }
});

export default router;
