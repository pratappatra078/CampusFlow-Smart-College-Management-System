import mongoose from "mongoose";

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    priority: {
      type: String,
      enum: ["HIGH", "NORMAL", "EVENT"],
      default: "NORMAL",
      index: true,
    },
    audience: {
      type: String,
      enum: ["ALL", "STUDENTS", "TEACHERS"],
      default: "ALL",
      index: true,
    },
    eventDate: { type: Date, default: null },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

export const Announcement = mongoose.model("Announcement", announcementSchema);
