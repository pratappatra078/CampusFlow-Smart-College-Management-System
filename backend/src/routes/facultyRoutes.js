import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { upload, detectNoteFormat } from '../middleware/upload.js';
import User from '../models/User.js';
import Course from '../models/Course.js';
import Mark from '../models/Mark.js';
import Note from '../models/Note.js';
import Attendance from '../models/Attendance.js';
import Notice from '../models/Notice.js';
import Exam from '../models/Exam.js';
import Timetable from '../models/Timetable.js';
import CalendarEvent from '../models/CalendarEvent.js';
import { calculateGrade, computeStudentCgpa, computePerformanceBreakdown } from '../utils/gradeUtils.js';

const router = express.Router();

router.use(protect, authorize('faculty', 'admin'));

// Helper: get courses managed by this faculty (or all courses for admin)
const getManagedCourses = async (user) => {
  if (user.role === 'admin') {
    return Course.find().populate('faculty', 'name email memberId');
  }
  return Course.find({ faculty: user._id }).populate('faculty', 'name email memberId');
};

// GET /api/faculty/overview
router.get('/overview', async (req, res) => {
  try {
    const courses = await getManagedCourses(req.user);
    const courseIds = courses.map((c) => c._id);

    const studentFilter =
      req.user.role === 'admin'
        ? { role: 'student' }
        : {
            role: 'student',
            $or: [
              { _id: { $in: courses.flatMap((c) => c.students) } },
              { department: req.user.department },
            ],
          };

    const [students, marks, notes, notices, exams, timetable, calendarEvents, attendance] =
      await Promise.all([
        User.find(studentFilter).sort({ name: 1 }),
        Mark.find(req.user.role === 'admin' ? {} : { course: { $in: courseIds } })
          .populate('student', 'name email memberId department semester')
          .populate('course', 'code name')
          .populate('faculty', 'name')
          .sort({ updatedAt: -1 }),
        Note.find(req.user.role === 'admin' ? {} : { $or: [{ uploadedBy: req.user._id }, { course: { $in: courseIds } }] })
          .populate('course', 'code name')
          .populate('uploadedBy', 'name role')
          .sort({ createdAt: -1 }),
        Notice.find().populate('postedBy', 'name role').sort({ date: -1 }),
        Exam.find(req.user.role === 'admin' ? {} : { course: { $in: courseIds } })
          .populate('course', 'code name')
          .sort({ date: 1 }),
        Timetable.find(req.user.role === 'admin' ? {} : { $or: [{ faculty: req.user._id }, { course: { $in: courseIds } }] })
          .populate('course', 'code name')
          .populate('faculty', 'name'),
        CalendarEvent.find().sort({ date: 1 }),
        Attendance.find(req.user.role === 'admin' ? {} : { course: { $in: courseIds } })
          .populate('student', 'name memberId email')
          .populate('course', 'code name'),
      ]);

    const performance = computePerformanceBreakdown(marks);

    res.json({
      profile: req.user,
      stats: {
        assignedCourses: courses.length,
        totalStudents: students.length,
        marksPublished: marks.length,
        notesShared: notes.length,
        avgScore: performance.overallPct,
      },
      performance,
      courses,
      students,
      marks,
      notes,
      notices,
      exams,
      timetable,
      calendarEvents,
      attendance,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to load faculty overview' });
  }
});

// GET /api/faculty/students
router.get('/students', async (req, res) => {
  try {
    const courses = await getManagedCourses(req.user);
    const studentIds = [...new Set(courses.flatMap((c) => c.students.map(String)))];
    const query =
      req.user.role === 'admin'
        ? { role: 'student' }
        : {
            role: 'student',
            $or: [{ _id: { $in: studentIds } }, { department: req.user.department }],
          };

    const students = await User.find(query).sort({ name: 1 });
    const allMarks = await Mark.find({ student: { $in: students.map((s) => s._id) } });
    const allAttendance = await Attendance.find({ student: { $in: students.map((s) => s._id) } });

    const enriched = students.map((s) => {
      const sMarks = allMarks.filter((m) => String(m.student) === String(s._id));
      const sAtt = allAttendance.filter((a) => String(a.student) === String(s._id));
      const attended = sAtt.reduce((sum, a) => sum + a.attendedClasses, 0);
      const total = sAtt.reduce((sum, a) => sum + a.totalClasses, 0);
      const enrolledCourses = courses.filter((c) =>
        c.students.some((sid) => String(sid) === String(s._id))
      );

      return {
        ...s.toObject(),
        cgpa: computeStudentCgpa(sMarks),
        marksCount: sMarks.length,
        attendancePct: total > 0 ? Math.round((attended / total) * 100) : 0,
        enrolledCourses: enrolledCourses.map((c) => ({ _id: c._id, code: c.code, name: c.name })),
      };
    });

    res.json({ students: enriched, courses });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch students' });
  }
});

// POST /api/faculty/students - Add a new student and optionally enroll in courses
router.post('/students', async (req, res) => {
  try {
    const { name, email, password, dob, department, semester, phone, guardianName, courseIds } = req.body;
    if (!name || !email || !dob) {
      return res.status(400).json({ message: 'Name, email, and date of birth are required' });
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return res.status(409).json({ message: 'A user with this email already exists' });
    }

    const student = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password || 'Student@123',
      dob: new Date(dob),
      role: 'student',
      department: department || req.user.department || 'B.Tech CSE',
      semester: semester || '3rd Year',
      phone: phone || '',
      guardianName: guardianName || '',
    });

    if (Array.isArray(courseIds) && courseIds.length > 0) {
      await Course.updateMany(
        { _id: { $in: courseIds } },
        { $addToSet: { students: student._id } }
      );
    } else {
      const managed = await getManagedCourses(req.user);
      if (managed.length > 0) {
        await Course.updateMany(
          { _id: { $in: managed.map((c) => c._id) } },
          { $addToSet: { students: student._id } }
        );
      }
    }

    res.status(201).json({ student, message: 'Student created and enrolled successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to create student' });
  }
});

