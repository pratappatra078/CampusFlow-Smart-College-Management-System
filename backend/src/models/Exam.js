import mongoose from 'mongoose';

const examSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    examType: {
      type: String,
      enum: ['Mid Sem', 'End Sem', 'Practical', 'Quiz'],
      default: 'Mid Sem',
    },
    date: {
      type: Date,
      required: true,
    },
    time: {
      type: String,
      default: '10:00 AM - 01:00 PM',
    },
    room: {
      type: String,
      default: 'Block A - 301',
    },
    status: {
      type: String,
      enum: ['Upcoming', 'Completed'],
      default: 'Upcoming',
    },
  },
  { timestamps: true }
);

export default mongoose.model('Exam', examSchema);
