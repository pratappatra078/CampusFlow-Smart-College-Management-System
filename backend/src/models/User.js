import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["ADMIN", "TEACHER", "STUDENT"],
      default: "STUDENT",
      index: true,
    },
    department: { type: String, default: null },
    bio: { type: String, default: "" },
    phone: { type: String, default: "" },
    avatarColor: {
      type: String,
      enum: ["indigo", "violet", "emerald", "rose", "amber", "cyan"],
      default: "indigo",
    },
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
