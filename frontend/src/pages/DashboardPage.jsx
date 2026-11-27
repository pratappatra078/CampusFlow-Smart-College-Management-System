import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  GraduationCap,
  ClipboardCheck,
  Trophy,
  CalendarCheck,
  Users,
  BookOpen,
  Download,
  Megaphone,
  Clock,
  MessageSquare,
  ShieldCheck,
  ClipboardEdit,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import NoticeBoardCard from '../components/NoticeBoardCard';
import AcademicCalendarCard from '../components/AcademicCalendarCard';
import QuickAccessCard from '../components/QuickAccessCard';
import PerformanceChart from '../components/PerformanceChart';
import { GradeBadge } from '../components/Badge';

function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 220 120"
      className="w-44 sm:w-52 h-auto shrink-0 select-none"
      aria-hidden="true"
    >
      {/* Soft clouds */}
      <ellipse cx="110" cy="108" rx="95" ry="7" fill="#CBD5E1" opacity="0.35" />
      {/* Potted Plant */}
      <path d="M36 78 L58 78 L54 104 L40 104 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
      <path d="M47 78 C47 62, 34 55, 32 45 C42 48, 47 58, 47 78 Z" fill="#22C55E" />
      <path d="M47 78 C47 58, 58 45, 62 36 C50 42, 47 56, 47 78 Z" fill="#16A34A" />
      <path d="M47 76 C43 60, 46 42, 48 30 C52 44, 51 62, 47 76 Z" fill="#4ADE80" />
      {/* Bottom Blue Book */}
      <rect x="74" y="84" width="118" height="20" rx="4" fill="#1D4ED8" />
      <rect x="82" y="88" width="96" height="12" rx="2" fill="#EFF6FF" />
      <rect x="74" y="84" width="14" height="20" rx="3" fill="#1E40AF" />
      {/* Middle Amber Book */}
      <rect x="86" y="64" width="102" height="20" rx="4" fill="#F59E0B" />
      <rect x="94" y="68" width="84" height="12" rx="2" fill="#FEF3C7" />
      <rect x="86" y="64" width="13" height="20" rx="3" fill="#D97706" />
      {/* Top Royal Book */}
      <rect x="98" y="44" width="96" height="20" rx="4" fill="#2563EB" />
      <rect x="106" y="48" width="78" height="12" rx="2" fill="#DBEAFE" />
      <rect x="98" y="44" width="13" height="20" rx="3" fill="#1D4ED8" />
      {/* Subtle sparkles */}
      <circle cx="176" cy="26" r="2.5" fill="#60A5FA" opacity="0.6" />
      <circle cx="192" cy="34" r="1.8" fill="#3B82F6" opacity="0.5" />
    </svg>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const endpoint =
      user?.role === 'admin'
        ? '/admin/overview'
        : user?.role === 'faculty'
        ? '/faculty/overview'
        : '/student/overview';

    setLoading(true);
    api
      .get(endpoint)
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?.role]);

  const greeting = (() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 17) return 'Good Afternoon';
    return 'Good Evening';
  })();

  const formatDate = (d) =>
    new Date(d).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  const subtitle =
    user?.role === 'admin'
      ? 'Monitor college operations, manage users, courses, exams, and campus updates.'
      : user?.role === 'faculty'
      ? 'Manage your students, publish marks, and share study notes effortlessly.'
      : 'Stay updated with your academic journey.';

  // Build role-specific KPI cards
  const statsCards = (() => {
    const s = data?.stats || {};
    if (user?.role === 'admin') {
      return [
        { icon: Users, label: 'Total Students', value: s.totalStudents ?? 0, subtext: 'Active Enrolled', color: 'blue' },
        { icon: GraduationCap, label: 'Faculty Members', value: s.totalFaculty ?? 0, subtext: 'Teaching Staff', color: 'emerald' },
        { icon: BookOpen, label: 'Active Courses', value: s.totalCourses ?? 0, subtext: 'Across Depts', color: 'purple' },
        { icon: ClipboardCheck, label: 'Marks Records', value: s.totalMarks ?? 0, subtext: 'Published Grades', color: 'amber' },
        { icon: Megaphone, label: 'Notices & Feedback', value: `${s.totalNotices ?? 0} / ${s.pendingFeedbacks ?? 0}`, subtext: 'Notices / Pending', color: 'rose' },
      ];
    }
    if (user?.role === 'faculty') {
      return [
        { icon: BookOpen, label: 'Assigned Courses', value: s.assignedCourses ?? 0, subtext: 'This Semester', color: 'blue' },
        { icon: Users, label: 'Total Students', value: s.totalStudents ?? 0, subtext: 'Under Mentorship', color: 'emerald' },
        { icon: ClipboardCheck, label: 'Marks Published', value: s.marksPublished ?? 0, subtext: 'Evaluated Entries', color: 'purple' },
        { icon: Download, label: 'Notes Shared', value: s.notesShared ?? 0, subtext: 'Study Materials', color: 'amber' },
        { icon: Trophy, label: 'Class Avg Score', value: `${s.avgScore ?? 0}%`, subtext: 'Overall Average', color: 'rose' },
      ];
    }
    return [
      { icon: FileText, label: 'CGPA', value: (s.cgpa ?? 0).toFixed(2), subtext: 'Current CGPA', color: 'blue' },
      { icon: GraduationCap, label: 'Courses Enrolled', value: s.coursesEnrolled ?? 0, subtext: 'This Semester', color: 'emerald' },
      { icon: ClipboardCheck, label: 'Exams Completed', value: s.examsCompleted ?? 0, subtext: 'This Semester', color: 'purple' },
      { icon: Trophy, label: 'Overall Rank', value: s.overallRank ?? 1, subtext: `out of ${s.totalStudents ?? 1}`, color: 'amber' },
      { icon: CalendarCheck, label: 'Attendance', value: `${s.attendancePct ?? 0}%`, subtext: 'This Semester', color: 'rose' },
    ];
  })();

  const quickAccessItems = (() => {
    if (user?.role === 'admin') {
      return [
        { label: 'Users', icon: ShieldCheck, to: '/users', bg: 'bg-purple-50', color: 'text-purple-600' },
        { label: 'Courses', icon: BookOpen, to: '/courses', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Marks', icon: ClipboardEdit, to: '/manage-marks', bg: 'bg-blue-50', color: 'text-blue-600' },
        { label: 'Students', icon: Users, to: '/manage-students', bg: 'bg-amber-50', color: 'text-amber-600' },
        { label: 'Notes', icon: Download, to: '/notes', bg: 'bg-sky-50', color: 'text-sky-600' },
        { label: 'Feedback', icon: MessageSquare, to: '/feedback', bg: 'bg-rose-50', color: 'text-rose-500' },
      ];
    }
    if (user?.role === 'faculty') {
      return [
        { label: 'Students', icon: Users, to: '/manage-students', bg: 'bg-blue-50', color: 'text-blue-600' },
        { label: 'Add Marks', icon: ClipboardEdit, to: '/manage-marks', bg: 'bg-emerald-50', color: 'text-emerald-600' },
        { label: 'Give Notes', icon: Download, to: '/notes', bg: 'bg-purple-50', color: 'text-purple-600' },
        { label: 'Attendance', icon: CalendarCheck, to: '/attendance', bg: 'bg-amber-50', color: 'text-amber-600' },
        { label: 'Timetable', icon: Clock, to: '/timetable', bg: 'bg-sky-50', color: 'text-sky-600' },
        { label: 'Post Notice', icon: Megaphone, to: '/notices', bg: 'bg-rose-50', color: 'text-rose-500' },
      ];
    }
    return [
      { label: 'My Results', icon: FileText, to: '/results', bg: 'bg-blue-50', color: 'text-blue-600' },
      { label: 'My Courses', icon: BookOpen, to: '/courses', bg: 'bg-emerald-50', color: 'text-emerald-600' },
      { label: 'Timetable', icon: Clock, to: '/timetable', bg: 'bg-purple-50', color: 'text-purple-600' },
      { label: 'Attendance', icon: CalendarCheck, to: '/attendance', bg: 'bg-amber-50', color: 'text-amber-600' },
      { label: 'Downloads', icon: Download, to: '/notes', bg: 'bg-sky-50', color: 'text-sky-600' },
      { label: 'Feedback', icon: MessageSquare, to: '/feedback', bg: 'bg-rose-50', color: 'text-rose-500' },
    ];
  })();

  const recentMarks = data?.marks?.slice(0, 5) || [];

  return (
    <Layout title="Dashboard">
      {loading ? (
        <div className="grid gap-5 animate-pulse">
          <div className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
            ))}
          </div>
          <div className="h-72 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Greeting Hero Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-[#EEF4FF] via-[#E5EEFF] to-[#DCE8FF] dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/70 border border-blue-100 dark:border-slate-800 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100">
                {greeting}, <span className="text-2xl">👋</span>
              </h2>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#1E6BFF] dark:text-blue-400 mt-0.5">
                {user?.name}!
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">{subtitle}</p>
            </div>
            <HeroIllustration />
          </div>

          {/* 5 KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {statsCards.map((card) => (
              <StatCard key={card.label} {...card} />
            ))}
          </div>

          {/* Middle Row: Recent Results / Marks Table + Notice Board */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  {user?.role === 'student' ? 'Recent Results' : 'Recent Student Marks'}
                </h3>
                <button
                  onClick={() => navigate(user?.role === 'student' ? '/results' : '/manage-marks')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700"
                >
                  {user?.role === 'student' ? 'View All Results' : 'Manage Marks'}
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/90 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 px-3 rounded-l-xl">Subject</th>
                      {user?.role !== 'student' && <th className="py-2.5 px-3">Student</th>}
                      <th className="py-2.5 px-3">Exam Type</th>
                      <th className="py-2.5 px-3">Grade</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3 rounded-r-xl">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {recentMarks.length === 0 ? (
                      <tr>
                        <td
                          colSpan={user?.role === 'student' ? 5 : 6}
                          className="py-8 text-center text-slate-400"
                        >
                          No marks published yet.
                        </td>
                      </tr>
                    ) : (
                      recentMarks.map((m) => (
                        <tr key={m._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-100">
                            {m.course?.name || 'Course'}
                          </td>
                          {user?.role !== 'student' && (
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{m.student?.name}</td>
                          )}
                          <td className="py-3 px-3 text-slate-500 dark:text-slate-400">{m.examType}</td>
                          <td className="py-3 px-3">
                            <GradeBadge grade={m.grade} />
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-700 dark:text-slate-200">
                            {m.score}/{m.maxScore || 100}
                          </td>
                          <td className="py-3 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatDate(m.examDate || m.createdAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-5">
              <NoticeBoardCard
                notices={data?.notices || []}
                onViewAll={() => navigate('/notices')}
              />
            </div>
          </div>

          {/* Bottom Row: Academic Calendar + Quick Access + Performance Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4">
              <AcademicCalendarCard
                events={data?.calendarEvents || []}
                onViewCalendar={() => navigate('/calendar')}
              />
            </div>
            <div className="lg:col-span-4">
              <QuickAccessCard items={quickAccessItems} />
            </div>
            <div className="lg:col-span-4">
              <PerformanceChart
                performance={data?.performance}
                onViewDetails={() =>
                  navigate(user?.role === 'student' ? '/results' : '/manage-marks')
                }
              />
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
