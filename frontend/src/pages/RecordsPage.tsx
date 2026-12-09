import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Award, TrendingUp, FileCheck2 } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  AssessmentCategoryValues,
  createAcademicRecordSchema,
  updateAcademicRecordSchema,
} from "@/lib/validations";
import { computeGradeAndGpa, getGradeBadgeVariant } from "@/lib/grades";
import { formatShortDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useToast } from "@/components/ui/toast";

interface AcademicRecordRow {
  id: string;
  studentId: string;
  courseId: string;
  assessment: string;
  category: string;
  score: number;
  maxScore: number;
  grade: string;
  gpaPoints: number;
  semester: string;
  remarks: string | null;
  recordedAt: string;
  student: {
    id: string;
    studentCode: string;
    user: { name: string; email: string };
  };
  course: { id: string; code: string; title: string; credits: number };
}

interface CourseOption {
  id: string;
  code: string;
  title: string;
  enrolledStudents: Array<{ id: string; name: string; studentCode: string }>;
}

interface StudentOption {
  id: string;
  name: string;
  studentCode: string;
}

const EMPTY_RECORD_FORM = {
  courseId: "",
  studentId: "",
  assessment: "",
  category: "EXAM" as (typeof AssessmentCategoryValues)[number],
  score: "85",
  maxScore: "100",
  semester: "Fall 2026",
  remarks: "",
};

