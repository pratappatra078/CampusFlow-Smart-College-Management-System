import { Router } from "express";
import mongoose from "mongoose";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Course } from "../models/Course.js";
import { Student } from "../models/Student.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { getOrSetCache, invalidateCachePrefix } from "../utils/cache.js";
import {
  createAcademicRecordSchema,
  formatZodError,
  updateAcademicRecordSchema,
} from "../utils/validation.js";
import { computeGradeAndGpa } from "../utils/grades.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const courseId = String(req.query.courseId || "").trim();
    const studentId = String(req.query.studentId || "").trim();
    const semester = String(req.query.semester || "").trim();
    const category = String(req.query.category || "").trim();
    const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(
      200,
      Math.max(1, Number.parseInt(String(req.query.limit || "100"), 10) || 100)
    );
    const skip = (page - 1) * limit;

    const filter = {};
    let taughtCourseIdSet = null;

    if (req.user.role === "STUDENT") {
      if (!req.user.studentId) {
        return res.json({
          records: [],
          summary: { total: 0, averageGpa: 0, averagePercentage: 0 },
          pagination: { page, limit, total: 0, totalPages: 1 },
        });
      }
      filter.studentId = new mongoose.Types.ObjectId(req.user.studentId);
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
          .json({ error: "You can only view grades for your assigned courses" });
      }
      filter.courseId = new mongoose.Types.ObjectId(courseId);
    }
    if (studentId && studentId !== "ALL" && req.user.role !== "STUDENT") {
      if (!mongoose.Types.ObjectId.isValid(studentId)) {
        return res.status(400).json({ error: "Invalid student ID" });
      }
      filter.studentId = new mongoose.Types.ObjectId(studentId);
    }
    if (semester && semester !== "ALL") filter.semester = semester;
    if (category && category !== "ALL") filter.category = category;

    const isStudent = req.user.role === "STUDENT";

    const computeResponse = async () => {
      // Compute exact summary in MongoDB via aggregation + fetch paginated records
      const recordsQuery = AcademicRecord.find(filter)
        .populate("courseId", "code title credits")
        .sort({ recordedAt: -1 })
        .skip(skip)
        .limit(limit);

      if (!isStudent) {
        recordsQuery.populate({
          path: "studentId",
          populate: { path: "userId", select: "name email" },
        });
      }

      const [summaryAgg, records] = await Promise.all([
        AcademicRecord.aggregate([
          { $match: filter },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              avgGpa: { $avg: "$gpaPoints" },
              avgPct: {
                $avg: {
                  $cond: [
                    { $gt: ["$maxScore", 0] },
                    { $multiply: [{ $divide: ["$score", "$maxScore"] }, 100] },
                    0,
                  ],
                },
              },
            },
          },
        ]),
        recordsQuery.lean(),
      ]);

      const agg = summaryAgg[0] || { total: 0, avgGpa: 0, avgPct: 0 };
      const formatted = records
        .filter((r) => r.courseId && (isStudent || r.studentId))
        .map((r) => ({
          id: r._id.toString(),
          studentId: isStudent ? req.user.studentId : r.studentId._id.toString(),
          courseId: r.courseId._id.toString(),
          assessment: r.assessment,
          category: r.category,
          score: r.score,
          maxScore: r.maxScore,
          grade: r.grade,
          gpaPoints: r.gpaPoints,
          semester: r.semester,
          remarks: r.remarks,
          recordedAt: r.recordedAt,
          student: isStudent
            ? {
                id: req.user.studentId,
                studentCode: "",
                user: { name: req.user.name, email: req.user.email },
              }
            : {
                id: r.studentId._id.toString(),
                studentCode: r.studentId.studentCode,
                user: {
                  name: r.studentId.userId?.name ?? "Student",
                  email: r.studentId.userId?.email ?? "",
                },
              },
          course: {
            id: r.courseId._id.toString(),
            code: r.courseId.code,
            title: r.courseId.title,
            credits: r.courseId.credits,
          },
        }));

      return {
        records: formatted,
        summary: {
          total: agg.total,
          averageGpa: Math.round((agg.avgGpa || 0) * 100) / 100,
          averagePercentage: Math.round((agg.avgPct || 0) * 10) / 10,
        },
        pagination: {
          page,
          limit,
          total: agg.total,
          totalPages: Math.max(1, Math.ceil(agg.total / limit)),
        },
      };
    };

    if (isStudent) {
      const cacheKey = `records:student:${req.user.studentId}:${courseId || "ALL"}:${semester || "ALL"}:${category || "ALL"}:p${page}:l${limit}`;
      const payload = await getOrSetCache(cacheKey, 15_000, computeResponse);
      return res.json(payload);
    }

    const payload = await computeResponse();
    return res.json(payload);
  } catch (error) {
    console.error("GET /api/academic-records error:", error);
    return res.status(500).json({ error: "Failed to load academic records" });
  }
});

