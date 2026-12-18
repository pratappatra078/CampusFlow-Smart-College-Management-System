import { Router } from "express";
import mongoose from "mongoose";
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { Student } from "../models/Student.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { invalidateCachePrefix } from "../utils/cache.js";
import { enrollmentSchema, formatZodError } from "../utils/validation.js";

const router = Router();

router.post("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    const parsed = enrollmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const { studentId, courseId } = parsed.data;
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
        .json({ error: "Teachers can only enroll students in their own courses" });
    }

    const enrolledCount = await Enrollment.countDocuments({ courseId });
    if (enrolledCount >= course.maxCapacity) {
      return res
        .status(409)
        .json({ error: "Course has reached maximum enrollment capacity" });
    }

    const enrollment = await Enrollment.create({ studentId, courseId });
    invalidateCachePrefix("courses:");
    invalidateCachePrefix("analytics:");
    return res.status(201).json({ enrollment });
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({ error: "Student is already enrolled in this course" });
    }
    console.error("POST /api/enrollments error:", error);
    return res.status(500).json({ error: "Failed to enroll student" });
  }
});

router.delete("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    const studentId = String(req.query.studentId || "");
    const courseId = String(req.query.courseId || "");

    if (!studentId || !courseId) {
      return res
        .status(400)
        .json({ error: "studentId and courseId are required" });
    }
    if (
      !mongoose.Types.ObjectId.isValid(studentId) ||
      !mongoose.Types.ObjectId.isValid(courseId)
    ) {
      return res.status(400).json({ error: "Invalid studentId or courseId" });
    }

    const course = await Course.findById(courseId).lean();
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }

    if (
      req.user.role === "TEACHER" &&
      course.teacherId?.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        error: "Teachers can only manage enrollments for their own courses",
      });
    }

    const deleted = await Enrollment.findOneAndDelete({ studentId, courseId });
    if (!deleted) {
      return res.status(404).json({ error: "Enrollment record not found" });
    }

    invalidateCachePrefix("courses:");
    invalidateCachePrefix("analytics:");
    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/enrollments error:", error);
    return res.status(500).json({ error: "Failed to remove enrollment" });
  }
});

export default router;
