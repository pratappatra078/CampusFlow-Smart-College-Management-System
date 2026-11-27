import mongoose from 'mongoose';
import { calculateGrade } from '../utils/gradeUtils.js';

const markSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    examType: {
      type: String,
      enum: ['Mid Sem', 'End Sem', 'Quiz', 'Assignment', 'Lab'],
      default: 'Mid Sem',
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    maxScore: {
      type: Number,
      default: 100,
      min: 1,
    },
    grade: {
      type: String,
    },
    remarks: {
      type: String,
      default: '',
    },
    examDate: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

markSchema.pre('save', function (next) {
  this.grade = calculateGrade(this.score, this.maxScore);
  next();
});

export default mongoose.model('Mark', markSchema);
