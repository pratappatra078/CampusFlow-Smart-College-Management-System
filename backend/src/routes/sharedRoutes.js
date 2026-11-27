import express from 'express';
import path from 'path';
import fs from 'fs';
import { protect } from '../middleware/auth.js';
import Course from '../models/Course.js';
import Notice from '../models/Notice.js';
import Exam from '../models/Exam.js';
import Timetable from '../models/Timetable.js';
import CalendarEvent from '../models/CalendarEvent.js';
import Note from '../models/Note.js';
import Feedback from '../models/Feedback.js';
import User from '../models/User.js';
import { buildPdfBuffer, buildWordBuffer } from '../utils/noteExport.js';

const router = express.Router();

router.use(protect);

router.get('/courses', async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'student') filter = { students: req.user._id };
    if (req.user.role === 'faculty') filter = { faculty: req.user._id };
    const courses = await Course.find(filter)
      .populate('faculty', 'name email memberId')
      .populate('students', 'name email memberId');
    res.json({ courses });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/notices', async (req, res) => {
  try {
    const filter =
      req.user.role === 'admin'
        ? {}
        : { targetRole: { $in: ['all', req.user.role] } };
    const notices = await Notice.find(filter)
      .populate('postedBy', 'name role')
      .sort({ date: -1 });
    res.json({ notices });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/exams', async (req, res) => {
  try {
    const exams = await Exam.find().populate('course', 'code name').sort({ date: 1 });
    res.json({ exams });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/timetable', async (req, res) => {
  try {
    const timetable = await Timetable.find()
      .populate('course', 'code name')
      .populate('faculty', 'name');
    res.json({ timetable });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/calendar', async (req, res) => {
  try {
    const events = await CalendarEvent.find().sort({ date: 1 });
    res.json({ events });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/notes', async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'student') {
      const enrolled = await Course.find({ students: req.user._id }).select('_id');
      filter = { course: { $in: enrolled.map((c) => c._id) } };
    } else if (req.user.role === 'faculty') {
      const assigned = await Course.find({ faculty: req.user._id }).select('_id');
      filter = { $or: [{ uploadedBy: req.user._id }, { course: { $in: assigned.map((c) => c._id) } }] };
    }
    const notes = await Note.find(filter)
      .populate('course', 'code name')
      .populate('uploadedBy', 'name email role')
      .sort({ createdAt: -1 });
    res.json({ notes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/notes/:id/download', async (req, res) => {
  try {
    const note = await Note.findById(req.params.id)
      .populate('course', 'code name')
      .populate('uploadedBy', 'name email role');
    if (!note) return res.status(404).json({ message: 'Note not found' });

    const requested = (req.query.format || '').toLowerCase();
    const safeTitle = (note.title || 'study-note').replace(/[^a-zA-Z0-9_-]+/g, '_');

    // If an uploaded PDF/Word file exists and either no explicit conversion is requested or format matches
    if (note.fileUrl && !requested) {
      const filePath = path.resolve(note.fileUrl.replace(/^\//, ''));
      if (fs.existsSync(filePath)) {
        return res.download(filePath, note.fileName || path.basename(filePath));
      }
    }

    const useWord = requested === 'word' || requested === 'doc' || requested === 'docx' || (!requested && note.fileFormat === 'Word');
    if (useWord) {
      const buffer = buildWordBuffer(note);
      res.setHeader('Content-Type', 'application/msword');
      res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.doc"`);
      return res.send(buffer);
    }

    const buffer = buildPdfBuffer(note);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.pdf"`);
    return res.send(buffer);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to download note' });
  }
});

router.get('/feedbacks', async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { user: req.user._id };
    const feedbacks = await Feedback.find(filter)
      .populate('user', 'name email role memberId')
      .sort({ createdAt: -1 });
    res.json({ feedbacks });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/feedbacks', async (req, res) => {
  try {
    const { subject, category, message } = req.body;
    if (!subject || !message) {
      return res.status(400).json({ message: 'Subject and message are required' });
    }
    const feedback = await Feedback.create({
      user: req.user._id,
      subject: subject.trim(),
      category: category || 'General',
      message: message.trim(),
    });
    const populated = await Feedback.findById(feedback._id).populate('user', 'name email role');
    res.status(201).json({ feedback: populated, message: 'Feedback submitted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ courses: [], notes: [], notices: [], students: [] });

    const regex = new RegExp(q, 'i');
    const [courses, notes, notices, students] = await Promise.all([
      Course.find({ $or: [{ name: regex }, { code: regex }] }).limit(5),
      Note.find({ $or: [{ title: regex }, { topic: regex }] })
        .populate('course', 'code name')
        .limit(5),
      Notice.find({ $or: [{ title: regex }, { content: regex }] }).limit(5),
      req.user.role !== 'student'
        ? User.find({ role: 'student', $or: [{ name: regex }, { email: regex }, { memberId: regex }] }).limit(5)
        : Promise.resolve([]),
    ]);

    res.json({ courses, notes, notices, students });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
