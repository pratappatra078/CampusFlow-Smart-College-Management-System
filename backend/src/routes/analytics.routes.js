import { Router } from "express";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Student } from "../models/Student.js";
import { Course } from "../models/Course.js";
import { Enrollment } from "../models/Enrollment.js";
import { Attendance } from "../models/Attendance.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { authenticate } from "../middleware/auth.js";
import { getOrSetCache } from "../utils/cache.js";

const router = Router();

function buildEmptyAnalytics() {
  return {
    kpis: {
      totalStudents: 1,
      activeStudents: 1,
      totalCourses: 0,
      totalTeachers: 0,
      attendanceRate: 100,
      averageGpa: 0,
      totalRecords: 0,
    },
    attendanceTrend: [],
    coursePerformance: [],
    gradeDistribution: [],
    departmentBreakdown: [],
    recentRecords: [],
  };
}

function buildGradeDistribution(gradeBucketMap) {
  return [
    { name: "A / A-", value: gradeBucketMap.get("A") || 0, color: "#10b981" },
    { name: "B+ / B / B-", value: gradeBucketMap.get("B") || 0, color: "#3b82f6" },
    { name: "C+ / C / C-", value: gradeBucketMap.get("C") || 0, color: "#f59e0b" },
    { name: "D / F", value: gradeBucketMap.get("DF") || 0, color: "#ef4444" },
  ].filter((g) => g.value > 0);
}

