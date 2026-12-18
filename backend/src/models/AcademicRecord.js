import mongoose from "mongoose";

const academicRecordSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },
    assessment: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["EXAM", "QUIZ", "ASSIGNMENT", "LAB", "PROJECT"],
      default: "EXAM",
    },
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, default: 100, min: 1 },
    grade: { type: String, required: true },
    gpaPoints: { type: Number, required: true },
    semester: { type: String, required: true, index: true },
    remarks: { type: String, default: null },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

academicRecordSchema.index({ studentId: 1, recordedAt: -1 });
academicRecordSchema.index({ courseId: 1, recordedAt: -1 });
academicRecordSchema.index({ semester: 1, category: 1, recordedAt: -1 });

export const AcademicRecord = mongoose.model("AcademicRecord", academicRecordSchema);
