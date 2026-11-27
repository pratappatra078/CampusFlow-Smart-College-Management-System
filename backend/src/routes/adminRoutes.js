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
import { computePerformanceBreakdown } from '../utils/gradeUtils.js';

const router = express.Router();

router.use(protect, authorize('admin'));

// GET /api/admin/overview - Complete system overview
router.get('/overview', async (req, res) => {
  try {
    const [
      users,
      courses,
      marks,
      notes,
      notices,
      exams,
      timetable,
      calendarEvents,
      feedbacks,
      attendance,
    ] = await Promise.all([
      User.find().sort({ createdAt: -1 }),
      Course.find()
        .populate('faculty', 'name email memberId')
        .populate('students', 'name email memberId')
        .sort({ code: 1 }),
      Mark.find()
        .populate('student', 'name email memberId')
        .populate('course', 'code name')
        .populate('faculty', 'name')
        .sort({ updatedAt: -1 }),
      Note.find()
        .populate('course', 'code name')
        .populate('uploadedBy', 'name role')
        .sort({ createdAt: -1 }),
      Notice.find().populate('postedBy', 'name role').sort({ date: -1 }),
      Exam.find().populate('course', 'code name').sort({ date: 1 }),
      Timetable.find().populate('course', 'code name').populate('faculty', 'name'),
      CalendarEvent.find().sort({ date: 1 }),
      Feedback.find().populate('user', 'name email role memberId').sort({ createdAt: -1 }),
      Attendance.find().populate('student', 'name memberId').populate('course', 'code name'),
    ]);

    const studentsCount = users.filter((u) => u.role === 'student').length;
    const facultyCount = users.filter((u) => u.role === 'faculty').length;
    const adminsCount = users.filter((u) => u.role === 'admin').length;
    const performance = computePerformanceBreakdown(marks);

    res.json({
      profile: req.user,
      stats: {
        totalStudents: studentsCount,
        totalFaculty: facultyCount,
        totalAdmins: adminsCount,
        totalCourses: courses.length,
        totalMarks: marks.length,
        totalNotes: notes.length,
        totalNotices: notices.length,
        pendingFeedbacks: feedbacks.filter((f) => f.status === 'Pending').length,
      },
      performance,
      users,
      courses,
      marks,
      notes,
      notices,
      exams,
      timetable,
      calendarEvents,
      feedbacks,
      attendance,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to load admin overview' });
  }
});

// USERS CRUD
router.get('/users', async (req, res) => {
  try {
    const filter = req.query.role ? { role: req.query.role } : {};
    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json({ users });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/users', async (req, res) => {
  try {
    const { name, email, password, dob, role, department, semester, phone, guardianName } = req.body;
    if (!name || !email || !dob) {
      return res.status(400).json({ message: 'Name, email, and date of birth are required' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password || 'Campus@123',
      dob: new Date(dob),
      role: ['student', 'faculty', 'admin'].includes(role) ? role : 'student',
      department: department || 'B.Tech CSE',
      semester: semester || (role === 'student' ? '3rd Year' : 'Staff'),
      phone: phone || '',
      guardianName: guardianName || '',
    });

    res.status(201).json({ user, message: 'User created successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { name, email, dob, role, department, semester, phone, guardianName, isActive, password } =
      req.body;
    if (name) user.name = name.trim();
    if (email) user.email = email.toLowerCase().trim();
    if (dob) user.dob = new Date(dob);
    if (['student', 'faculty', 'admin'].includes(role)) user.role = role;
    if (department !== undefined) user.department = department;
    if (semester !== undefined) user.semester = semester;
    if (phone !== undefined) user.phone = phone;
    if (guardianName !== undefined) user.guardianName = guardianName;
    if (typeof isActive === 'boolean') user.isActive = isActive;
    if (password && password.length >= 6) user.password = password;

    await user.save();
    const clean = await User.findById(user._id);
    res.json({ user: clean, message: 'User updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'Cannot delete your own active admin account' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    await Promise.all([
      Course.updateMany({}, { $pull: { students: user._id } }),
      Mark.deleteMany({ student: user._id }),
      Attendance.deleteMany({ student: user._id }),
      Feedback.deleteMany({ user: user._id }),
    ]);

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// COURSES CRUD
router.post('/courses', async (req, res) => {
  try {
    const { code, name, department, semester, credits, faculty, students, schedule, description } =
      req.body;
    if (!code || !name) {
      return res.status(400).json({ message: 'Course code and name are required' });
    }
    const course = await Course.create({
      code: code.toUpperCase().trim(),
      name: name.trim(),
      department: department || 'B.Tech CSE',
      semester: semester || '3rd Year',
      credits: Number(credits || 4),
      faculty: faculty || undefined,
      students: Array.isArray(students) ? students : [],
      schedule: schedule || 'Mon, Wed 10:00 AM',
      description: description || '',
    });
    const populated = await Course.findById(course._id)
      .populate('faculty', 'name email memberId')
      .populate('students', 'name email memberId');
    res.status(201).json({ course: populated, message: 'Course created successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/courses/:id', async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const { code, name, department, semester, credits, faculty, students, schedule, description } =
      req.body;
    if (code) course.code = code.toUpperCase().trim();
    if (name) course.name = name.trim();
    if (department !== undefined) course.department = department;
    if (semester !== undefined) course.semester = semester;
    if (credits !== undefined) course.credits = Number(credits);
    if (faculty !== undefined) course.faculty = faculty || null;
    if (Array.isArray(students)) course.students = students;
    if (schedule !== undefined) course.schedule = schedule;
    if (description !== undefined) course.description = description;

    await course.save();
    const populated = await Course.findById(course._id)
      .populate('faculty', 'name email memberId')
      .populate('students', 'name email memberId');
    res.json({ course: populated, message: 'Course updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/courses/:id', async (req, res) => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found' });
    await Promise.all([
      Mark.deleteMany({ course: course._id }),
      Note.deleteMany({ course: course._id }),
      Attendance.deleteMany({ course: course._id }),
      Exam.deleteMany({ course: course._id }),
      Timetable.deleteMany({ course: course._id }),
    ]);
    res.json({ message: 'Course deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// EXAMS CRUD
router.post('/exams', async (req, res) => {
  try {
    const { title, course, examType, date, time, room, status } = req.body;
    if (!title || !course || !date) {
      return res.status(400).json({ message: 'Title, course, and date are required' });
    }
    const exam = await Exam.create({
      title,
      course,
      examType: examType || 'Mid Sem',
      date: new Date(date),
      time: time || '10:00 AM - 01:00 PM',
      room: room || 'Block A - 301',
      status: status || 'Upcoming',
    });
    const populated = await Exam.findById(exam._id).populate('course', 'code name');
    res.status(201).json({ exam: populated, message: 'Exam scheduled' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/exams/:id', async (req, res) => {
  try {
    const exam = await Exam.findByIdAndUpdate(req.params.id, req.body, { new: true }).populate(
      'course',
      'code name'
    );
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    res.json({ exam, message: 'Exam updated' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/exams/:id', async (req, res) => {
  try {
    await Exam.findByIdAndDelete(req.params.id);
    res.json({ message: 'Exam deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// TIMETABLE CRUD
router.post('/timetable', async (req, res) => {
  try {
    const slot = await Timetable.create(req.body);
    const populated = await Timetable.findById(slot._id)
      .populate('course', 'code name')
      .populate('faculty', 'name');
    res.status(201).json({ slot: populated, message: 'Timetable slot added' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/timetable/:id', async (req, res) => {
  try {
    await Timetable.findByIdAndDelete(req.params.id);
    res.json({ message: 'Timetable slot removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// CALENDAR EVENTS CRUD
router.post('/calendar', async (req, res) => {
  try {
    const { title, date, type, description } = req.body;
    const event = await CalendarEvent.create({
      title,
      date: new Date(date),
      type: type || 'event',
      description: description || '',
    });
    res.status(201).json({ event, message: 'Calendar event added' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/calendar/:id', async (req, res) => {
  try {
    await CalendarEvent.findByIdAndDelete(req.params.id);
    res.json({ message: 'Calendar event deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// NOTICES DELETE
router.delete('/notices/:id', async (req, res) => {
  try {
    await Notice.findByIdAndDelete(req.params.id);
    res.json({ message: 'Notice deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// FEEDBACK MANAGEMENT
router.put('/feedbacks/:id', async (req, res) => {
  try {
    const { status, adminReply } = req.body;
    const fb = await Feedback.findByIdAndUpdate(
      req.params.id,
      { status, adminReply },
      { new: true }
    ).populate('user', 'name email role memberId');
    if (!fb) return res.status(404).json({ message: 'Feedback not found' });
    res.json({ feedback: fb, message: 'Feedback updated' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
