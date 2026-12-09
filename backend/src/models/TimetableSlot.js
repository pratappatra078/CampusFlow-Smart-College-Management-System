import mongoose from "mongoose";

const timetableSlotSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },
    day: {
      type: String,
      enum: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
      required: true,
      index: true,
    },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    room: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["LECTURE", "LAB", "SEMINAR"],
      default: "LECTURE",
    },
  },
  { timestamps: true }
);

export const TimetableSlot = mongoose.model("TimetableSlot", timetableSlotSchema);
