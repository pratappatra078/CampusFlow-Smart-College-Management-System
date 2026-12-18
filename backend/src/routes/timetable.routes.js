import { Router } from "express";
import mongoose from "mongoose";
import { TimetableSlot } from "../models/TimetableSlot.js";
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { getOrSetCache, invalidateCachePrefix } from "../utils/cache.js";
import {
  createTimetableSlotSchema,
  formatZodError,
} from "../utils/validation.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const onlyMine = req.query.mine === "true";

    if (!onlyMine) {
      const allSlots = await getOrSetCache("timetable:all", 30_000, async () => {
        const slots = await TimetableSlot.find({})
          .populate({
            path: "courseId",
            populate: { path: "teacherId", select: "name" },
          })
          .sort({ startTime: 1 })
          .lean();

        return slots
          .filter((s) => s.courseId)
          .map((s) => ({
            id: s._id.toString(),
            day: s.day,
            startTime: s.startTime,
            endTime: s.endTime,
            room: s.room,
            type: s.type,
            course: {
              id: s.courseId._id.toString(),
              code: s.courseId.code,
              title: s.courseId.title,
              department: s.courseId.department,
              teacherId: s.courseId.teacherId?._id?.toString() ?? null,
              teacherName: s.courseId.teacherId?.name ?? "TBA",
            },
          }));
      });
      return res.json({ slots: allSlots });
    }

    const filter = {};
    if (req.user.role === "TEACHER") {
      const taught = await Course.find({ teacherId: req.user.userId })
        .select("_id")
        .lean();
      filter.courseId = { $in: taught.map((c) => c._id) };
    } else if (req.user.role === "STUDENT") {
      if (req.user.studentId) {
        const enrollments = await Enrollment.find({ studentId: req.user.studentId })
          .select("courseId")
          .lean();
        filter.courseId = { $in: enrollments.map((e) => e.courseId) };
      } else {
        filter.courseId = { $in: [] };
      }
    }

    const slots = await TimetableSlot.find(filter)
      .populate({
        path: "courseId",
        populate: { path: "teacherId", select: "name" },
      })
      .sort({ startTime: 1 })
      .lean();

    return res.json({
      slots: slots
        .filter((s) => s.courseId)
        .map((s) => ({
          id: s._id.toString(),
          day: s.day,
          startTime: s.startTime,
          endTime: s.endTime,
          room: s.room,
          type: s.type,
          course: {
            id: s.courseId._id.toString(),
            code: s.courseId.code,
            title: s.courseId.title,
            department: s.courseId.department,
            teacherId: s.courseId.teacherId?._id?.toString() ?? null,
            teacherName: s.courseId.teacherId?.name ?? "TBA",
          },
        })),
    });
  } catch (error) {
    console.error("GET /api/timetable error:", error);
    return res.status(500).json({ error: "Failed to load timetable" });
  }
});

router.post("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    const parsed = createTimetableSlotSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const course = await Course.findById(parsed.data.courseId).lean();
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }
    if (
      req.user.role === "TEACHER" &&
      course.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "Teachers can only schedule slots for their own courses" });
    }

    const slot = await TimetableSlot.create(parsed.data);
    invalidateCachePrefix("timetable:");

    return res.status(201).json({
      slot: { ...slot.toObject(), id: slot._id.toString() },
    });
  } catch (error) {
    console.error("POST /api/timetable error:", error);
    return res.status(500).json({ error: "Failed to create timetable slot" });
  }
});

router.delete("/:id", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid timetable slot ID" });
    }
    const slot = await TimetableSlot.findById(req.params.id).populate(
      "courseId",
      "teacherId"
    );
    if (!slot) {
      return res.status(404).json({ error: "Timetable slot not found" });
    }
    if (
      req.user.role === "TEACHER" &&
      slot.courseId?.teacherId?.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only delete slots for your own courses" });
    }
    await TimetableSlot.findByIdAndDelete(slot._id);
    invalidateCachePrefix("timetable:");
    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/timetable/:id error:", error);
    return res.status(500).json({ error: "Failed to delete timetable slot" });
  }
});

export default router;
