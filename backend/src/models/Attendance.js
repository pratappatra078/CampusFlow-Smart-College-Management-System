import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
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
    attendedClasses: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalClasses: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

attendanceSchema.index({ student: 1, course: 1 }, { unique: true });

export default mongoose.model('Attendance', attendanceSchema);
