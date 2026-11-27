import mongoose from 'mongoose';

const noticeSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['Exam', 'Academic', 'General', 'Event', 'Urgent'],
      default: 'General',
    },
    targetRole: {
      type: String,
      enum: ['all', 'student', 'faculty'],
      default: 'all',
    },
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    date: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Notice', noticeSchema);
