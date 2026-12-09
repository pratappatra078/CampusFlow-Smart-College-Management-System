import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  XCircle,
  ShieldAlert,
  CalendarCheck,
  Trash2,
  Save,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { bulkAttendanceSchema } from "@/lib/validations";
import { formatShortDate, toIsoDateInput } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";

interface CourseOption {
  id: string;
  code: string;
  title: string;
  teacherId: string | null;
  enrolledStudents: Array<{
    id: string;
    studentCode: string;
    name: string;
    email: string;
  }>;
}

interface AttendanceRecord {
  id: string;
  date: string;
  status: AttendanceStatus;
  notes: string | null;
  student: {
    id: string;
    studentCode: string;
    user: { name: string; email: string };
  };
  course: { id: string; code: string; title: string };
  markedBy: { id: string; name: string } | null;
}

interface AttendanceSummary {
  total: number;
  present: number;
  late: number;
  excused: number;
  absent: number;
  rate: number;
}

const STATUS_BADGE: Record<
  AttendanceStatus,
  "success" | "warning" | "info" | "destructive"
> = {
  PRESENT: "success",
  LATE: "warning",
  EXCUSED: "info",
  ABSENT: "destructive",
};

export function AttendancePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canMark = user?.role === "ADMIN" || user?.role === "TEACHER";

  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary>({
    total: 0,
    present: 0,
    late: 0,
    excused: 0,
    absent: 0,
    rate: 100,
  });
  const [loading, setLoading] = useState(true);

  const [courseFilter, setCourseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [markDate, setMarkDate] = useState(() => toIsoDateInput(new Date()));
  const [draftEdits, setDraftEdits] = useState<
    Record<string, Record<string, { status: AttendanceStatus; notes: string }>>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const loadAttendance = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (courseFilter !== "ALL") params.set("courseId", courseFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (dateFilter) params.set("date", dateFilter);

      const courseUrl =
        user?.role === "TEACHER" ? "/api/courses?mine=true" : "/api/courses";

      const [attRes, courseRes] = await Promise.all([
        apiFetch<{ attendances: AttendanceRecord[]; summary: AttendanceSummary }>(
          `/api/attendance?${params.toString()}`
        ),
        apiFetch<{ courses: CourseOption[] }>(courseUrl),
      ]);

      setAttendances(attRes.attendances ?? []);
      if (attRes.summary) setSummary(attRes.summary);

      const loadedCourses = courseRes.courses ?? [];
      setCourses(loadedCourses);
      if (!selectedCourseId && loadedCourses.length > 0) {
        setSelectedCourseId(loadedCourses[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [courseFilter, statusFilter, dateFilter, user?.role, selectedCourseId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAttendance();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAttendance]);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) ?? null;
  const sessionKey = activeCourse ? `${activeCourse.id}:${markDate}` : "";

  const rosterStatuses = useMemo(() => {
    if (!activeCourse) return {};
    const savedEdits = draftEdits[sessionKey] ?? {};
    const result: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const student of activeCourse.enrolledStudents) {
      if (savedEdits[student.id]) {
        result[student.id] = savedEdits[student.id];
      } else {
        const existing = attendances.find(
          (a) =>
            a.course.id === activeCourse.id &&
            a.student.id === student.id &&
            toIsoDateInput(a.date) === markDate
        );
        result[student.id] = {
          status: existing?.status ?? "PRESENT",
          notes: existing?.notes ?? "",
        };
      }
    }
    return result;
  }, [activeCourse, markDate, attendances, draftEdits, sessionKey]);

  const updateRosterEntry = (
    studentId: string,
    patch: Partial<{ status: AttendanceStatus; notes: string }>
  ) => {
    if (!sessionKey) return;
    const current = rosterStatuses[studentId] ?? {
      status: "PRESENT" as AttendanceStatus,
      notes: "",
    };
    setDraftEdits((prev) => ({
      ...prev,
      [sessionKey]: {
        ...rosterStatuses,
        [studentId]: { ...current, ...patch },
      },
    }));
  };

  const setAllRosterStatus = (status: AttendanceStatus) => {
    if (!activeCourse || !sessionKey) return;
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const student of activeCourse.enrolledStudents) {
      next[student.id] = {
        status,
        notes: rosterStatuses[student.id]?.notes ?? "",
      };
    }
    setDraftEdits((prev) => ({ ...prev, [sessionKey]: next }));
  };

  const handleBulkSave = async () => {
    if (!activeCourse) return;
    const entries = activeCourse.enrolledStudents.map((student) => ({
      studentId: student.id,
      status: rosterStatuses[student.id]?.status ?? "PRESENT",
      notes: rosterStatuses[student.id]?.notes ?? "",
    }));

    const parsed = bulkAttendanceSchema.safeParse({
      courseId: activeCourse.id,
      date: markDate,
      entries,
    });

    if (!parsed.success) {
      toast({
        type: "error",
        title: "Validation error",
        description:
          parsed.error.issues[0]?.message ?? "Please ensure students are enrolled.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const json = await apiFetch<{ count: number }>("/api/attendance", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      toast({
        type: "success",
        title: "Attendance recorded",
        description: `Saved ${json.count} student entries for ${activeCourse.code} on ${markDate}.`,
      });
      await loadAttendance();
    } catch (err) {
      toast({
        type: "error",
        title: "Save failed",
        description: err instanceof Error ? err.message : "Unable to save attendance",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleInlineStatusUpdate = async (
    recordId: string,
    newStatus: AttendanceStatus
  ) => {
    try {
      await apiFetch(`/api/attendance/${recordId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      toast({
        type: "success",
        title: "Attendance updated",
        description: `Marked as ${newStatus}`,
      });
      await loadAttendance();
    } catch {
      toast({
        type: "error",
        title: "Update failed",
        description: "Could not update attendance status",
      });
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    try {
      await apiFetch(`/api/attendance/${recordId}`, { method: "DELETE" });
      toast({
        type: "success",
        title: "Record deleted",
        description: "Attendance entry removed.",
      });
      await loadAttendance();
    } catch {
      toast({
        type: "error",
        title: "Delete failed",
        description: "Could not delete entry",
      });
    }
  };

  const HistorySection = (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Courses</SelectItem>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="PRESENT">Present</SelectItem>
                <SelectItem value="LATE">Late</SelectItem>
                <SelectItem value="EXCUSED">Excused</SelectItem>
                <SelectItem value="ABSENT">Absent</SelectItem>
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />

            <Button
              variant="outline"
              onClick={() => {
                setCourseFilter("ALL");
                setStatusFilter("ALL");
                setDateFilter("");
              }}
            >
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Attendance Log ({attendances.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Loading attendance records...
            </p>
          ) : attendances.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No attendance entries found for the selected filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  {user?.role !== "STUDENT" ? <TableHead>Student</TableHead> : null}
                  <TableHead>Course</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Notes</TableHead>
                  {canMark ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendances.map((rec) => (
                  <TableRow key={rec.id}>
                    <TableCell className="font-medium">
                      {formatShortDate(rec.date)}
                    </TableCell>
                    {user?.role !== "STUDENT" ? (
                      <TableCell>
                        <div className="font-medium">{rec.student.user.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {rec.student.studentCode}
                        </div>
                      </TableCell>
                    ) : null}
                    <TableCell>
                      <span className="font-medium">{rec.course.code}</span>
                      <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">
                        {rec.course.title}
                      </span>
                    </TableCell>
                    <TableCell>
                      {canMark ? (
                        <Select
                          value={rec.status}
                          onValueChange={(val) =>
                            handleInlineStatusUpdate(
                              rec.id,
                              val as AttendanceStatus
                            )
                          }
                        >
                          <SelectTrigger className="h-7 w-28 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PRESENT">PRESENT</SelectItem>
                            <SelectItem value="LATE">LATE</SelectItem>
                            <SelectItem value="EXCUSED">EXCUSED</SelectItem>
                            <SelectItem value="ABSENT">ABSENT</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant={STATUS_BADGE[rec.status]}>
                          {rec.status}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                      {rec.notes || "—"}
                    </TableCell>
                    {canMark ? (
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteRecord(rec.id)}
                          className="text-muted-foreground hover:text-destructive"
                          title="Delete entry"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Attendance Tracking</h2>
        <p className="text-sm text-muted-foreground">
          {canMark
            ? "Mark daily class attendance rosters and review attendance compliance."
            : "Monitor your course attendance standing and daily session logs."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Attendance Rate</p>
              <p className="text-2xl font-bold mt-1">{summary.rate}%</p>
            </div>
            <CalendarCheck className="h-5 w-5 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Present</p>
              <p className="text-2xl font-bold mt-1 text-emerald-600">
                {summary.present}
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Late</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">
                {summary.late}
              </p>
            </div>
            <Clock className="h-5 w-5 text-amber-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Excused</p>
              <p className="text-2xl font-bold mt-1 text-blue-600">
                {summary.excused}
              </p>
            </div>
            <ShieldAlert className="h-5 w-5 text-blue-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Absent</p>
              <p className="text-2xl font-bold mt-1 text-red-600">
                {summary.absent}
              </p>
            </div>
            <XCircle className="h-5 w-5 text-red-500" />
          </CardContent>
        </Card>
      </div>

      {canMark ? (
        <Tabs defaultValue="mark">
          <TabsList>
            <TabsTrigger value="mark">Mark Class Roster</TabsTrigger>
            <TabsTrigger value="history">Attendance History</TabsTrigger>
          </TabsList>

          <TabsContent value="mark" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Class Session Roll Call</CardTitle>
                <CardDescription>
                  Select a course and date to mark or update attendance for all enrolled students.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-3 items-end">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Course</Label>
                    <Select
                      value={selectedCourseId}
                      onValueChange={setSelectedCourseId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select course..." />
                      </SelectTrigger>
                      <SelectContent>
                        {courses.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.code} — {c.title} ({c.enrolledStudents.length} students)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="mark-date">Session Date</Label>
                    <Input
                      id="mark-date"
                      type="date"
                      value={markDate}
                      onChange={(e) => setMarkDate(e.target.value)}
                    />
                  </div>
                </div>

                {!activeCourse || activeCourse.enrolledStudents.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No enrolled students in this course yet. Enroll students from the Courses page.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border py-3">
                      <span className="text-xs font-medium text-muted-foreground">
                        Quick Actions ({activeCourse.enrolledStudents.length} enrolled)
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setAllRosterStatus("PRESENT")}
                        >
                          Mark All Present
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setAllRosterStatus("ABSENT")}
                        >
                          Mark All Absent
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {activeCourse.enrolledStudents.map((student) => {
                        const entry = rosterStatuses[student.id] ?? {
                          status: "PRESENT" as AttendanceStatus,
                          notes: "",
                        };
                        return (
                          <div
                            key={student.id}
                            className="flex flex-col gap-3 rounded-xl border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-sm">
                                {student.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {student.studentCode} • {student.email}
                              </p>
                            </div>

                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                              <div className="flex gap-1">
                                {(
                                  ["PRESENT", "LATE", "EXCUSED", "ABSENT"] as AttendanceStatus[]
                                ).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() =>
                                      updateRosterEntry(student.id, { status: st })
                                    }
                                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer border ${
                                      entry.status === st
                                        ? st === "PRESENT"
                                          ? "bg-emerald-600 text-white border-emerald-600"
                                          : st === "LATE"
                                            ? "bg-amber-500 text-white border-amber-500"
                                            : st === "EXCUSED"
                                              ? "bg-blue-600 text-white border-blue-600"
                                              : "bg-red-600 text-white border-red-600"
                                        : "bg-card text-muted-foreground border-border hover:bg-secondary"
                                    }`}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>

                              <Input
                                placeholder="Optional note..."
                                className="h-8 sm:w-44 text-xs"
                                value={entry.notes}
                                onChange={(e) =>
                                  updateRosterEntry(student.id, {
                                    notes: e.target.value,
                                  })
                                }
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button onClick={handleBulkSave} disabled={submitting}>
                        <Save className="h-4 w-4" />
                        {submitting ? "Saving Roster..." : "Save Class Attendance"}
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">{HistorySection}</TabsContent>
        </Tabs>
      ) : (
        HistorySection
      )}
    </div>
  );
}
