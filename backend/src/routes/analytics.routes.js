import { Router } from "express";
import { User } from "../models/User.js";
import { Student } from "../models/Student.js";
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { Attendance } from "../models/Attendance.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { authenticate } from "../middleware/auth.js";
import { calculateAverageGpa } from "../utils/grades.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const { role, userId, studentId } = req.user;

    let courseFilter = {};
    if (role === "TEACHER") {
      courseFilter = { teacherId: userId };
    } else if (role === "STUDENT") {
      if (studentId) {
        const myEnrollments = await Enrollment.find({ studentId })
          .select("courseId")
          .lean();
        courseFilter = { _id: { $in: myEnrollments.map((e) => e.courseId) } };
      } else {
        courseFilter = { _id: { $in: [] } };
      }
    }

    const courses = await Course.find(courseFilter).sort({ code: 1 }).lean();
    const courseIds = courses.map((c) => c._id);

    const attendanceFilter =
      role === "STUDENT"
        ? studentId
          ? { studentId }
          : { _id: { $in: [] } }
        : role === "TEACHER"
          ? { courseId: { $in: courseIds } }
          : {};

    const recordFilter =
      role === "STUDENT"
        ? studentId
          ? { studentId }
          : { _id: { $in: [] } }
        : role === "TEACHER"
          ? { courseId: { $in: courseIds } }
          : {};

    const [
      totalStudents,
      activeStudents,
      totalTeachers,
      enrollments,
      attendances,
      academicRecords,
      deptAgg,
    ] = await Promise.all([
      role === "STUDENT" ? Promise.resolve(1) : Student.countDocuments(),
      role === "STUDENT"
        ? Promise.resolve(1)
        : Student.countDocuments({ status: "ACTIVE" }),
      User.countDocuments({ role: "TEACHER" }),
      Enrollment.find({ courseId: { $in: courseIds } }).select("courseId").lean(),
      Attendance.find(attendanceFilter).sort({ date: 1 }).lean(),
      AcademicRecord.find(recordFilter)
        .populate("courseId", "code title")
        .populate({
          path: "studentId",
          populate: { path: "userId", select: "name" },
        })
        .sort({ recordedAt: -1 })
        .lean(),
      Student.aggregate([
        { $group: { _id: "$department", students: { $sum: 1 } } },
        { $sort: { students: -1 } },
      ]),
    ]);

    const totalAttendance = attendances.length;
    const presentCount = attendances.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "EXCUSED"
    ).length;
    const attendanceRate =
      totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 1000) / 10 : 100;

    const averageGpa = calculateAverageGpa(academicRecords);

    // Attendance trend by date
    const trendMap = new Map();
    for (const entry of attendances) {
      const iso = new Date(entry.date).toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(entry.date));

      const bucket = trendMap.get(iso) ?? {
        date: iso,
        label,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        total: 0,
        rate: 0,
      };
      bucket.total += 1;
      if (entry.status === "PRESENT") bucket.present += 1;
      else if (entry.status === "LATE") bucket.late += 1;
      else if (entry.status === "EXCUSED") bucket.excused += 1;
      else bucket.absent += 1;

      bucket.rate = Math.round(
        ((bucket.present + bucket.late + bucket.excused) / bucket.total) * 100
      );
      trendMap.set(iso, bucket);
    }

    const attendanceTrend = Array.from(trendMap.values()).slice(-14);

    // Course performance
    const coursePerformance = courses.map((course) => {
      const cid = course._id.toString();
      const recs = academicRecords.filter(
        (r) => r.courseId && r.courseId._id.toString() === cid
      );
      const enrolledCount = enrollments.filter(
        (e) => e.courseId.toString() === cid
      ).length;

      const avgScore =
        recs.length > 0
          ? Math.round(
              (recs.reduce(
                (acc, r) => acc + (r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0),
                0
              ) /
                recs.length) *
                10
            ) / 10
          : 0;

      return {
        code: course.code,
        title: course.title,
        department: course.department,
        enrolled: enrolledCount,
        avgScore,
        avgGpa: calculateAverageGpa(recs),
      };
    });

    // Grade distribution
    const gradeCounts = {
      "A / A-": 0,
      "B+ / B / B-": 0,
      "C+ / C / C-": 0,
      "D / F": 0,
    };
    for (const r of academicRecords) {
      if (r.grade.startsWith("A")) gradeCounts["A / A-"] += 1;
      else if (r.grade.startsWith("B")) gradeCounts["B+ / B / B-"] += 1;
      else if (r.grade.startsWith("C")) gradeCounts["C+ / C / C-"] += 1;
      else gradeCounts["D / F"] += 1;
    }

    const gradeDistribution = [
      { name: "A / A-", value: gradeCounts["A / A-"], color: "#10b981" },
      { name: "B+ / B / B-", value: gradeCounts["B+ / B / B-"], color: "#3b82f6" },
      { name: "C+ / C / C-", value: gradeCounts["C+ / C / C-"], color: "#f59e0b" },
      { name: "D / F", value: gradeCounts["D / F"], color: "#ef4444" },
    ].filter((g) => g.value > 0);

    const departmentBreakdown = deptAgg.map((d) => ({
      department: d._id,
      students: d.students,
    }));

    const recentRecords = academicRecords
      .filter((r) => r.courseId && r.studentId)
      .slice(0, 6)
      .map((r) => ({
        id: r._id.toString(),
        assessment: r.assessment,
        category: r.category,
        score: r.score,
        maxScore: r.maxScore,
        grade: r.grade,
        gpaPoints: r.gpaPoints,
        semester: r.semester,
        recordedAt: r.recordedAt,
        course: { code: r.courseId.code, title: r.courseId.title },
        student: {
          studentCode: r.studentId.studentCode,
          user: { name: r.studentId.userId?.name ?? "Student" },
        },
      }));

    return res.json({
      kpis: {
        totalStudents,
        activeStudents,
        totalCourses: courses.length,
        totalTeachers,
        attendanceRate,
        averageGpa,
        totalRecords: academicRecords.length,
      },
      attendanceTrend,
      coursePerformance,
      gradeDistribution,
      departmentBreakdown,
      recentRecords,
    });
  } catch (error) {
    console.error("GET /api/analytics error:", error);
    return res.status(500).json({ error: "Failed to load dashboard analytics" });
  }
});

export default router;