async function computeAnalyticsForUser({ role, userId, studentId, name }) {
  const isStudent = role === "STUDENT";
  if (isStudent && !studentId) {
    return buildEmptyAnalytics();
  }

  let courseFilter = {};
  if (role === "TEACHER") {
    courseFilter = { teacherId: new mongoose.Types.ObjectId(userId) };
  } else if (isStudent) {
    const myEnrollments = await Enrollment.find({ studentId })
      .select("courseId")
      .lean();
    courseFilter = { _id: { $in: myEnrollments.map((e) => e.courseId) } };
  }

  const courses = await Course.find(courseFilter)
    .select("code title department")
    .sort({ code: 1 })
    .lean();
  const courseIds = courses.map((c) => c._id);

  const attendanceMatch = isStudent
    ? { studentId: new mongoose.Types.ObjectId(studentId) }
    : role === "TEACHER"
      ? { courseId: { $in: courseIds } }
      : {};

  const recordMatch = isStudent
    ? { studentId: new mongoose.Types.ObjectId(studentId) }
    : role === "TEACHER"
      ? { courseId: { $in: courseIds } }
      : {};

  const recentQuery = AcademicRecord.find(recordMatch)
    .populate("courseId", "code title")
    .sort({ recordedAt: -1 })
    .limit(6);

  if (!isStudent) {
    recentQuery.populate({
      path: "studentId",
      populate: { path: "userId", select: "name" },
    });
  }

  const [
    totalStudents,
    activeStudents,
    totalTeachers,
    enrollCountsAgg,
    attendanceStatsAgg,
    attendanceTrendAgg,
    recordSummaryAgg,
    coursePerfAgg,
    gradeDistAgg,
    deptAgg,
    recentRaw,
  ] = await Promise.all([
    isStudent ? Promise.resolve(1) : Student.countDocuments(),
    isStudent ? Promise.resolve(1) : Student.countDocuments({ status: "ACTIVE" }),
    isStudent ? Promise.resolve(0) : User.countDocuments({ role: "TEACHER" }),
    isStudent
      ? Promise.resolve([])
      : Enrollment.aggregate([
          { $match: { courseId: { $in: courseIds } } },
          { $group: { _id: "$courseId", enrolled: { $sum: 1 } } },
        ]),
    Attendance.aggregate([
      { $match: attendanceMatch },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          presentLike: {
            $sum: {
              $cond: [{ $in: ["$status", ["PRESENT", "LATE", "EXCUSED"]] }, 1, 0],
            },
          },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: attendanceMatch },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          present: { $sum: { $cond: [{ $eq: ["$status", "PRESENT"] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ["$status", "LATE"] }, 1, 0] } },
          excused: { $sum: { $cond: [{ $eq: ["$status", "EXCUSED"] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ["$status", "ABSENT"] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 14 },
      { $sort: { _id: 1 } },
    ]),
    AcademicRecord.aggregate([
      { $match: recordMatch },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          averageGpa: { $avg: "$gpaPoints" },
        },
      },
    ]),
    AcademicRecord.aggregate([
      { $match: recordMatch },
      {
        $group: {
          _id: "$courseId",
          avgGpa: { $avg: "$gpaPoints" },
          avgScore: {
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
    AcademicRecord.aggregate([
      { $match: recordMatch },
      {
        $project: {
          tier: {
            $switch: {
              branches: [
                { case: { $in: ["$grade", ["A", "A-"]] }, then: "A" },
                { case: { $in: ["$grade", ["B+", "B", "B-"]] }, then: "B" },
                { case: { $in: ["$grade", ["C+", "C", "C-"]] }, then: "C" },
              ],
              default: "DF",
            },
          },
        },
      },
      { $group: { _id: "$tier", count: { $sum: 1 } } },
    ]),
    isStudent
      ? Promise.resolve([])
      : Student.aggregate([
          { $group: { _id: "$department", students: { $sum: 1 } } },
          { $sort: { students: -1 } },
        ]),
    recentQuery.lean(),
  ]);

  const attSummary = attendanceStatsAgg[0] || { total: 0, presentLike: 0 };
  const attendanceRate =
    attSummary.total > 0
      ? Math.round((attSummary.presentLike / attSummary.total) * 1000) / 10
      : 100;

  const recSummary = recordSummaryAgg[0] || { totalRecords: 0, averageGpa: 0 };
  const averageGpa = Math.round((recSummary.averageGpa || 0) * 100) / 100;

  const dateFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const attendanceTrend = attendanceTrendAgg.map((bucket) => ({
    date: bucket._id,
    label: dateFmt.format(new Date(`${bucket._id}T00:00:00Z`)),
    present: bucket.present,
    late: bucket.late,
    absent: bucket.absent,
    excused: bucket.excused,
    total: bucket.total,
    rate: Math.round(
      ((bucket.present + bucket.late + bucket.excused) / bucket.total) * 100
    ),
  }));

  const enrollCountMap = new Map(
    enrollCountsAgg.map((e) => [e._id.toString(), e.enrolled])
  );
  const perfMap = new Map(coursePerfAgg.map((p) => [p._id.toString(), p]));

  const coursePerformance = courses.map((course) => {
    const cid = course._id.toString();
    const perf = perfMap.get(cid);
    return {
      code: course.code,
      title: course.title,
      department: course.department,
      enrolled: enrollCountMap.get(cid) ?? (isStudent ? 1 : 0),
      avgScore: perf ? Math.round((perf.avgScore || 0) * 10) / 10 : 0,
      avgGpa: perf ? Math.round((perf.avgGpa || 0) * 100) / 100 : 0,
    };
  });

  const gradeBucketMap = new Map(
    gradeDistAgg.map((g) => [g._id, g.count])
  );
  const gradeDistribution = buildGradeDistribution(gradeBucketMap);

  const departmentBreakdown = deptAgg.map((d) => ({
    department: d._id,
    students: d.students,
  }));

  const recentRecords = recentRaw
    .filter((r) => r.courseId && (isStudent || r.studentId))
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
      student: isStudent
        ? { studentCode: "", user: { name } }
        : {
            studentCode: r.studentId.studentCode,
            user: { name: r.studentId.userId?.name ?? "Student" },
          },
    }));

  return {
    kpis: {
      totalStudents,
      activeStudents,
      totalCourses: courses.length,
      totalTeachers,
      attendanceRate,
      averageGpa,
      totalRecords: recSummary.totalRecords,
    },
    attendanceTrend,
    coursePerformance,
    gradeDistribution,
    departmentBreakdown,
    recentRecords,
  };
}

router.get("/", authenticate, async (req, res) => {
  try {
    const { role, userId, studentId, name } = req.user;
    // Cache Admin & Teacher overview briefly (15s) and student dashboard for 10s
    const cacheKey = `analytics:${role}:${userId}:${studentId || "none"}`;
    const ttl = role === "STUDENT" ? 10_000 : 15_000;
    const payload = await getOrSetCache(cacheKey, ttl, () =>
      computeAnalyticsForUser({ role, userId, studentId, name })
    );
    return res.json(payload);
  } catch (error) {
    console.error("GET /api/analytics error:", error);
    return res.status(500).json({ error: "Failed to load dashboard analytics" });
  }
});

export default router;
