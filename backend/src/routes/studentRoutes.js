import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import User from '../models/User.js';
import Course from '../models/Course.js';
import Mark from '../models/Mark.js';
import Note from '../models/Note.js';
import Attendance from '../models/Attendance.js';
import Notice from '../models/Notice.js';
import Exam from '../models/Exam.js';
import Timetable from '../models/Timetable.js';
import CalendarEvent from '../models/CalendarEvent.js';
import Feedback from '../models/Feedback.js';
import { computeStudentCgpa, computePerformanceBreakdown } from '../utils/gradeUtils.js';

const router = express.Router();

// GET /api/student/overview - Returns complete student portal data
router.get('/overview', protect, authorize('student', 'admin'), async (req, res) => {
  try {
    const studentId = req.query.studentId && req.user.role === 'admin' ? req.query.studentId : req.user._id;
    const student = await User.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const [courses, marks, attendanceRecords, notices, exams, timetable, calendarEvents, feedbacks] =
      await Promise.all([
        Course.find({ students: student._id }).populate('faculty', 'name email memberId department'),
        Mark.find({ student: student._id })
          .populate('course', 'code name credits')
          .populate('faculty', 'name email')
          .sort({ examDate: -1, createdAt: -1 }),
        Attendance.find({ student: student._id }).populate('course', 'code name credits'),
        Notice.find({ targetRole: { $in: ['all', 'student'] } })
          .populate('postedBy', 'name role')
          .sort({ date: -1 }),
        Exam.find().populate('course', 'code name').sort({ date: 1 }),
        Timetable.find()
          .populate('course', 'code name')
          .populate('faculty', 'name')
          .sort({ startTime: 1 }),
        CalendarEvent.find().sort({ date: 1 }),
        Feedback.find({ user: student._id }).sort({ createdAt: -1 }),
      ]);

    const courseIds = courses.map((c) => c._id);
    const notes = await Note.find({ course: { $in: courseIds } })
      .populate('course', 'code name')
      .populate('uploadedBy', 'name email role')
      .sort({ createdAt: -1 });

    // Compute CGPA & rank among all students
    const cgpa = computeStudentCgpa(marks);
    const performance = computePerformanceBreakdown(marks);

    const allStudents = await User.find({ role: 'student', isActive: true }).select('_id');
    const allMarks = await Mark.find({ student: { $in: allStudents.map((s) => s._id) } });
    const cgpaByStudent = allStudents.map((s) => {
      const sMarks = allMarks.filter((m) => String(m.student) === String(s._id));
      return { id: String(s._id), cgpa: computeStudentCgpa(sMarks) };
    });
    cgpaByStudent.sort((a, b) => b.cgpa - a.cgpa);
    const rankIndex = cgpaByStudent.findIndex((item) => item.id === String(student._id));
    const overallRank = rankIndex >= 0 ? rankIndex + 1 : 1;

    // Overall attendance %
    const totalAttended = attendanceRecords.reduce((s, r) => s + r.attendedClasses, 0);
    const totalHeld = attendanceRecords.reduce((s, r) => s + r.totalClasses, 0);
    const attendancePct = totalHeld > 0 ? Math.round((totalAttended / totalHeld) * 100) : 0;

    // Filter exams & timetable relevant to student's enrolled courses (or all if none)
    const courseIdSet = new Set(courseIds.map(String));
    const studentExams = courseIdSet.size > 0
      ? exams.filter((e) => e.course && courseIdSet.has(String(e.course._id)))
      : exams;
    const studentTimetable = courseIdSet.size > 0
      ? timetable.filter((t) => t.course && courseIdSet.has(String(t.course._id)))
      : timetable;

    res.json({
      profile: student,
      stats: {
        cgpa,
        coursesEnrolled: courses.length,
        examsCompleted: studentExams.filter((e) => e.status === 'Completed').length || marks.length,
        overallRank,
        totalStudents: Math.max(allStudents.length, 1),
        attendancePct,
      },
      performance,
      courses,
      marks,
      attendance: attendanceRecords,
      notes,
      notices,
      exams: studentExams,
      timetable: studentTimetable,
      calendarEvents,
      feedbacks,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to load student overview' });
  }
});

export default router;
