import { Router } from "express";
import mongoose from "mongoose";
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { Attendance } from "../models/Attendance.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { TimetableSlot } from "../models/TimetableSlot.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { getOrSetCache, invalidateCachePrefix } from "../utils/cache.js";
import {
  createCourseSchema,
  formatZodError,
  updateCourseSchema,
} from "../utils/validation.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const search = String(req.query.search || "").trim().toLowerCase();
    const department = String(req.query.department || "").trim();
    const mine = req.query.mine === "true";
    const isStaff = req.user.role === "ADMIN" || req.user.role === "TEACHER";

    const filter = {};
    if (department && department !== "ALL") filter.department = department;

    let myCourseIdsSet = new Set();
    if (req.user.role === "STUDENT") {
      if (req.user.studentId) {
        const myEnrolls = await Enrollment.find({ studentId: req.user.studentId })
          .select("courseId")
          .lean();
        myCourseIdsSet = new Set(myEnrolls.map((e) => e.courseId.toString()));
      }
      if (mine) {
        filter._id = {
          $in: Array.from(myCourseIdsSet).map(
            (id) => new mongoose.Types.ObjectId(id)
          ),
        };
      }
    } else if (mine && req.user.role === "TEACHER") {
      filter.teacherId = req.user.userId;
    }

    const courses = await Course.find(filter)
      .populate("teacherId", "name email")
      .sort({ code: 1 })
      .lean();

    const courseIds = courses.map((c) => c._id);

    // Aggregate counts & averages in MongoDB instead of loading all docs into Node
    const statsKey = `courses:stats:${department || "ALL"}:${mine ? req.user.userId : "ALL"}`;
    const [enrollCountsAgg, recordAvgAgg, staffEnrollments] = await Promise.all([
      getOrSetCache(`${statsKey}:counts`, 15_000, () =>
        Enrollment.aggregate([
          { $match: { courseId: { $in: courseIds } } },
          { $group: { _id: "$courseId", count: { $sum: 1 } } },
        ])
      ),
      getOrSetCache(`${statsKey}:avg`, 15_000, () =>
        AcademicRecord.aggregate([
          { $match: { courseId: { $in: courseIds }, maxScore: { $gt: 0 } } },
          {
            $group: {
              _id: "$courseId",
              avgPct: {
                $avg: { $multiply: [{ $divide: ["$score", "$maxScore"] }, 100] },
              },
            },
          },
        ])
      ),
      // Only fetch detailed student rosters for staff (Admin / Teacher)
      isStaff
        ? Enrollment.find({ courseId: { $in: courseIds } })
            .populate({
              path: "studentId",
              populate: { path: "userId", select: "name email" },
            })
            .lean()
        : Promise.resolve([]),
    ]);

    const countMap = new Map(
      enrollCountsAgg.map((row) => [row._id.toString(), row.count])
    );
    const avgMap = new Map(
      recordAvgAgg.map((row) => [
        row._id.toString(),
        Math.round((row.avgPct || 0) * 10) / 10,
      ])
    );

    let formatted = courses.map((c) => {
      const cid = c._id.toString();
      const cEnrolls = isStaff
        ? staffEnrollments.filter(
            (e) => e.courseId.toString() === cid && e.studentId
          )
        : [];

      const isEnrolled =
        req.user.studentId != null && myCourseIdsSet.has(cid);

      return {
        id: cid,
        code: c.code,
        title: c.title,
        description: c.description,
        department: c.department,
        credits: c.credits,
        semester: c.semester,
        schedule: c.schedule,
        room: c.room,
        maxCapacity: c.maxCapacity,
        teacherId: c.teacherId ? c.teacherId._id.toString() : null,
        teacher: c.teacherId
          ? {
              id: c.teacherId._id.toString(),
              name: c.teacherId.name,
              email: c.teacherId.email,
            }
          : null,
        enrolledCount: countMap.get(cid) ?? 0,
        isEnrolled,
        avgPercentage: avgMap.get(cid) ?? 0,
        enrolledStudents: cEnrolls.map((e) => ({
          id: e.studentId._id.toString(),
          studentCode: e.studentId.studentCode,
          name: e.studentId.userId?.name ?? "Student",
          email: e.studentId.userId?.email ?? "",
        })),
      };
    });

    if (search) {
      formatted = formatted.filter(
        (c) =>
          c.code.toLowerCase().includes(search) ||
          c.title.toLowerCase().includes(search) ||
          c.department.toLowerCase().includes(search)
      );
    }

    return res.json({ courses: formatted });
  } catch (error) {
    console.error("GET /api/courses error:", error);
    return res.status(500).json({ error: "Failed to fetch courses" });
  }
});

