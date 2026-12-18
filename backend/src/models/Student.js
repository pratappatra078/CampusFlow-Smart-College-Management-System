import mongoose from "mongoose";

const studentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    studentCode: { type: String, required: true, unique: true, trim: true },
    department: { type: String, required: true, index: true },
    year: { type: Number, default: 1, min: 1, max: 6 },
    semester: { type: String, default: "Fall 2026" },
    phone: { type: String, default: null },
    address: { type: String, default: null },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE", "GRADUATED", "SUSPENDED"],
      default: "ACTIVE",
      index: true,
    },
    enrollmentDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

studentSchema.index({ department: 1, status: 1 });

export const Student = mongoose.model("Student", studentSchema);
