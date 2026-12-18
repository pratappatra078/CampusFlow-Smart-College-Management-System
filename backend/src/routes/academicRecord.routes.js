import { Router } from "express";
import mongoose from "mongoose";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Course } from "../models/Course.js";
import { Student } from "../models/Student.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import {
  createAcademicRecordSchema,
  formatZodError,
  updateAcademicRecordSchema,
} from "../utils/validation.js";
import { calculateAverageGpa, computeGradeAndGpa } from "../utils/grades.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const courseId = String(req.query.courseId || "").trim();
    const studentId = String(req.query.studentId || "").trim();
    const semester = String(req.query.semester || "").trim();
    const category = String(req.query.category || "").trim();

    const filter = {};
    let taughtCourseIdSet = null;

    if (req.user.role === "STUDENT") {
      if (!req.user.studentId) {
        return res.json({
          records: [],
          summary: { total: 0, averageGpa: 0, averagePercentage: 0 },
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
          .json({ error: "You can only view grades for your assigned courses" });
      }
      filter.courseId = courseId;
    }
    if (studentId && studentId !== "ALL" && req.user.role !== "STUDENT") {
      if (!mongoose.Types.ObjectId.isValid(studentId)) {
        return res.status(400).json({ error: "Invalid student ID" });
      }
      filter.studentId = studentId;
    }
    if (semester && semester !== "ALL") filter.semester = semester;
    if (category && category !== "ALL") filter.category = category;

    const records = await AcademicRecord.find(filter)
      .populate({
        path: "studentId",
        populate: { path: "userId", select: "name email" },
      })
      .populate("courseId", "code title credits")
      .sort({ recordedAt: -1 })
      .lean();

    const formatted = records
      .filter((r) => r.studentId && r.courseId)
      .map((r) => ({
        id: r._id.toString(),
        studentId: r.studentId._id.toString(),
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
        student: {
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

    const averageGpa = calculateAverageGpa(formatted);
    const averagePercentage =
      formatted.length > 0
        ? Math.round(
            (formatted.reduce(
              (acc, r) => acc + (r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0),
              0
            ) /
              formatted.length) *
              10
          ) / 10
        : 0;

    return res.json({
      records: formatted,
      summary: { total: formatted.length, averageGpa, averagePercentage },
    });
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
    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/academic-records/:id error:", error);
    return res.status(500).json({ error: "Failed to delete academic record" });
  }
});

export default router;
