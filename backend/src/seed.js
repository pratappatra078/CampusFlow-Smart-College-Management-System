import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { User } from "./models/User.js";
import { Student } from "./models/Student.js";
import { Course } from "./models/Course.js";
import { Enrollment } from "./models/Enrollment.js";
import { Attendance } from "./models/Attendance.js";
import { AcademicRecord } from "./models/AcademicRecord.js";
import { ForumPost } from "./models/ForumPost.js";
import { Announcement } from "./models/Announcement.js";
import { TimetableSlot } from "./models/TimetableSlot.js";
import { computeGradeAndGpa } from "./utils/grades.js";

function utcMidnightDaysAgo(daysAgo) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo));
}

async function seed() {
  await connectDB();
  console.log("Resetting and seeding CampusFlow MongoDB database...");

  await mongoose.connection.dropDatabase();
  await Promise.all([
    User.syncIndexes(),
    Student.syncIndexes(),
    Course.syncIndexes(),
    Enrollment.syncIndexes(),
    Attendance.syncIndexes(),
    AcademicRecord.syncIndexes(),
    ForumPost.syncIndexes(),
    Announcement.syncIndexes(),
    TimetableSlot.syncIndexes(),
  ]);

  const adminPassword = await bcrypt.hash("Admin@123", 10);
  const teacherPassword = await bcrypt.hash("Teacher@123", 10);
  const studentPassword = await bcrypt.hash("Student@123", 10);

  const admin = await User.create({
    name: "Dr. Evelyn Sterling",
    email: "admin@campusflow.edu",
    passwordHash: adminPassword,
    role: "ADMIN",
    department: "Administration",
    bio: "Dean of Academic Operations & Institutional Analytics.",
    avatarColor: "violet",
  });

  const [teacher1, teacher2, teacher3] = await User.insertMany([
    {
      name: "Prof. Sarah Chen",
      email: "sarah.chen@campusflow.edu",
      passwordHash: teacherPassword,
      role: "TEACHER",
      department: "Computer Science",
      bio: "Associate Professor specializing in Distributed Systems & Algorithms.",
      avatarColor: "cyan",
    },
    {
      name: "Prof. Marcus Vance",
      email: "marcus.vance@campusflow.edu",
      passwordHash: teacherPassword,
      role: "TEACHER",
      department: "Data Science",
      bio: "Lead Machine Learning researcher & faculty advisor.",
      avatarColor: "emerald",
    },
    {
      name: "Prof. Elena Rostova",
      email: "elena.rostova@campusflow.edu",
      passwordHash: teacherPassword,
      role: "TEACHER",
      department: "Electrical Engineering",
      bio: "Embedded Systems & IoT Architecture Lab Director.",
      avatarColor: "amber",
    },
  ]);

  const studentSeed = [
    {
      name: "Alex Rivera",
      email: "alex.rivera@campusflow.edu",
      studentCode: "CF-2026-001",
      department: "Computer Science",
      year: 3,
      semester: "Fall 2026",
      phone: "+1 (555) 234-8910",
      address: "420 University Ave, Apt 4B",
      status: "ACTIVE",
    },
    {
      name: "Maya Patel",
      email: "maya.patel@campusflow.edu",
      studentCode: "CF-2026-002",
      department: "Data Science",
      year: 3,
      semester: "Fall 2026",
      phone: "+1 (555) 391-2241",
      address: "118 Oakridge Hall",
      status: "ACTIVE",
    },
    {
      name: "Liam O'Connor",
      email: "liam.oconnor@campusflow.edu",
      studentCode: "CF-2026-003",
      department: "Computer Science",
      year: 2,
      semester: "Fall 2026",
      phone: "+1 (555) 482-7730",
      address: "75 Cedar Commons",
      status: "ACTIVE",
    },
    {
      name: "Sophia Kim",
      email: "sophia.kim@campusflow.edu",
      studentCode: "CF-2026-004",
      department: "Electrical Engineering",
      year: 4,
      semester: "Fall 2026",
      phone: "+1 (555) 610-9932",
      address: "890 Scholar Blvd",
      status: "ACTIVE",
    },
    {
      name: "Noah Al-Mansoor",
      email: "noah.almansoor@campusflow.edu",
      studentCode: "CF-2026-005",
      department: "Data Science",
      year: 2,
      semester: "Fall 2026",
      phone: "+1 (555) 745-1028",
      address: "302 North Dormitory",
      status: "ACTIVE",
    },
    {
      name: "Chloe Tremblay",
      email: "chloe.tremblay@campusflow.edu",
      studentCode: "CF-2026-006",
      department: "Computer Science",
      year: 1,
      semester: "Fall 2026",
      phone: "+1 (555) 819-4431",
      address: "19 Maple Residence",
      status: "ACTIVE",
    },
    {
      name: "Ethan Brooks",
      email: "ethan.brooks@campusflow.edu",
      studentCode: "CF-2026-007",
      department: "Electrical Engineering",
      year: 3,
      semester: "Fall 2026",
      phone: "+1 (555) 902-3318",
      address: "55 Innovation Way",
      status: "INACTIVE",
    },
    {
      name: "Zara Mensah",
      email: "zara.mensah@campusflow.edu",
      studentCode: "CF-2026-008",
      department: "Business Analytics",
      year: 4,
      semester: "Fall 2026",
      phone: "+1 (555) 663-5520",
      address: "214 Graduate Suites",
      status: "GRADUATED",
    },
  ];

  const students = [];
  for (const s of studentSeed) {
    const user = await User.create({
      name: s.name,
      email: s.email,
      passwordHash: studentPassword,
      role: "STUDENT",
      department: s.department,
    });
    const student = await Student.create({
      userId: user._id,
      studentCode: s.studentCode,
      department: s.department,
      year: s.year,
      semester: s.semester,
      phone: s.phone,
      address: s.address,
      status: s.status,
    });
    students.push(student);
  }

  const courses = await Course.insertMany([
    {
      code: "CS-301",
      title: "Distributed Systems & Cloud Architecture",
      description: "Consensus protocols, fault tolerance, replication, and cloud-native design patterns.",
      department: "Computer Science",
      credits: 4,
      semester: "Fall 2026",
      schedule: "Mon / Wed 10:00 AM",
      room: "ENG-304",
      maxCapacity: 45,
      teacherId: teacher1._id,
    },
    {
      code: "CS-204",
      title: "Algorithms & Data Structures",
      description: "Graph algorithms, dynamic programming, amortized analysis, and advanced trees.",
      department: "Computer Science",
      credits: 4,
      semester: "Fall 2026",
      schedule: "Tue / Thu 09:30 AM",
      room: "SCI-210",
      maxCapacity: 60,
      teacherId: teacher1._id,
    },
    {
      code: "DS-310",
      title: "Applied Machine Learning",
      description: "Supervised and unsupervised learning, model evaluation, and neural architectures.",
      department: "Data Science",
      credits: 3,
      semester: "Fall 2026",
      schedule: "Mon / Wed 02:00 PM",
      room: "DATA-102",
      maxCapacity: 40,
      teacherId: teacher2._id,
    },
    {
      code: "DS-220",
      title: "Statistical Inference & Analytics",
      description: "Probability distributions, hypothesis testing, Bayesian modeling, and A/B experiments.",
      department: "Data Science",
      credits: 3,
      semester: "Fall 2026",
      schedule: "Tue / Thu 01:30 PM",
      room: "DATA-205",
      maxCapacity: 50,
      teacherId: teacher2._id,
    },
    {
      code: "EE-340",
      title: "Embedded Systems & IoT",
      description: "Real-time operating systems, microcontroller interfacing, and low-power sensor networks.",
      department: "Electrical Engineering",
      credits: 4,
      semester: "Fall 2026",
      schedule: "Mon / Fri 11:00 AM",
      room: "LAB-401",
      maxCapacity: 30,
      teacherId: teacher3._id,
    },
    {
      code: "BA-405",
      title: "Enterprise Strategy & Operations",
      description: "Quantitative operations modeling, supply chain analytics, and strategic decision making.",
      department: "Business Analytics",
      credits: 3,
      semester: "Fall 2026",
      schedule: "Wed / Fri 03:30 PM",
      room: "BUS-112",
      maxCapacity: 55,
      teacherId: teacher3._id,
    },
  ]);

  const enrollmentPairs = [
    [0, 0], [0, 1], [0, 2],
    [1, 1], [1, 2], [1, 3],
    [2, 0], [2, 1], [2, 3],
    [3, 0], [3, 4], [3, 2],
    [4, 2], [4, 3], [4, 5],
    [5, 1], [5, 3],
    [6, 4], [6, 0],
    [7, 3], [7, 5],
  ];

  await Enrollment.insertMany(
    enrollmentPairs.map(([sIdx, cIdx]) => ({
      studentId: students[sIdx]._id,
      courseId: courses[cIdx]._id,
    }))
  );

  const statuses = ["PRESENT", "PRESENT", "PRESENT", "PRESENT", "LATE", "ABSENT", "EXCUSED"];
  const attendanceDocs = [];
  for (let dayOffset = 9; dayOffset >= 0; dayOffset--) {
    const date = utcMidnightDaysAgo(dayOffset);
    for (let i = 0; i < enrollmentPairs.length; i++) {
      const [sIdx, cIdx] = enrollmentPairs[i];
      const course = courses[cIdx];
      const status = statuses[(dayOffset * 3 + i) % statuses.length];
      attendanceDocs.push({
        studentId: students[sIdx]._id,
        courseId: course._id,
        markedById: course.teacherId ?? admin._id,
        date,
        status,
        notes: status === "EXCUSED" ? "Approved medical/academic leave" : null,
      });
    }
  }
  await Attendance.insertMany(attendanceDocs);

  const assessments = [
    { name: "Quiz 1: Foundations", category: "QUIZ", maxScore: 50, semester: "Fall 2026" },
    { name: "Midterm Examination", category: "EXAM", maxScore: 100, semester: "Fall 2026" },
    { name: "Applied Lab Project", category: "PROJECT", maxScore: 100, semester: "Fall 2026" },
  ];
  const baseScores = [94, 88, 82, 91, 76, 85, 79, 92];
  const recordDocs = [];

  for (let i = 0; i < enrollmentPairs.length; i++) {
    const [sIdx, cIdx] = enrollmentPairs[i];
    for (let aIdx = 0; aIdx < assessments.length; aIdx++) {
      const a = assessments[aIdx];
      const rawPct = Math.min(99, Math.max(62, baseScores[sIdx] + ((i + aIdx) % 7) - 3));
      const score = Math.round(((rawPct / 100) * a.maxScore) * 10) / 10;
      const { grade, gpaPoints } = computeGradeAndGpa(score, a.maxScore);
      recordDocs.push({
        studentId: students[sIdx]._id,
        courseId: courses[cIdx]._id,
        assessment: a.name,
        category: a.category,
        score,
        maxScore: a.maxScore,
        grade,
        gpaPoints,
        semester: a.semester,
        remarks:
          gpaPoints >= 3.7
            ? "Excellent mastery of concepts"
            : gpaPoints >= 3.0
              ? "Solid performance"
              : "Needs targeted review",
      });
    }
  }
  await AcademicRecord.insertMany(recordDocs);

  // Seed Forum Posts
  const studentUsers = await User.find({ role: "STUDENT" }).limit(4).lean();
  const sUser0 = studentUsers[0]?._id ?? admin._id;
  const sUser1 = studentUsers[1]?._id ?? admin._id;

  await ForumPost.insertMany([
    {
      title: "Welcome to the Fall 2026 CampusFlow Academic Forum!",
      content:
        "Use this space to ask course questions, form study groups, share project demos, and prepare for upcoming exams and placements.",
      category: "GENERAL",
      authorId: admin._id,
      isPinned: true,
      likes: [teacher1._id, teacher2._id, sUser0, sUser1],
      comments: [
        {
          authorId: teacher1._id,
          text: "Looking forward to seeing everyone collaborate on CS-301 and CS-204 discussions here!",
        },
        {
          authorId: sUser0,
          text: "Super excited for this semester — anyone forming a study group for Distributed Systems?",
        },
      ],
    },
    {
      title: "CS-301 Raft Consensus vs Paxos — Midterm Study Guide",
      content:
        "Can someone clarify leader election split-vote handling in Raft when two candidates timeout simultaneously? Also sharing my summary notes from Wednesday's lecture.",
      category: "DOUBTS",
      courseCode: "CS-301",
      authorId: sUser0,
      isPinned: false,
      likes: [teacher1._id, sUser1],
      comments: [
        {
          authorId: teacher1._id,
          text: "Great question! Raft uses randomized election timeouts (typically 150ms–300ms) so one candidate times out and wins votes before the other retries.",
        },
      ],
    },
    {
      title: "Campus AI & Cloud Hackathon — Registration Open",
      content:
        "Join us next Friday in the Innovation Hub for a 24-hour build sprint. Teams of 2–4 across all departments are welcome!",
      category: "EVENTS",
      authorId: teacher2._id,
      isPinned: false,
      likes: [admin._id, sUser0, sUser1],
      comments: [],
    },
    {
      title: "Summer 2027 Tech Internship & Placement Prep Checklist",
      content:
        "Mock interviews and resume reviews start next week. Drop your GitHub portfolios or system design questions below for peer & faculty feedback.",
      category: "PLACEMENT",
      authorId: sUser1,
      isPinned: false,
      likes: [sUser0, teacher2._id],
      comments: [],
    },
  ]);

  // Seed Announcements
  await Announcement.insertMany([
    {
      title: "Fall 2026 Midterm Examination Schedule Published",
      body: "Midterm evaluations begin next Monday across all engineering and analytics tracks. Please confirm your room assignments in the Timetable tab.",
      priority: "HIGH",
      audience: "ALL",
      authorId: admin._id,
      eventDate: utcMidnightDaysAgo(-7),
    },
    {
      title: "Applied Machine Learning Lab Project Demos",
      body: "DS-310 teams will present their live model evaluation pipelines in DATA-102. Attendance is mandatory for all enrolled students.",
      priority: "EVENT",
      audience: "STUDENTS",
      authorId: teacher2._id,
      eventDate: utcMidnightDaysAgo(-4),
    },
    {
      title: "Faculty Curriculum & Grading Calibration Sync",
      body: "All course instructors please submit midterm rubric updates by Friday 5:00 PM.",
      priority: "NORMAL",
      audience: "TEACHERS",
      authorId: admin._id,
    },
  ]);

  // Seed Weekly Timetable Slots
  await TimetableSlot.insertMany([
    { courseId: courses[0]._id, day: "MONDAY", startTime: "10:00", endTime: "11:30", room: "ENG-304", type: "LECTURE" },
    { courseId: courses[0]._id, day: "WEDNESDAY", startTime: "10:00", endTime: "11:30", room: "ENG-304", type: "LAB" },
    { courseId: courses[1]._id, day: "TUESDAY", startTime: "09:30", endTime: "11:00", room: "SCI-210", type: "LECTURE" },
    { courseId: courses[1]._id, day: "THURSDAY", startTime: "09:30", endTime: "11:00", room: "SCI-210", type: "SEMINAR" },
    { courseId: courses[2]._id, day: "MONDAY", startTime: "14:00", endTime: "15:30", room: "DATA-102", type: "LECTURE" },
    { courseId: courses[2]._id, day: "WEDNESDAY", startTime: "14:00", endTime: "15:30", room: "DATA-102", type: "LAB" },
    { courseId: courses[3]._id, day: "TUESDAY", startTime: "13:30", endTime: "15:00", room: "DATA-205", type: "LECTURE" },
    { courseId: courses[3]._id, day: "THURSDAY", startTime: "13:30", endTime: "15:00", room: "DATA-205", type: "LECTURE" },
    { courseId: courses[4]._id, day: "MONDAY", startTime: "11:00", endTime: "12:30", room: "LAB-401", type: "LAB" },
    { courseId: courses[4]._id, day: "FRIDAY", startTime: "11:00", endTime: "12:30", room: "LAB-401", type: "LECTURE" },
    { courseId: courses[5]._id, day: "WEDNESDAY", startTime: "15:30", endTime: "17:00", room: "BUS-112", type: "SEMINAR" },
    { courseId: courses[5]._id, day: "FRIDAY", startTime: "15:30", endTime: "17:00", room: "BUS-112", type: "LECTURE" },
  ]);

  console.log(
    `Seeded MongoDB: 1 admin, 3 teachers, ${students.length} students, ${courses.length} courses, ${enrollmentPairs.length} enrollments, ${attendanceDocs.length} attendance records, ${recordDocs.length} academic records, 4 forum posts, 3 announcements, and 12 timetable slots.`
  );
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