router.post("/", authenticate, authorizeRoles("ADMIN"), async (req, res) => {
  try {
    const parsed = createCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const data = parsed.data;
    const course = await Course.create({
      code: data.code,
      title: data.title,
      description: data.description || null,
      department: data.department,
      credits: data.credits,
      semester: data.semester,
      schedule: data.schedule || null,
      room: data.room || null,
      maxCapacity: data.maxCapacity,
      teacherId: data.teacherId || null,
    });

    invalidateCachePrefix("courses:");
    invalidateCachePrefix("analytics:");

    return res.status(201).json({
      course: {
        ...course.toObject(),
        id: course._id.toString(),
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({ error: "A course with this code already exists" });
    }
    console.error("POST /api/courses error:", error);
    return res.status(500).json({ error: "Failed to create course" });
  }
});

router.patch("/:id", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid course ID" });
    }
    const existing = await Course.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Course not found" });
    }

    if (
      req.user.role === "TEACHER" &&
      existing.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only update courses assigned to you" });
    }

    const parsed = updateCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const data = parsed.data;
    const isAdmin = req.user.role === "ADMIN";

    const updated = await Course.findByIdAndUpdate(
      existing._id,
      {
        ...(isAdmin && data.code ? { code: data.code } : {}),
        ...(isAdmin && data.title ? { title: data.title } : {}),
        ...(data.description !== undefined
          ? { description: data.description || null }
          : {}),
        ...(isAdmin && data.department ? { department: data.department } : {}),
        ...(isAdmin && data.credits !== undefined ? { credits: data.credits } : {}),
        ...(isAdmin && data.semester ? { semester: data.semester } : {}),
        ...(data.schedule !== undefined ? { schedule: data.schedule || null } : {}),
        ...(data.room !== undefined ? { room: data.room || null } : {}),
        ...(isAdmin && data.maxCapacity !== undefined
          ? { maxCapacity: data.maxCapacity }
          : {}),
        ...(isAdmin && data.teacherId !== undefined
          ? { teacherId: data.teacherId || null }
          : {}),
      },
      { new: true }
    );

    invalidateCachePrefix("courses:");
    invalidateCachePrefix("timetable:");
    invalidateCachePrefix("analytics:");

    return res.json({ course: updated });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "A course with this code already exists" });
    }
    console.error("PATCH /api/courses/:id error:", error);
    return res.status(500).json({ error: "Failed to update course" });
  }
});

router.delete("/:id", authenticate, authorizeRoles("ADMIN"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid course ID" });
    }
    const existing = await Course.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Course not found" });
    }

    await Promise.all([
      Enrollment.deleteMany({ courseId: existing._id }),
      Attendance.deleteMany({ courseId: existing._id }),
      AcademicRecord.deleteMany({ courseId: existing._id }),
      TimetableSlot.deleteMany({ courseId: existing._id }),
      Course.findByIdAndDelete(existing._id),
    ]);

    invalidateCachePrefix("courses:");
    invalidateCachePrefix("timetable:");
    invalidateCachePrefix("analytics:");

    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/courses/:id error:", error);
    return res.status(500).json({ error: "Failed to delete course" });
  }
});

export default router;
