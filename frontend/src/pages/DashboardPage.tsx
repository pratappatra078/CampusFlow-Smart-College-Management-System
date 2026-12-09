import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileText,
  GraduationCap,
  ClipboardCheck,
  Trophy,
  CalendarCheck,
  Megaphone,
  BookOpen,
  CalendarDays,
  MessageSquareText,
  User,
  Users,
  RefreshCw,
} from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  AnalyticsCharts,
  type AttendanceTrendPoint,
  type CoursePerformancePoint,
  type GradeDistributionPoint,
  type DepartmentBreakdownPoint,
} from "@/components/dashboard/AnalyticsCharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatShortDate } from "@/lib/utils";

interface AnalyticsResponse {
  kpis: {
    totalStudents: number;
    activeStudents: number;
    totalCourses: number;
    totalTeachers: number;
    attendanceRate: number;
    averageGpa: number;
    totalRecords: number;
  };
  attendanceTrend: AttendanceTrendPoint[];
  coursePerformance: CoursePerformancePoint[];
  gradeDistribution: GradeDistributionPoint[];
  departmentBreakdown: DepartmentBreakdownPoint[];
  recentRecords: Array<{
    id: string;
    assessment: string;
    category: string;
    score: number;
    maxScore: number;
    grade: string;
    gpaPoints: number;
    semester: string;
    recordedAt: string;
    course: { code: string; title: string };
    student: { studentCode: string; user: { name: string } };
  }>;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: "HIGH" | "NORMAL" | "EVENT";
  createdAt: string;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function getCircularGradeClass(grade: string): string {
  if (grade.startsWith("A"))
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
  if (grade.startsWith("B"))
    return "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300";
  if (grade.startsWith("C"))
    return "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
  return "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
}

function buildMonthGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells: Array<{ day: number; inMonth: boolean; isSunday: boolean }> = [];
  for (let i = startOffset - 1; i >= 0; i--) {
    const idx = cells.length;
    cells.push({
      day: prevMonthDays - i,
      inMonth: false,
      isSunday: idx % 7 === 6,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const idx = cells.length;
    cells.push({
      day: d,
      inMonth: true,
      isSunday: idx % 7 === 6,
    });
  }
  while (cells.length < 35) {
    const idx = cells.length;
    cells.push({
      day: cells.length - (startOffset + daysInMonth) + 1,
      inMonth: false,
      isSunday: idx % 7 === 6,
    });
  }
  return cells;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const now = useMemo(() => new Date(), []);
  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(now),
    [now]
  );
  const calendarCells = useMemo(
    () => buildMonthGrid(now.getFullYear(), now.getMonth()),
    [now]
  );

  const fetchAnalytics = async (showSpinner = true) => {
    if (showSpinner) {
      setLoading(true);
      setError("");
    }
    try {
      const [analyticsRes, noticeRes] = await Promise.all([
        apiFetch<AnalyticsResponse>("/api/analytics"),
        apiFetch<{ announcements: AnnouncementItem[] }>("/api/announcements").catch(
          () => ({ announcements: [] })
        ),
      ]);
      setData(analyticsRes);
      setAnnouncements(noticeRes.announcements.slice(0, 3));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAnalytics(false);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  if (!user) return null;

  if (loading && !data) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="lg:col-span-5 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-sm text-red-500 mb-4">
            {error || "Unable to load analytics"}
          </p>
          <Button onClick={() => void fetchAnalytics(true)} variant="outline">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const kpiCards = [
    {
      label: user.role === "STUDENT" ? "CGPA" : "Avg GPA",
      value: data.kpis.averageGpa.toFixed(2),
      sub: "Current GPA",
      subColor: "text-[#1d63ed] dark:text-blue-400",
      iconBg: "bg-blue-50 text-[#1d63ed] dark:bg-blue-950/60 dark:text-blue-400",
      icon: FileText,
    },
    {
      label: user.role === "STUDENT" ? "Courses Enrolled" : "Active Courses",
      value: data.kpis.totalCourses,
      sub: "This Semester",
      subColor: "text-emerald-600 dark:text-emerald-400",
      iconBg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
      icon: GraduationCap,
    },
    {
      label: "Assessments",
      value: data.kpis.totalRecords,
      sub: "This Semester",
      subColor: "text-violet-600 dark:text-violet-400",
      iconBg: "bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400",
      icon: ClipboardCheck,
    },
    {
      label: user.role === "STUDENT" ? "Active Cohort" : "Total Students",
      value: user.role === "STUDENT" ? "Top 15%" : data.kpis.totalStudents,
      sub: user.role === "STUDENT" ? "Academic Standing" : `${data.kpis.activeStudents} active`,
      subColor: "text-amber-600 dark:text-amber-400",
      iconBg: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
      icon: Trophy,
    },
    {
      label: "Attendance",
      value: `${data.kpis.attendanceRate}%`,
      sub: "This Semester",
      subColor: "text-rose-600 dark:text-rose-400",
      iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
      icon: CalendarCheck,
    },
  ];

  // Performance Donut calculations
  const totalGrades = data.gradeDistribution.reduce((sum, g) => sum + g.value, 0);
  const overallPerfPct =
    data.coursePerformance.length > 0
      ? Math.round(
          data.coursePerformance.reduce((sum, c) => sum + c.avgScore, 0) /
            data.coursePerformance.length
        )
      : Math.round((data.kpis.averageGpa / 4) * 100);

  const perfLabels = [
    {
      name: "A / A-",
      display: "Excellent",
      color: "#22c55e",
      dotClass: "bg-emerald-500",
    },
    {
      name: "B+ / B / B-",
      display: "Good",
      color: "#1d63ed",
      dotClass: "bg-[#1d63ed]",
    },
    {
      name: "C+ / C / C-",
      display: "Average",
      color: "#f59e0b",
      dotClass: "bg-amber-500",
    },
    {
      name: "D / F",
      display: "Needs Improvement",
      color: "#ef4444",
      dotClass: "bg-rose-500",
    },
  ];

  const donutData = perfLabels.map((item) => {
    const found = data.gradeDistribution.find((g) => g.name === item.name);
    const count = found?.value ?? 0;
    const pct = totalGrades > 0 ? Math.round((count / totalGrades) * 100) : 0;
    return {
      ...item,
      value: count,
      pct,
    };
  });

  const nonZeroDonut = donutData.filter((d) => d.value > 0);

  const quickAccessItems = [
    {
      label: "Results",
      href: "/records",
      icon: FileText,
      tileClass: "bg-blue-50 text-[#1d63ed] dark:bg-blue-950/60 dark:text-blue-400",
    },
    {
      label: "Courses",
      href: "/courses",
      icon: BookOpen,
      tileClass: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
    },
    {
      label: "Timetable",
      href: "/timetable",
      icon: CalendarDays,
      tileClass: "bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400",
    },
    {
      label: "Attendance",
      href: "/attendance",
      icon: CalendarCheck,
      tileClass: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
    },
    {
      label: user.role === "STUDENT" ? "Profile" : "Students",
      href: user.role === "STUDENT" ? "/profile" : "/students",
      icon: user.role === "STUDENT" ? User : Users,
      tileClass: "bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400",
    },
    {
      label: "Forum",
      href: "/forum",
      icon: MessageSquareText,
      tileClass: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Soft Sky-Blue Welcome Banner with Book Stack Illustration */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-gradient-to-r from-[#eef5ff] via-[#f5f9ff] to-[#e4efff] dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/40 px-6 py-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              {getGreeting()}, 👋
            </p>
            <h2 className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#1d63ed] dark:text-blue-400">
              {user.name}!
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Stay updated with your academic journey.
            </p>
          </div>

          {/* Cheerful Books & Plant SVG Illustration */}
          <div className="hidden sm:block shrink-0" aria-hidden="true">
            <svg
              width="210"
              height="96"
              viewBox="0 0 210 96"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Subtle sky clouds */}
              <ellipse cx="45" cy="36" rx="26" ry="12" fill="#DCEBFF" opacity="0.7" />
              <ellipse cx="155" cy="28" rx="34" ry="14" fill="#DCEBFF" opacity="0.7" />
              {/* Small birds */}
              <path d="M180 22 Q184 18 188 22 Q192 18 196 22" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M168 32 Q171 29 174 32 Q177 29 180 32" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" />
              {/* Potted plant */}
              <rect x="26" y="66" width="20" height="20" rx="4" fill="#E2E8F0" />
              <rect x="24" y="64" width="24" height="5" rx="2" fill="#CBD5E1" />
              <path d="M36 64 C36 50 26 42 22 32 C30 34 36 44 36 52" fill="#22C55E" />
              <path d="M36 64 C36 48 48 40 52 28 C44 32 37 42 36 52" fill="#16A34A" />
              <path d="M36 64 C36 46 36 32 36 22 C40 32 40 46 36 58" fill="#4ADE80" />
              {/* Bottom Blue Book */}
              <rect x="74" y="70" width="110" height="16" rx="3" fill="#1D4ED8" />
              <rect x="78" y="73" width="96" height="10" rx="2" fill="#EFF6FF" />
              <rect x="74" y="70" width="14" height="16" rx="2" fill="#1E40AF" />
              {/* Middle Amber Book */}
              <rect x="82" y="53" width="98" height="16" rx="3" fill="#F59E0B" />
              <rect x="86" y="56" width="84" height="10" rx="2" fill="#FFFBEB" />
              <rect x="82" y="53" width="14" height="16" rx="2" fill="#D97706" />
              {/* Top Royal Blue Book */}
              <rect x="90" y="36" width="88" height="16" rx="3" fill="#2563EB" />
              <rect x="94" y="39" width="74" height="10" rx="2" fill="#EFF6FF" />
              <rect x="90" y="36" width="14" height="16" rx="2" fill="#1D4ED8" />
            </svg>
          </div>
        </div>
      </div>

      {/* 2. Five Pastel-Icon KPI Cards */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="shadow-xs hover:shadow-md transition-shadow">
              <CardContent className="p-4 flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground truncate">
                    {item.label}
                  </p>
                  <p className="text-2xl font-bold tracking-tight text-foreground leading-tight mt-0.5">
                    {item.value}
                  </p>
                  <p className={`text-[11px] font-medium mt-0.5 ${item.subColor}`}>
                    {item.sub}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 3. Middle Row: Recent Results + Notice Board */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-bold">Recent Results</CardTitle>
            <Link
              to="/records"
              className="text-xs font-semibold text-[#1d63ed] hover:underline"
            >
              View All Results
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentRecords.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No recent assessment results yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Subject</TableHead>
                    <TableHead>Assessment</TableHead>
                    <TableHead className="text-center">Grade</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead className="text-right">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentRecords.slice(0, 5).map((rec) => (
                    <TableRow key={rec.id}>
                      <TableCell>
                        <div className="font-semibold text-foreground">
                          {rec.course.title}
                        </div>
                        {user.role !== "STUDENT" ? (
                          <div className="text-[11px] text-muted-foreground">
                            {rec.student.user.name} ({rec.course.code})
                          </div>
                        ) : (
                          <div className="text-[11px] text-muted-foreground">
                            {rec.course.code}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {rec.assessment}
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${getCircularGradeClass(
                            rec.grade
                          )}`}
                        >
                          {rec.grade}
                        </span>
                      </TableCell>
                      <TableCell className="font-semibold text-sm">
                        {rec.score}/{rec.maxScore}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground whitespace-nowrap">
                        {formatShortDate(rec.recordedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-bold">Notice Board</CardTitle>
            <Link
              to="/announcements"
              className="text-xs font-semibold text-[#1d63ed] hover:underline"
            >
              View All Notices
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {announcements.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No campus notices published yet.
              </p>
            ) : (
              announcements.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3.5 rounded-xl border border-border/80 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/60"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100/80 text-[#1d63ed] dark:bg-blue-950/60 dark:text-blue-400">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground leading-snug">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                      {item.body}
                    </p>
                    <p className="mt-1.5 text-[11px] font-semibold text-[#1d63ed] dark:text-blue-400">
                      {formatShortDate(item.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* 4. Bottom Row: Academic Calendar + Quick Access + Performance Overview Donut */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Academic Calendar */}
        <Card className="lg:col-span-4 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-bold">Academic Calendar</CardTitle>
            <Link
              to="/timetable"
              className="text-xs font-semibold text-[#1d63ed] hover:underline"
            >
              View Calendar
            </Link>
          </CardHeader>
          <CardContent>
            <p className="text-center text-sm font-semibold text-foreground mb-3">
              {monthLabel}
            </p>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground mb-1.5">
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
              <span className="text-rose-500">Sun</span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {calendarCells.map((cell, idx) => {
                const isToday = cell.inMonth && cell.day === now.getDate();
                return (
                  <div
                    key={idx}
                    className={`flex h-8 items-center justify-center rounded-lg font-medium ${
                      isToday
                        ? "bg-[#1d63ed] text-white font-bold shadow-xs"
                        : !cell.inMonth
                          ? "text-muted-foreground/40"
                          : cell.isSunday
                            ? "text-rose-500"
                            : "text-foreground hover:bg-muted"
                    }`}
                  >
                    {cell.day}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Quick Access 3x2 Tiles */}
        <Card className="lg:col-span-4 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold">Quick Access</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3 pt-1">
              {quickAccessItems.map((tile) => {
                const Icon = tile.icon;
                return (
                  <Link
                    key={tile.label}
                    to={tile.href}
                    className="group flex flex-col items-center justify-center rounded-xl border border-transparent bg-slate-50/80 dark:bg-slate-900/50 p-3.5 text-center transition-all hover:border-blue-200 dark:hover:border-blue-800 hover:bg-white dark:hover:bg-slate-800 hover:shadow-sm"
                  >
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${tile.tileClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mt-2 text-xs font-medium text-foreground">
                      {tile.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Performance Overview Donut Chart */}
        <Card className="lg:col-span-4 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-bold">Performance Overview</CardTitle>
            <Link
              to="/records"
              className="text-xs font-semibold text-[#1d63ed] hover:underline"
            >
              View Details
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4 pt-2">
            <div className="relative h-44 w-44 shrink-0">
              {nonZeroDonut.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No scores yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroDonut}
                      dataKey="value"
                      nameKey="display"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {nonZeroDonut.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "0.75rem",
                        color: "var(--foreground)",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-foreground leading-none">
                  {overallPerfPct}%
                </span>
                <span className="mt-1 text-[10px] leading-tight text-muted-foreground">
                  Overall
                  <br />
                  Performance
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5 text-xs">
              {donutData.map((row) => (
                <div key={row.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${row.dotClass}`}
                    />
                    <span className="truncate text-foreground font-medium">
                      {row.display}
                    </span>
                  </div>
                  <span className="font-semibold text-foreground">{row.pct}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 5. Detailed Recharts Analytics Section */}
      <div className="pt-2 space-y-3">
        <h3 className="text-base font-bold tracking-tight text-foreground">
          Detailed Academic & Attendance Analytics
        </h3>
        <AnalyticsCharts
          attendanceTrend={data.attendanceTrend}
          coursePerformance={data.coursePerformance}
          gradeDistribution={data.gradeDistribution}
          departmentBreakdown={data.departmentBreakdown}
          role={user.role}
        />
      </div>
    </div>
  );
}