router.post("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    const parsed = createAcademicRecordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const data = parsed.data;
    const [course, student] = await Promise.all([
      Course.findById(data.courseId).lean(),
      Student.findById(data.studentId).select("_id").lean(),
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
        .json({ error: "You can only record grades for your assigned courses" });
    }

    const { grade, gpaPoints } = computeGradeAndGpa(data.score, data.maxScore);
    const record = await AcademicRecord.create({
      studentId: data.studentId,
      courseId: data.courseId,
      assessment: data.assessment,
      category: data.category,
      score: data.score,
      maxScore: data.maxScore,
      grade,
      gpaPoints,
      semester: data.semester,
      remarks: data.remarks || null,
    });

    invalidateCachePrefix("courses:");
    invalidateCachePrefix("analytics:");
    invalidateCachePrefix(`records:student:${data.studentId}`);

    return res.status(201).json({
      record: { ...record.toObject(), id: record._id.toString() },
    });
  } catch (error) {
    console.error("POST /api/academic-records error:", error);
    return res.status(500).json({ error: "Failed to create academic record" });
  }
});

router.patch("/:id", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid academic record ID" });
    }
    const existing = await AcademicRecord.findById(req.params.id).populate(
      "courseId",
      "teacherId"
    );
    if (!existing) {
      return res.status(404).json({ error: "Academic record not found" });
    }

    if (
      req.user.role === "TEACHER" &&
      existing.courseId?.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only update grades for your own courses" });
    }

    const parsed = updateAcademicRecordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const nextScore = parsed.data.score ?? existing.score;
    const nextMaxScore = parsed.data.maxScore ?? existing.maxScore;
    if (nextScore > nextMaxScore) {
      return res
        .status(400)
        .json({ error: "Score cannot exceed maximum score" });
    }

    const { grade, gpaPoints } = computeGradeAndGpa(nextScore, nextMaxScore);

    if (parsed.data.assessment) existing.assessment = parsed.data.assessment;
    if (parsed.data.category) existing.category = parsed.data.category;
    if (parsed.data.semester) existing.semester = parsed.data.semester;
    if (parsed.data.remarks !== undefined) {
      existing.remarks = parsed.data.remarks || null;
    }
    existing.score = nextScore;
    existing.maxScore = nextMaxScore;
    existing.grade = grade;
    existing.gpaPoints = gpaPoints;
    await existing.save();

    invalidateCachePrefix("courses:");
    invalidateCachePrefix("analytics:");
    invalidateCachePrefix(`records:student:${existing.studentId.toString()}`);

    return res.json({
      record: { ...existing.toObject(), id: existing._id.toString() },
    });
  } catch (error) {
    console.error("PATCH /api/academic-records/:id error:", error);
    return res.status(500).json({ error: "Failed to update academic record" });
  }
});

router.delete("/:id", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid academic record ID" });
    }
    const existing = await AcademicRecord.findById(req.params.id).populate(
      "courseId",
      "teacherId"
    );
    if (!existing) {
      return res.status(404).json({ error: "Academic record not found" });
    }

    if (
      req.user.role === "TEACHER" &&
      existing.courseId?.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only delete grades for your own courses" });
    }

    await AcademicRecord.findByIdAndDelete(existing._id);
    invalidateCachePrefix("courses:");
    invalidateCachePrefix("analytics:");
    invalidateCachePrefix(`records:student:${existing.studentId.toString()}`);
    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/academic-records/:id error:", error);
    return res.status(500).json({ error: "Failed to delete academic record" });
  }
});

export default router;