export function RecordsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = user?.role === "ADMIN" || user?.role === "TEACHER";

  const [records, setRecords] = useState<AcademicRecordRow[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    averageGpa: 0,
    averagePercentage: 0,
  });
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [courseFilter, setCourseFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AcademicRecordRow | null>(null);
  const [form, setForm] = useState(EMPTY_RECORD_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AcademicRecordRow | null>(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (courseFilter !== "ALL") params.set("courseId", courseFilter);
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);

      const courseUrl =
        user?.role === "TEACHER" ? "/api/courses?mine=true" : "/api/courses";

      const [recRes, courseRes] = await Promise.all([
        apiFetch<{
          records: AcademicRecordRow[];
          summary: { total: number; averageGpa: number; averagePercentage: number };
        }>(`/api/academic-records?${params.toString()}`),
        apiFetch<{ courses: CourseOption[] }>(courseUrl),
      ]);

      setRecords(recRes.records ?? []);
      if (recRes.summary) setSummary(recRes.summary);
      setCourses(courseRes.courses ?? []);

      if (canEdit) {
        const sRes = await apiFetch<{ students: StudentOption[] }>("/api/students");
        setStudents(sRes.students ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [courseFilter, categoryFilter, user?.role, canEdit]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = () => {
    const defaultCourse = courses[0];
    const defaultStudent =
      defaultCourse?.enrolledStudents[0]?.id ?? students[0]?.id ?? "";
    setEditingRecord(null);
    setForm({
      ...EMPTY_RECORD_FORM,
      courseId: defaultCourse?.id ?? "",
      studentId: defaultStudent,
    });
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEditModal = (rec: AcademicRecordRow) => {
    setEditingRecord(rec);
    setForm({
      courseId: rec.courseId,
      studentId: rec.studentId,
      assessment: rec.assessment,
      category: rec.category as (typeof AssessmentCategoryValues)[number],
      score: String(rec.score),
      maxScore: String(rec.maxScore),
      semester: rec.semester,
      remarks: rec.remarks ?? "",
    });
    setFieldErrors({});
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      courseId: form.courseId,
      studentId: form.studentId,
      assessment: form.assessment,
      category: form.category,
      score: Number(form.score),
      maxScore: Number(form.maxScore),
      semester: form.semester,
      remarks: form.remarks,
    };

    const schema = editingRecord
      ? updateAcademicRecordSchema
      : createAcademicRecordSchema;
    const parsed = schema.safeParse(payload);

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        nextErrors[String(issue.path[0] ?? "form")] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const url = editingRecord
        ? `/api/academic-records/${editingRecord.id}`
        : "/api/academic-records";
      const method = editingRecord ? "PATCH" : "POST";

      const json = await apiFetch<{ record: { grade: string } }>(url, {
        method,
        body: JSON.stringify(parsed.data),
      });

      toast({
        type: "success",
        title: editingRecord ? "Grade updated" : "Grade recorded",
        description: `${form.assessment} — Grade ${json.record.grade}`,
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Save failed",
        description: err instanceof Error ? err.message : "Unable to save record",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/academic-records/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast({
        type: "success",
        title: "Record deleted",
        description: `${deleteTarget.assessment} was removed.`,
      });
      setDeleteTarget(null);
      await loadData();
    } catch {
      toast({
        type: "error",
        title: "Delete failed",
        description: "Unable to delete academic record",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const numericScore = Number(form.score);
  const numericMax = Number(form.maxScore);
  const previewGrade =
    !Number.isNaN(numericScore) && !Number.isNaN(numericMax) && numericMax > 0
      ? computeGradeAndGpa(numericScore, numericMax)
      : null;

  const chartDataMap = new Map<string, { code: string; totalPct: number; count: number }>();
  for (const r of records) {
    const pct = r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0;
    const current = chartDataMap.get(r.course.code) ?? {
      code: r.course.code,
      totalPct: 0,
      count: 0,
    };
    current.totalPct += pct;
    current.count += 1;
    chartDataMap.set(r.course.code, current);
  }
  const chartData = Array.from(chartDataMap.values()).map((item) => ({
    code: item.code,
    avgScore: Math.round((item.totalPct / item.count) * 10) / 10,
  }));

  const selectedCourseObj = courses.find((c) => c.id === form.courseId);
  const selectableStudents =
    selectedCourseObj && selectedCourseObj.enrolledStudents.length > 0
      ? selectedCourseObj.enrolledStudents
      : students;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {user?.role === "STUDENT" ? "Academic Transcript" : "Academic Records & Grades"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {canEdit
              ? "Record exam, quiz, lab, and project evaluations with automatic GPA calculation."
              : "View your graded assessments, course averages, and cumulative GPA."}
          </p>
        </div>

        {canEdit ? (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Grade Record
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Average GPA</p>
              <p className="text-3xl font-bold mt-1">
                {summary.averageGpa.toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg bg-amber-500/10 p-2.5 text-amber-600">
              <Award className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Average Score</p>
              <p className="text-3xl font-bold mt-1">
                {summary.averagePercentage}%
              </p>
            </div>
            <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Assessments</p>
              <p className="text-3xl font-bold mt-1">{summary.total}</p>
            </div>
            <div className="rounded-lg bg-emerald-500/10 p-2.5 text-emerald-600">
              <FileCheck2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {chartData.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Course Score Overview</CardTitle>
            <CardDescription>
              Average percentage performance across filtered assessments
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="code"
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      color: "var(--foreground)",
                    }}
                    formatter={(val) => [`${val ?? 0}%`, "Average"]}
                  />
                  <Bar
                    dataKey="avgScore"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-3">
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

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Categories</SelectItem>
                {AssessmentCategoryValues.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              onClick={() => {
                setCourseFilter("ALL");
                setCategoryFilter("ALL");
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
            Assessment Records ({records.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Loading academic records...
            </p>
          ) : records.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No academic records found.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {user?.role !== "STUDENT" ? <TableHead>Student</TableHead> : null}
                  <TableHead>Course</TableHead>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Semester</TableHead>
                  <TableHead>Recorded</TableHead>
                  {canEdit ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((rec) => (
                  <TableRow key={rec.id}>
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
                      <div className="text-xs text-muted-foreground max-w-[180px] truncate">
                        {rec.course.title}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{rec.assessment}</div>
                      <div className="text-xs text-muted-foreground">
                        {rec.category}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">
                        {rec.score} / {rec.maxScore}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getGradeBadgeVariant(rec.grade)}>
                        {rec.grade} ({rec.gpaPoints.toFixed(1)})
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {rec.semester}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatShortDate(rec.recordedAt)}
                    </TableCell>
                    {canEdit ? (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditModal(rec)}
                            title="Edit grade"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(rec)}
                            title="Delete record"
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingRecord ? "Edit Academic Record" : "Add Academic Record"}
            </DialogTitle>
            <DialogDescription>
              Letter grade and 4.0 GPA points are calculated automatically from score.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Course</Label>
                <Select
                  value={form.courseId}
                  disabled={Boolean(editingRecord)}
                  onValueChange={(val) => {
                    const nextCourse = courses.find((c) => c.id === val);
                    setForm({
                      ...form,
                      courseId: val,
                      studentId:
                        nextCourse?.enrolledStudents[0]?.id ?? form.studentId,
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.code} — {c.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.courseId ? (
                  <p className="text-xs text-red-500">{fieldErrors.courseId}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label>Student</Label>
                <Select
                  value={form.studentId}
                  disabled={Boolean(editingRecord)}
                  onValueChange={(val) => setForm({ ...form, studentId: val })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableStudents.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.studentCode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.studentId ? (
                  <p className="text-xs text-red-500">{fieldErrors.studentId}</p>
                ) : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="r-assess">Assessment Name</Label>
                <Input
                  id="r-assess"
                  value={form.assessment}
                  onChange={(e) =>
                    setForm({ ...form, assessment: e.target.value })
                  }
                  placeholder="Midterm Examination"
                />
                {fieldErrors.assessment ? (
                  <p className="text-xs text-red-500">{fieldErrors.assessment}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      category: val as (typeof AssessmentCategoryValues)[number],
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AssessmentCategoryValues.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="r-sem">Semester</Label>
                <Input
                  id="r-sem"
                  value={form.semester}
                  onChange={(e) =>
                    setForm({ ...form, semester: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="r-score">Score</Label>
                <Input
                  id="r-score"
                  type="number"
                  step="0.5"
                  min={0}
                  value={form.score}
                  onChange={(e) => setForm({ ...form, score: e.target.value })}
                />
                {fieldErrors.score ? (
                  <p className="text-xs text-red-500">{fieldErrors.score}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="r-max">Max Score</Label>
                <Input
                  id="r-max"
                  type="number"
                  step="1"
                  min={1}
                  value={form.maxScore}
                  onChange={(e) =>
                    setForm({ ...form, maxScore: e.target.value })
                  }
                />
              </div>
            </div>

            {previewGrade ? (
              <div className="flex items-center justify-between rounded-lg bg-secondary/70 px-3.5 py-2.5 text-sm">
                <span className="text-muted-foreground">
                  Computed Grade ({previewGrade.percentage}%)
                </span>
                <Badge variant={getGradeBadgeVariant(previewGrade.grade)}>
                  {previewGrade.grade} • {previewGrade.gpaPoints.toFixed(1)} GPA
                </Badge>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="r-remarks">Instructor Remarks (optional)</Label>
              <Input
                id="r-remarks"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="Strong analytical breakdown..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : editingRecord
                    ? "Save Grade"
                    : "Record Grade"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Academic Record</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget?.assessment}
              </span>{" "}
              for {deleteTarget?.student.user.name}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={submitting}
            >
              {submitting ? "Deleting..." : "Delete Record"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