// PUT /api/faculty/students/:id - Update student details & course enrollments
router.put('/students/:id', async (req, res) => {
  try {
    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    const { name, department, semester, phone, guardianName, address, dob, isActive, courseIds } = req.body;
    if (name) student.name = name.trim();
    if (department) student.department = department;
    if (semester) student.semester = semester;
    if (phone !== undefined) student.phone = phone;
    if (guardianName !== undefined) student.guardianName = guardianName;
    if (address !== undefined) student.address = address;
    if (dob) student.dob = new Date(dob);
    if (typeof isActive === 'boolean') student.isActive = isActive;

    await student.save();

    if (Array.isArray(courseIds)) {
      const managed = await getManagedCourses(req.user);
      const managedIds = managed.map((c) => c._id);
      await Course.updateMany(
        { _id: { $in: managedIds } },
        { $pull: { students: student._id } }
      );
      await Course.updateMany(
        { _id: { $in: courseIds } },
        { $addToSet: { students: student._id } }
      );
    }

    res.json({ student, message: 'Student record updated' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update student' });
  }
});

// MARKS MANAGEMENT
router.post('/marks', async (req, res) => {
  try {
    const { student, course, examType, score, maxScore, remarks, examDate } = req.body;
    if (!student || !course || score === undefined) {
      return res.status(400).json({ message: 'Student, course, and score are required' });
    }

    const numericScore = Number(score);
    const numericMax = Number(maxScore || 100);
    if (numericScore < 0 || numericScore > numericMax) {
      return res.status(400).json({ message: `Score must be between 0 and ${numericMax}` });
    }

    const mark = await Mark.create({
      student,
      course,
      faculty: req.user._id,
      examType: examType || 'Mid Sem',
      score: numericScore,
      maxScore: numericMax,
      grade: calculateGrade(numericScore, numericMax),
      remarks: remarks || '',
      examDate: examDate ? new Date(examDate) : new Date(),
    });

    const populated = await Mark.findById(mark._id)
      .populate('student', 'name email memberId')
      .populate('course', 'code name')
      .populate('faculty', 'name');

    res.status(201).json({ mark: populated, message: 'Marks saved successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to save marks' });
  }
});

router.put('/marks/:id', async (req, res) => {
  try {
    const mark = await Mark.findById(req.params.id);
    if (!mark) return res.status(404).json({ message: 'Mark record not found' });

    const { score, maxScore, examType, remarks, examDate } = req.body;
    if (examType) mark.examType = examType;
    if (maxScore !== undefined) mark.maxScore = Number(maxScore);
    if (score !== undefined) mark.score = Number(score);
    if (remarks !== undefined) mark.remarks = remarks;
    if (examDate) mark.examDate = new Date(examDate);
    mark.grade = calculateGrade(mark.score, mark.maxScore);

    await mark.save();
    const populated = await Mark.findById(mark._id)
      .populate('student', 'name email memberId')
      .populate('course', 'code name')
      .populate('faculty', 'name');

    res.json({ mark: populated, message: 'Marks updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update marks' });
  }
});

router.delete('/marks/:id', async (req, res) => {
  try {
    const mark = await Mark.findByIdAndDelete(req.params.id);
    if (!mark) return res.status(404).json({ message: 'Mark record not found' });
    res.json({ message: 'Mark record deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete mark' });
  }
});

// NOTES MANAGEMENT ("give notes" - PDF & Word)
const handleNoteUpload = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Invalid file format. Only PDF and Word files are allowed.' });
    }
    next();
  });
};

