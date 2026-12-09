import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid ID format");

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  role: z.enum(["STUDENT", "TEACHER"]).default("STUDENT"),
  department: z.string().trim().min(2, "Department is required").max(80),
  year: z.coerce.number().int().min(1).max(6).optional(),
});

export const createStudentSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(6).optional(),
  studentCode: z
    .string()
    .trim()
    .min(3, "Student ID code is required")
    .max(30)
    .regex(/^[A-Za-z0-9-]+$/, "Only letters, numbers, and hyphens allowed"),
  department: z.string().trim().min(2, "Department is required").max(80),
  year: z.coerce.number().int().min(1).max(6),
  semester: z.string().trim().min(2, "Semester is required").max(40),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "INACTIVE", "GRADUATED", "SUSPENDED"]).default("ACTIVE"),
  courseIds: z.array(objectIdSchema).optional(),
});

export const updateStudentSchema = createStudentSchema.partial().omit({ password: true });

export const createCourseSchema = z.object({
  code: z.string().trim().min(2, "Course code is required").max(20).toUpperCase(),
  title: z.string().trim().min(3, "Course title is required").max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  department: z.string().trim().min(2, "Department is required").max(80),
  credits: z.coerce.number().int().min(1).max(10),
  semester: z.string().trim().min(2, "Semester is required").max(40),
  schedule: z.string().trim().max(80).optional().or(z.literal("")),
  room: z.string().trim().max(40).optional().or(z.literal("")),
  maxCapacity: z.coerce.number().int().min(1).max(500).default(50),
  teacherId: objectIdSchema.optional().nullable().or(z.literal("")),
});

export const updateCourseSchema = createCourseSchema.partial();

export const enrollmentSchema = z.object({
  studentId: objectIdSchema,
  courseId: objectIdSchema,
});

export const createAttendanceSchema = z.object({
  studentId: objectIdSchema,
  courseId: objectIdSchema,
  date: z.string().min(8, "Date is required"),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const bulkAttendanceSchema = z.object({
  courseId: objectIdSchema,
  date: z.string().min(8, "Date is required"),
  entries: z
    .array(
      z.object({
        studentId: objectIdSchema,
        status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]),
        notes: z.string().trim().max(240).optional().or(z.literal("")),
      })
    )
    .min(1, "At least one student attendance entry is required"),
});

export const updateAttendanceSchema = z.object({
  status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const createAcademicRecordSchema = z
  .object({
    studentId: objectIdSchema,
    courseId: objectIdSchema,
    assessment: z.string().trim().min(2, "Assessment title is required").max(100),
    category: z.enum(["EXAM", "QUIZ", "ASSIGNMENT", "LAB", "PROJECT"]).default("EXAM"),
    score: z.coerce.number().min(0, "Score cannot be negative"),
    maxScore: z.coerce.number().positive("Max score must be > 0").default(100),
    semester: z.string().trim().min(2, "Semester is required").max(40),
    remarks: z.string().trim().max(240).optional().or(z.literal("")),
  })
  .refine((data) => data.score <= data.maxScore, {
    message: "Score cannot exceed maximum score",
    path: ["score"],
  });

export const updateAcademicRecordSchema = z
  .object({
    assessment: z.string().trim().min(2).max(100).optional(),
    category: z.enum(["EXAM", "QUIZ", "ASSIGNMENT", "LAB", "PROJECT"]).optional(),
    score: z.coerce.number().min(0).optional(),
    maxScore: z.coerce.number().positive().optional(),
    semester: z.string().trim().min(2).max(40).optional(),
    remarks: z.string().trim().max(240).optional().or(z.literal("")),
  })
  .refine(
    (data) =>
      data.score === undefined || data.maxScore === undefined || data.score <= data.maxScore,
    {
      message: "Score cannot exceed maximum score",
      path: ["score"],
    }
  );

export const createForumPostSchema = z.object({
  title: z.string().trim().min(4, "Title must be at least 4 characters").max(160),
  content: z.string().trim().min(8, "Content must be at least 8 characters").max(4000),
  category: z.enum(["GENERAL", "ACADEMICS", "DOUBTS", "EVENTS", "PLACEMENT"]).default("GENERAL"),
  courseCode: z.string().trim().max(20).optional().or(z.literal("")),
});

export const createForumCommentSchema = z.object({
  text: z.string().trim().min(2, "Reply cannot be empty").max(1000),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  department: z.string().trim().max(80).optional().or(z.literal("")),
  bio: z.string().trim().max(300).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  avatarColor: z.enum(["indigo", "violet", "emerald", "rose", "amber", "cyan"]).default("indigo"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters").max(100),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(150),
  body: z.string().trim().min(5, "Message body is required").max(2000),
  priority: z.enum(["HIGH", "NORMAL", "EVENT"]).default("NORMAL"),
  audience: z.enum(["ALL", "STUDENTS", "TEACHERS"]).default("ALL"),
  eventDate: z.string().optional().or(z.literal("")),
});

export const createTimetableSlotSchema = z.object({
  courseId: objectIdSchema,
  day: z.enum(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"]),
  startTime: z.string().trim().min(3, "Start time is required").max(20),
  endTime: z.string().trim().min(3, "End time is required").max(20),
  room: z.string().trim().min(2, "Room is required").max(40),
  type: z.enum(["LECTURE", "LAB", "SEMINAR"]).default("LECTURE"),
});

export function formatZodError(issues) {
  return issues
    .map((issue) => {
      const field = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${field}${issue.message}`;
    })
    .join("; ");
}

export function normalizeUtcDate(dateStr) {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid date");
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}
