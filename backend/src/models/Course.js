import mongoose from "mongoose";

const courseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    department: { type: String, required: true, index: true },
    credits: { type: Number, default: 3, min: 1, max: 10 },
    semester: { type: String, required: true },
    schedule: { type: String, default: null },
    room: { type: String, default: null },
    maxCapacity: { type: Number, default: 60, min: 1, max: 500 },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

export const Course = mongoose.model("Course", courseSchema);
