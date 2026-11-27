import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Course from '../models/Course.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || 'campusflow_super_secret_jwt_key_2026', {
    expiresIn: '7d',
  });

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  dob: user.dob,
  role: user.role,
  memberId: user.memberId,
  department: user.department,
  semester: user.semester,
  phone: user.phone,
  address: user.address,
  guardianName: user.guardianName,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, dob, role, department, semester } = req.body;

    if (!name || !email || !password || !dob) {
      return res.status(400).json({
        message: 'Name, email, password, and date of birth are all required',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const validRoles = ['student', 'faculty', 'admin'];
    const assignedRole = validRoles.includes(role) ? role : 'student';

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      dob: new Date(dob),
      role: assignedRole,
      department: department || 'B.Tech CSE',
      semester: assignedRole === 'student' ? semester || '3rd Year' : semester || 'Faculty',
    });

    // Automatically enroll newly registered students in existing department courses so their portal isn't empty
    if (assignedRole === 'student') {
      await Course.updateMany(
        { department: user.department },
        { $addToSet: { students: user._id } }
      );
    }

    const token = generateToken(user._id);
    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated. Contact administrator.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = generateToken(user._id);
    res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Login failed' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

// PUT /api/auth/me
router.put('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { name, dob, phone, address, guardianName, department, semester, password } = req.body;
    if (name) user.name = name.trim();
    if (dob) user.dob = new Date(dob);
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (guardianName !== undefined) user.guardianName = guardianName;
    if (department) user.department = department;
    if (semester) user.semester = semester;
    if (password && password.length >= 6) user.password = password;

    await user.save();
    res.json({ user: sanitizeUser(user), message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update profile' });
  }
});

export default router;
