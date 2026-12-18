import { Router } from "express";
import mongoose from "mongoose";
import { Attendance } from "../models/Attendance.js";
import { Course } from "../models/Course.js";
import { Student } from "../models/Student.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { invalidateCachePrefix } from "../utils/cache.js";
import {
  bulkAttendanceSchema,
  createAttendanceSchema,
  formatZodError,
  normalizeUtcDate,
  updateAttendanceSchema,
} from "../utils/validation.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const courseId = String(req.query.courseId || "").trim();
    const studentId = String(req.query.studentId || "").trim();
    const dateParam = String(req.query.date || "").trim();
    const status = String(req.query.status || "").trim();

    const filter = {};
    let taughtCourseIdSet = null;

    if (req.user.role === "STUDENT") {
      if (!req.user.studentId) {
        return res.json({
          attendances: [],
          summary: { total: 0, present: 0, late: 0, excused: 0, absent: 0, rate: 100 },
        });
      }
      filter.studentId = req.user.studentId;
    } else if (req.user.role === "TEACHER") {
      const taughtCourses = await Course.find({ teacherId: req.user.userId })
        .select("_id")
        .lean();
      const taughtIds = taughtCourses.map((c) => c._id);
      taughtCourseIdSet = new Set(taughtIds.map((id) => id.toString()));
      filter.courseId = { $in: taughtIds };
    }

    if (courseId && courseId !== "ALL") {
      if (!mongoose.Types.ObjectId.isValid(courseId)) {
        return res.status(400).json({ error: "Invalid course ID" });
      }
      if (taughtCourseIdSet && !taughtCourseIdSet.has(courseId)) {
        return res
          .status(403)
          .json({ error: "You can only view attendance for your assigned courses" });
      }
      filter.courseId = courseId;
    }
    if (studentId && studentId !== "ALL" && req.user.role !== "STUDENT") {
      if (!mongoose.Types.ObjectId.isValid(studentId)) {
        return res.status(400).json({ error: "Invalid student ID" });
      }
      filter.studentId = studentId;
    }
    if (dateParam) {
      filter.date = normalizeUtcDate(dateParam);
    }
    if (status && status !== "ALL") {
      filter.status = status;
    }

    const attendances = await Attendance.find(filter)
      .populate({
        path: "studentId",
        populate: { path: "userId", select: "name email" },
      })
      .populate("courseId", "code title")
      .populate("markedById", "name")
      .sort({ date: -1, createdAt: -1 })
      .limit(250)
      .lean();

    const formatted = attendances
      .filter((a) => a.studentId && a.courseId)
      .map((a) => ({
        id: a._id.toString(),
        date: a.date,
        status: a.status,
        notes: a.notes,
        student: {
          id: a.studentId._id.toString(),
          studentCode: a.studentId.studentCode,
          user: {
            name: a.studentId.userId?.name ?? "Student",
            email: a.studentId.userId?.email ?? "",
          },
        },
        course: {
          id: a.courseId._id.toString(),
          code: a.courseId.code,
          title: a.courseId.title,
        },
        markedBy: a.markedById
          ? { id: a.markedById._id.toString(), name: a.markedById.name }
          : null,
      }));

    const total = formatted.length;
    const present = formatted.filter((a) => a.status === "PRESENT").length;
    const late = formatted.filter((a) => a.status === "LATE").length;
    const excused = formatted.filter((a) => a.status === "EXCUSED").length;
    const absent = formatted.filter((a) => a.status === "ABSENT").length;
    const rate =
      total > 0 ? Math.round(((present + late + excused) / total) * 100) : 100;

    return res.json({
      attendances: formatted,
      summary: { total, present, late, excused, absent, rate },
    });
  } catch (error) {
    console.error("GET /api/attendance error:", error);
    return res.status(500).json({ error: "Failed to load attendance records" });
  }
});

router.post("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (Array.isArray(req.body.entries)) {
      const parsed = bulkAttendanceSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: formatZodError(parsed.error.issues) });
      }

      const { courseId, date, entries } = parsed.data;
      const course = await Course.findById(courseId).lean();
      if (!course) {
        return res.status(404).json({ error: "Course not found" });
      }
      if (
        req.user.role === "TEACHER" &&
        course.teacherId?.toString() !== req.user.userId
      ) {
        return res
          .status(403)
          .json({ error: "You can only mark attendance for your assigned courses" });
      }

      const normalizedDate = normalizeUtcDate(date);
      const ops = entries.map((entry) => ({
        updateOne: {
          filter: {
            studentId: entry.studentId,
            courseId,
            date: normalizedDate,
          },
          update: {
            $set: {
              status: entry.status,
              notes: entry.notes || null,
              markedById: req.user.userId,
            },
          },
          upsert: true,
        },
      }));

      await Attendance.bulkWrite(ops);
      invalidateCachePrefix("analytics:");
      return res.status(201).json({ count: entries.length });
    }

    const parsed = createAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const { studentId, courseId, date, status, notes } = parsed.data;
    const [course, student] = await Promise.all([
      Course.findById(courseId).lean(),
      Student.findById(studentId).select("_id").lean(),
    ]);
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }
    if (
      req.user.role === "TEACHER" &&
      course.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only mark attendance for your assigned courses" });
    }

    const normalizedDate = normalizeUtcDate(date);
    const attendance = await Attendance.findOneAndUpdate(
      { studentId, courseId, date: normalizedDate },
      {
        $set: {
          status,
          notes: notes || null,
          markedById: req.user.userId,
        },
      },
      { upsert: true, new: true }
    );

    invalidateCachePrefix("analytics:");
    return res.status(201).json({ attendance });
  } catch (error) {
    console.error("POST /api/attendance error:", error);
    return res.status(500).json({ error: "Failed to save attendance" });
  }
});

router.patch("/:id", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid attendance record ID" });
    }
    const existing = await Attendance.findById(req.params.id).populate(
      "courseId",
      "teacherId"
    );
    if (!existing) {
      return res.status(404).json({ error: "Attendance record not found" });
    }

    if (
      req.user.role === "TEACHER" &&
      existing.courseId?.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only edit attendance for your own courses" });
    }

    const parsed = updateAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    existing.status = parsed.data.status;
    existing.notes = parsed.data.notes || null;
    existing.markedById = req.user.userId;
    await existing.save();
    invalidateCachePrefix("analytics:");

    return res.json({ attendance: existing });
  } catch (error) {
    console.error("PATCH /api/attendance/:id error:", error);
    return res.status(500).json({ error: "Failed to update attendance" });
  }
});

router.delete("/:id", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid attendance record ID" });
    }
    const existing = await Attendance.findById(req.params.id).populate(
      "courseId",
      "teacherId"
    );
    if (!existing) {
      return res.status(404).json({ error: "Attendance record not found" });
    }

    if (
      req.user.role === "TEACHER" &&
      existing.courseId?.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only delete attendance for your own courses" });
    }

    await Attendance.findByIdAndDelete(existing._id);
    invalidateCachePrefix("analytics:");
    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/attendance/:id error:", error);
    return res.status(500).json({ error: "Failed to delete attendance record" });
  }
});

export default router;