router.post('/notes', handleNoteUpload, async (req, res) => {
  try {
    const { title, course, topic, description, content, fileFormat } = req.body;
    if (!title || !course) {
      return res.status(400).json({ message: 'Note title and course are required' });
    }

    const resolvedFormat = req.file
      ? detectNoteFormat(req.file.originalname)
      : fileFormat === 'Word'
      ? 'Word'
      : 'PDF';

    const noteData = {
      title: title.trim(),
      course,
      topic: topic || 'Lecture Notes',
      description: description || '',
      content: content || '',
      fileFormat: resolvedFormat,
      uploadedBy: req.user._id,
    };

    if (req.file) {
      noteData.fileUrl = `/uploads/${req.file.filename}`;
      noteData.fileName = req.file.originalname;
      noteData.fileSize = `${Math.max(1, Math.round(req.file.size / 1024))} KB`;
    }

    const note = await Note.create(noteData);
    const populated = await Note.findById(note._id)
      .populate('course', 'code name')
      .populate('uploadedBy', 'name email role');

    res.status(201).json({ note: populated, message: 'Study note published successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to publish note' });
  }
});

router.put('/notes/:id', handleNoteUpload, async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) return res.status(404).json({ message: 'Note not found' });

    const { title, course, topic, description, content, fileFormat } = req.body;
    if (title) note.title = title.trim();
    if (course) note.course = course;
    if (topic !== undefined) note.topic = topic;
    if (description !== undefined) note.description = description;
    if (content !== undefined) note.content = content;
    if (fileFormat === 'PDF' || fileFormat === 'Word') note.fileFormat = fileFormat;
    if (req.file) {
      note.fileUrl = `/uploads/${req.file.filename}`;
      note.fileName = req.file.originalname;
      note.fileSize = `${Math.max(1, Math.round(req.file.size / 1024))} KB`;
      note.fileFormat = detectNoteFormat(req.file.originalname);
    }

    await note.save();
    const populated = await Note.findById(note._id)
      .populate('course', 'code name')
      .populate('uploadedBy', 'name email role');

    res.json({ note: populated, message: 'Note updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update note' });
  }
});

router.delete('/notes/:id', async (req, res) => {
  try {
    const note = await Note.findByIdAndDelete(req.params.id);
    if (!note) return res.status(404).json({ message: 'Note not found' });
    res.json({ message: 'Note deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete note' });
  }
});

// ATTENDANCE MANAGEMENT
router.post('/attendance', async (req, res) => {
  try {
    const { student, course, attendedClasses, totalClasses } = req.body;
    if (!student || !course) {
      return res.status(400).json({ message: 'Student and course are required' });
    }

    const attended = Math.max(0, Number(attendedClasses ?? 0));
    const total = Math.max(attended, Number(totalClasses ?? 0));

    const record = await Attendance.findOneAndUpdate(
      { student, course },
      {
        attendedClasses: attended,
        totalClasses: total,
        lastUpdatedBy: req.user._id,
      },
      { new: true, upsert: true }
    )
      .populate('student', 'name memberId email')
      .populate('course', 'code name');

    res.json({ attendance: record, message: 'Attendance updated' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update attendance' });
  }
});

// POST /api/faculty/notices - Faculty & Admin can post notices
router.post('/notices', async (req, res) => {
  try {
    const { title, content, category, targetRole, date } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: 'Title and content are required' });
    }
    const notice = await Notice.create({
      title: title.trim(),
      content: content.trim(),
      category: category || 'Academic',
      targetRole: targetRole || 'all',
      postedBy: req.user._id,
      date: date ? new Date(date) : new Date(),
    });
    const populated = await Notice.findById(notice._id).populate('postedBy', 'name role');
    res.status(201).json({ notice: populated, message: 'Notice posted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to post notice' });
  }
});

export default router;
