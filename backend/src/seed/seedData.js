import User from '../models/User.js';
import Course from '../models/Course.js';
import Mark from '../models/Mark.js';
import Note from '../models/Note.js';
import Attendance from '../models/Attendance.js';
import Notice from '../models/Notice.js';
import Exam from '../models/Exam.js';
import Timetable from '../models/Timetable.js';
import CalendarEvent from '../models/CalendarEvent.js';
import Feedback from '../models/Feedback.js';

export const seedDatabase = async (force = false) => {
  const userCount = await User.countDocuments();
  if (!force && userCount > 0) {
    return;
  }

  if (force) {
    await Promise.all([
      User.deleteMany({}),
      Course.deleteMany({}),
      Mark.deleteMany({}),
      Note.deleteMany({}),
      Attendance.deleteMany({}),
      Notice.deleteMany({}),
      Exam.deleteMany({}),
      Timetable.deleteMany({}),
      CalendarEvent.deleteMany({}),
      Feedback.deleteMany({}),
    ]);
  }

  console.log('Seeding CampusFlow database...');

  const admin = await User.create({
    name: 'Dr. Meera Nair',
    email: 'admin@campusflow.edu',
    password: 'Password@123',
    dob: new Date('1982-04-12'),
    role: 'admin',
    memberId: 'ADM2026001',
    department: 'Administration',
    semester: 'Dean Office',
    phone: '+91 98765 00001',
    address: 'Admin Block, CampusFlow University',
  });

  const faculty1 = await User.create({
    name: 'Prof. Rajesh Sharma',
    email: 'faculty@campusflow.edu',
    password: 'Password@123',
    dob: new Date('1985-09-21'),
    role: 'faculty',
    memberId: 'FAC2026101',
    department: 'B.Tech CSE',
    semester: 'Senior Professor',
    phone: '+91 98765 11101',
    address: 'Faculty Quarters B-12',
  });

  const faculty2 = await User.create({
    name: 'Prof. Anita Rao',
    email: 'anita.rao@campusflow.edu',
    password: 'Password@123',
    dob: new Date('1988-02-14'),
    role: 'faculty',
    memberId: 'FAC2026102',
    department: 'B.Tech CSE',
    semester: 'Associate Professor',
    phone: '+91 98765 11102',
    address: 'Faculty Quarters A-08',
  });

  const students = await User.create([
    {
      name: 'Abhishek Verma',
      email: 'student@campusflow.edu',
      password: 'Password@123',
      dob: new Date('2005-08-15'),
      role: 'student',
      memberId: 'STU2024001',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      phone: '+91 98765 22201',
      guardianName: 'Suresh Verma',
      address: 'Hostel Block C, Room 214',
    },
    {
      name: 'Priya Patel',
      email: 'priya.patel@campusflow.edu',
      password: 'Password@123',
      dob: new Date('2005-03-22'),
      role: 'student',
      memberId: 'STU2024002',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      phone: '+91 98765 22202',
      guardianName: 'Kiran Patel',
      address: 'Hostel Block A, Room 105',
    },
    {
      name: 'Rohan Das',
      email: 'rohan.das@campusflow.edu',
      password: 'Password@123',
      dob: new Date('2005-11-05'),
      role: 'student',
      memberId: 'STU2024003',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      phone: '+91 98765 22203',
      guardianName: 'Amit Das',
      address: 'Day Scholar, Sector 14',
    },
    {
      name: 'Sneha Iyer',
      email: 'sneha.iyer@campusflow.edu',
      password: 'Password@123',
      dob: new Date('2005-06-19'),
      role: 'student',
      memberId: 'STU2024004',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      phone: '+91 98765 22204',
      guardianName: 'Ramesh Iyer',
      address: 'Hostel Block A, Room 312',
    },
  ]);

  const studentIds = students.map((s) => s._id);

  const courses = await Course.create([
    {
      code: 'CS301',
      name: 'Data Structures',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      credits: 4,
      faculty: faculty1._id,
      students: studentIds,
      schedule: 'Mon, Wed 09:00 AM',
      description: 'Trees, graphs, heaps, hashing, and algorithmic complexity analysis.',
    },
    {
      code: 'CS302',
      name: 'Database Management Systems',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      credits: 4,
      faculty: faculty1._id,
      students: studentIds,
      schedule: 'Tue, Thu 10:00 AM',
      description: 'Relational algebra, SQL, normalization, transactions, and indexing.',
    },
    {
      code: 'CS303',
      name: 'Operating Systems',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      credits: 4,
      faculty: faculty2._id,
      students: studentIds,
      schedule: 'Mon, Thu 11:30 AM',
      description: 'Process scheduling, deadlocks, virtual memory, and file systems.',
    },
    {
      code: 'CS304',
      name: 'Computer Networks',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      credits: 3,
      faculty: faculty2._id,
      students: studentIds,
      schedule: 'Tue, Fri 02:00 PM',
      description: 'TCP/IP stack, routing protocols, congestion control, and DNS.',
    },
    {
      code: 'CS305',
      name: 'Software Engineering',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      credits: 3,
      faculty: faculty1._id,
      students: studentIds,
      schedule: 'Wed, Fri 11:30 AM',
      description: 'Agile methodologies, system design, testing strategies, and CI/CD.',
    },
    {
      code: 'CS306',
      name: 'Artificial Intelligence',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      credits: 4,
      faculty: faculty2._id,
      students: studentIds,
      schedule: 'Thu, Fri 03:30 PM',
      description: 'Search heuristics, constraint satisfaction, knowledge representation, and ML basics.',
    },
  ]);

  const [abhishek, priya, rohan, sneha] = students;
  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400000);
  const daysAhead = (d) => new Date(now.getTime() + d * 86400000);

  await Mark.create([
    { student: abhishek._id, course: courses[0]._id, faculty: faculty1._id, examType: 'Mid Sem', score: 86, maxScore: 100, remarks: 'Strong graph traversal solutions', examDate: daysAgo(2) },
    { student: abhishek._id, course: courses[1]._id, faculty: faculty1._id, examType: 'Mid Sem', score: 91, maxScore: 100, remarks: 'Excellent SQL & BCNF proofs', examDate: daysAgo(4) },
    { student: abhishek._id, course: courses[2]._id, faculty: faculty2._id, examType: 'Mid Sem', score: 78, maxScore: 100, remarks: 'Revise page replacement algorithms', examDate: daysAgo(6) },
    { student: abhishek._id, course: courses[3]._id, faculty: faculty2._id, examType: 'Mid Sem', score: 85, maxScore: 100, remarks: 'Good subnetting accuracy', examDate: daysAgo(8) },
    { student: abhishek._id, course: courses[4]._id, faculty: faculty1._id, examType: 'Mid Sem', score: 92, maxScore: 100, remarks: 'Top architecture diagram', examDate: daysAgo(10) },
    { student: abhishek._id, course: courses[5]._id, faculty: faculty2._id, examType: 'Quiz', score: 74, maxScore: 100, remarks: 'Good A* heuristic analysis', examDate: daysAgo(12) },

    { student: priya._id, course: courses[0]._id, faculty: faculty1._id, examType: 'Mid Sem', score: 94, maxScore: 100, remarks: 'Outstanding work', examDate: daysAgo(2) },
    { student: priya._id, course: courses[1]._id, faculty: faculty1._id, examType: 'Mid Sem', score: 89, maxScore: 100, remarks: 'Well structured queries', examDate: daysAgo(4) },
    { student: rohan._id, course: courses[0]._id, faculty: faculty1._id, examType: 'Mid Sem', score: 76, maxScore: 100, remarks: 'Keep practicing recursion', examDate: daysAgo(2) },
    { student: rohan._id, course: courses[1]._id, faculty: faculty1._id, examType: 'Mid Sem', score: 69, maxScore: 100, remarks: 'Needs focus on joins', examDate: daysAgo(4) },
    { student: sneha._id, course: courses[2]._id, faculty: faculty2._id, examType: 'Mid Sem', score: 88, maxScore: 100, remarks: 'Very clear scheduling trace', examDate: daysAgo(6) },
    { student: sneha._id, course: courses[3]._id, faculty: faculty2._id, examType: 'Mid Sem', score: 90, maxScore: 100, remarks: 'Excellent protocol analysis', examDate: daysAgo(8) },
  ]);

  const attTemplate = [
    [26, 29],
    [25, 28],
    [22, 27],
    [24, 27],
    [26, 29],
    [21, 25],
  ];
  const attendanceDocs = [];
  for (const stu of students) {
    courses.forEach((course, idx) => {
      const [att, tot] = attTemplate[idx];
      const offset = stu._id.equals(abhishek._id) ? 0 : idx % 2 === 0 ? -1 : 1;
      attendanceDocs.push({
        student: stu._id,
        course: course._id,
        attendedClasses: Math.min(tot, Math.max(0, att + offset)),
        totalClasses: tot,
        lastUpdatedBy: course.faculty,
      });
    });
  }
  await Attendance.create(attendanceDocs);

  await Note.create([
    {
      title: 'Module 3: Balanced Search Trees & AVL Rotations',
      topic: 'Trees & Balancing',
      description: 'Step-by-step guide to LL, RR, LR, RL rotations with complexity derivations.',
      content:
        '1. Balance Factor (BF) = Height(Left) - Height(Right) must be in {-1, 0, +1}.\n2. Single Rotations (LL/RR) fix straight-line imbalances in O(1).\n3. Double Rotations (LR/RL) combine two single rotations.\n4. Insertion & deletion remain O(log n) worst case.',
      fileFormat: 'PDF',
      course: courses[0]._id,
      uploadedBy: faculty1._id,
    },
    {
      title: 'Normalization & BCNF Worked Examples',
      topic: 'Database Design',
      description: 'From 1NF through BCNF with functional dependency closure exercises.',
      content:
        'A relation R is in BCNF if for every non-trivial functional dependency X -> Y, X is a superkey.\nSteps:\n- Compute attribute closures X+\n- Identify candidate keys\n- Decompose violating dependencies losslessly.',
      fileFormat: 'Word',
      course: courses[1]._id,
      uploadedBy: faculty1._id,
    },
    {
      title: 'CPU Scheduling & Banker’s Algorithm Cheat Sheet',
      topic: 'Process Management',
      description: 'Comparison of FCFS, SJF, Round Robin, and deadlock avoidance matrices.',
      content:
        'Banker’s Algorithm Safety Check:\n1. Need[i] = Max[i] - Allocation[i]\n2. Find process i with Finish[i] == false and Need[i] <= Work\n3. Update Work = Work + Allocation[i], Finish[i] = true.',
      fileFormat: 'PDF',
      course: courses[2]._id,
      uploadedBy: faculty2._id,
    },
    {
      title: 'TCP Congestion Control & AIMD Summary',
      topic: 'Transport Layer',
      description: 'Slow start, congestion avoidance, fast retransmit, and fast recovery.',
      content:
        'cwnd starts at 1 MSS and doubles every RTT during Slow Start until reaching ssthresh, after which it grows linearly (+1 MSS per RTT). Triple duplicate ACK triggers Fast Retransmit.',
      fileFormat: 'Word',
      course: courses[3]._id,
      uploadedBy: faculty2._id,
    },
    {
      title: 'Clean Architecture & Test Pyramid Notes',
      topic: 'Software Design',
      description: 'Layer separation, dependency inversion, unit vs integration testing.',
      content:
        'Keep domain logic independent of frameworks and databases. Aim for fast unit tests at the base, targeted API integration tests in the middle, and critical-path E2E checks at the top.',
      fileFormat: 'PDF',
      course: courses[4]._id,
      uploadedBy: faculty1._id,
    },
  ]);

  await Notice.create([
    {
      title: 'End Semester Exam Schedule',
      content: 'The end semester examinations for B.Tech 3rd Year will begin from next month. Hall tickets are available at the Exam Cell.',
      category: 'Exam',
      targetRole: 'all',
      postedBy: admin._id,
      date: daysAgo(1),
    },
    {
      title: 'Result Declaration Notice',
      content: 'Mid Semester exam results for all core CSE subjects have been published. Students can review marks and grades in the Results tab.',
      category: 'Academic',
      targetRole: 'student',
      postedBy: faculty1._id,
      date: daysAgo(3),
    },
    {
      title: 'Project Submission Deadline',
      content: 'Software Engineering mini-project repository links and architecture docs must be submitted by Friday 5:00 PM.',
      category: 'Urgent',
      targetRole: 'student',
      postedBy: faculty1._id,
      date: daysAgo(5),
    },
    {
      title: 'Faculty Academic Review Meeting',
      content: 'Department faculty review meeting is scheduled in Conference Hall B to finalize syllabus coverage and lab evaluations.',
      category: 'General',
      targetRole: 'faculty',
      postedBy: admin._id,
      date: daysAgo(2),
    },
  ]);

  await Exam.create([
    { title: 'Data Structures End Sem', course: courses[0]._id, examType: 'End Sem', date: daysAhead(9), time: '09:30 AM - 12:30 PM', room: 'Block A - 301', status: 'Upcoming' },
    { title: 'DBMS End Sem', course: courses[1]._id, examType: 'End Sem', date: daysAhead(12), time: '09:30 AM - 12:30 PM', room: 'Block A - 304', status: 'Upcoming' },
    { title: 'Operating Systems Practical', course: courses[2]._id, examType: 'Practical', date: daysAhead(15), time: '02:00 PM - 05:00 PM', room: 'Systems Lab 2', status: 'Upcoming' },
    { title: 'Computer Networks End Sem', course: courses[3]._id, examType: 'End Sem', date: daysAhead(18), time: '09:30 AM - 12:30 PM', room: 'Block B - 202', status: 'Upcoming' },
    { title: 'Data Structures Mid Sem', course: courses[0]._id, examType: 'Mid Sem', date: daysAgo(14), time: '10:00 AM - 12:00 PM', room: 'Block A - 105', status: 'Completed' },
    { title: 'DBMS Mid Sem', course: courses[1]._id, examType: 'Mid Sem', date: daysAgo(12), time: '10:00 AM - 12:00 PM', room: 'Block A - 105', status: 'Completed' },
  ]);

  await Timetable.create([
    { day: 'Monday', startTime: '09:00 AM', endTime: '10:00 AM', course: courses[0]._id, faculty: faculty1._id, room: 'Room 301', semester: '3rd Year' },
    { day: 'Monday', startTime: '11:30 AM', endTime: '12:30 PM', course: courses[2]._id, faculty: faculty2._id, room: 'Room 204', semester: '3rd Year' },
    { day: 'Tuesday', startTime: '10:00 AM', endTime: '11:00 AM', course: courses[1]._id, faculty: faculty1._id, room: 'Room 302', semester: '3rd Year' },
    { day: 'Tuesday', startTime: '02:00 PM', endTime: '03:00 PM', course: courses[3]._id, faculty: faculty2._id, room: 'Lab 104', semester: '3rd Year' },
    { day: 'Wednesday', startTime: '09:00 AM', endTime: '10:00 AM', course: courses[0]._id, faculty: faculty1._id, room: 'Room 301', semester: '3rd Year' },
    { day: 'Wednesday', startTime: '11:30 AM', endTime: '12:30 PM', course: courses[4]._id, faculty: faculty1._id, room: 'Room 305', semester: '3rd Year' },
    { day: 'Thursday', startTime: '10:00 AM', endTime: '11:00 AM', course: courses[1]._id, faculty: faculty1._id, room: 'Room 302', semester: '3rd Year' },
    { day: 'Thursday', startTime: '03:30 PM', endTime: '04:30 PM', course: courses[5]._id, faculty: faculty2._id, room: 'AI Lab', semester: '3rd Year' },
    { day: 'Friday', startTime: '11:30 AM', endTime: '12:30 PM', course: courses[4]._id, faculty: faculty1._id, room: 'Room 305', semester: '3rd Year' },
    { day: 'Friday', startTime: '02:00 PM', endTime: '03:00 PM', course: courses[3]._id, faculty: faculty2._id, room: 'Lab 104', semester: '3rd Year' },
  ]);

  const y = now.getFullYear();
  const m = now.getMonth();
  await CalendarEvent.create([
    { title: 'Project Submission Deadline', date: new Date(y, m, Math.min(28, now.getDate() + 2)), type: 'deadline', description: 'Submit Software Engineering mini-project docs' },
    { title: 'Annual Tech Symposium', date: new Date(y, m, Math.min(28, Math.max(5, now.getDate() - 3))), type: 'event', description: 'CampusFlow Innovation Showcase in Main Auditorium' },
    { title: 'Mid-Term Practical Viva', date: new Date(y, m, Math.min(28, now.getDate() + 5)), type: 'exam', description: 'DBMS & OS lab evaluation' },
    { title: 'Foundation Day Holiday', date: new Date(y, m, 26), type: 'holiday', description: 'University closed for Foundation Day' },
  ]);

  await Feedback.create([
    {
      user: abhishek._id,
      subject: 'Request for extra DBMS indexing practice sheet',
      category: 'Course',
      message: 'Could faculty share a few more B+ Tree insertion problems before the End Sem exam?',
      status: 'Reviewed',
      adminReply: 'Shared with Prof. Sharma — additional practice set will be uploaded to Notes.',
    },
  ]);

  console.log('Seed data created successfully.');
};

export const seedIfEmpty = async () => {
  await seedDatabase(false);
};
