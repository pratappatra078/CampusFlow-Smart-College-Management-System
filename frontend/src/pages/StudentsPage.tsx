import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  GraduationCap,
  CalendarCheck,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { createStudentSchema, updateStudentSchema } from "@/lib/validations";
import { getGradeBadgeVariant } from "@/lib/grades";
import { formatShortDate, getInitials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

interface CourseSummary {
  id: string;
  code: string;
  title: string;
}

interface StudentRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  studentCode: string;
  department: string;
  year: number;
  semester: string;
  phone: string | null;
  address: string | null;
  status: "ACTIVE" | "INACTIVE" | "GRADUATED" | "SUSPENDED";
  enrollmentDate: string;
  enrolledCourses: CourseSummary[];
  attendanceRate: number;
  gpa: number;
  recordsCount: number;
}

interface StudentDetail {
  id: string;
  studentCode: string;
  department: string;
  year: number;
  semester: string;
  phone: string | null;
  address: string | null;
  status: string;
  gpa: number;
  attendanceRate: number;
  user: { name: string; email: string };
  enrollments: Array<{
    course: { id: string; code: string; title: string; credits: number };
  }>;
  academicRecords: Array<{
    id: string;
    assessment: string;
    score: number;
    maxScore: number;
    grade: string;
    gpaPoints: number;
    course: { code: string };
  }>;
  attendances: Array<{
    id: string;
    date: string;
    status: string;
    course: { code: string };
  }>;
}

const DEPARTMENTS = [
  "Computer Science",
  "Data Science",
  "Electrical Engineering",
  "Business Analytics",
  "Mathematics",
];

const STATUS_BADGE: Record<
  StudentRow["status"],
  "success" | "secondary" | "info" | "destructive"
> = {
  ACTIVE: "success",
  INACTIVE: "secondary",
  GRADUATED: "info",
  SUSPENDED: "destructive",
};

const EMPTY_FORM = {
  name: "",
  email: "",
  password: "",
  studentCode: "",
  department: "Computer Science",
  year: "1",
  semester: "Fall 2026",
  phone: "",
  address: "",
  status: "ACTIVE" as StudentRow["status"],
  courseIds: [] as string[],
};

export function StudentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMIN";

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<StudentDetail | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentRow | null>(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (departmentFilter !== "ALL") params.set("department", departmentFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const [studentsRes, coursesRes] = await Promise.all([
        apiFetch<{ students: StudentRow[] }>(`/api/students?${params.toString()}`),
        apiFetch<{ courses: CourseSummary[] }>("/api/courses"),
      ]);

      setStudents(studentsRes.students ?? []);
      setCourses(coursesRes.courses ?? []);
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = () => {
    setEditingStudent(null);
    setForm({
      ...EMPTY_FORM,
      studentCode: `CF-2026-${String(students.length + 1).padStart(3, "0")}`,
    });
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEditModal = (student: StudentRow) => {
    setEditingStudent(student);
    setForm({
      name: student.name,
      email: student.email,
      password: "",
      studentCode: student.studentCode,
      department: student.department,
      year: String(student.year),
      semester: student.semester,
      phone: student.phone ?? "",
      address: student.address ?? "",
      status: student.status,
      courseIds: student.enrolledCourses.map((c) => c.id),
    });
    setFieldErrors({});
    setFormOpen(true);
  };

  const openDetailModal = async (studentId: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setSelectedDetail(null);
    try {
      const json = await apiFetch<{ student: StudentDetail }>(
        `/api/students/${studentId}`
      );
      setSelectedDetail(json.student);
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleCourseSelection = (courseId: string) => {
    setForm((prev) => ({
      ...prev,
      courseIds: prev.courseIds.includes(courseId)
        ? prev.courseIds.filter((id) => id !== courseId)
        : [...prev.courseIds, courseId],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      email: form.email,
      ...(editingStudent ? {} : { password: form.password || undefined }),
      studentCode: form.studentCode,
      department: form.department,
      year: Number(form.year),
      semester: form.semester,
      phone: form.phone,
      address: form.address,
      status: form.status,
      courseIds: form.courseIds,
    };

    const schema = editingStudent ? updateStudentSchema : createStudentSchema;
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
      const url = editingStudent
        ? `/api/students/${editingStudent.id}`
        : "/api/students";
      const method = editingStudent ? "PATCH" : "POST";

      await apiFetch(url, {
        method,
        body: JSON.stringify(parsed.data),
      });

      toast({
        type: "success",
        title: editingStudent ? "Student updated" : "Student created",
        description: `${form.name} (${form.studentCode}) has been saved.`,
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not save student",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/students/${deleteTarget.id}`, { method: "DELETE" });
      toast({
        type: "success",
        title: "Student removed",
        description: `${deleteTarget.name} has been deleted.`,
      });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Unable to remove student",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Student Directory</h2>
          <p className="text-sm text-muted-foreground">
            Manage student profiles, department enrollments, attendance standing, and GPA.
          </p>
        </div>
        {isAdmin ? (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Student
          </Button>
        ) : null}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or student ID..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Departments</SelectItem>
                {DEPARTMENTS.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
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
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
                <SelectItem value="GRADUATED">Graduated</SelectItem>
                <SelectItem value="SUSPENDED">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Enrolled Students ({students.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Loading students...
            </div>
          ) : students.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No students matched your current filters.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Student ID</TableHead>
                  <TableHead>Department & Year</TableHead>
                  <TableHead>Courses</TableHead>
                  <TableHead>Attendance</TableHead>
                  <TableHead>GPA</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                          {getInitials(student.name)}
                        </div>
                        <div>
                          <div className="font-medium">{student.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {student.email}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {student.studentCode}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{student.department}</div>
                      <div className="text-xs text-muted-foreground">
                        Year {student.year} • {student.semester}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {student.enrolledCourses.length === 0 ? (
                          <span className="text-xs text-muted-foreground">None</span>
                        ) : (
                          student.enrolledCourses.slice(0, 2).map((c) => (
                            <Badge key={c.id} variant="secondary">
                              {c.code}
                            </Badge>
                          ))
                        )}
                        {student.enrolledCourses.length > 2 ? (
                          <Badge variant="outline">
                            +{student.enrolledCourses.length - 2}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{student.attendanceRate}%</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold">
                        {student.gpa.toFixed(2)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[student.status]}>
                        {student.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDetailModal(student.id)}
                          title="View profile"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {isAdmin ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditModal(student)}
                              title="Edit student"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteTarget(student)}
                              title="Delete student"
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingStudent ? "Edit Student Profile" : "Enroll New Student"}
            </DialogTitle>
            <DialogDescription>
              {editingStudent
                ? "Update academic details, status, and course enrollments."
                : "Create a student account and assign initial courses."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-name">Full Name</Label>
                <Input
                  id="s-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Alex Rivera"
                />
                {fieldErrors.name ? (
                  <p className="text-xs text-red-500">{fieldErrors.name}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s-email">Email</Label>
                <Input
                  id="s-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="alex.rivera@campusflow.edu"
                />
                {fieldErrors.email ? (
                  <p className="text-xs text-red-500">{fieldErrors.email}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s-code">Student ID</Label>
                <Input
                  id="s-code"
                  value={form.studentCode}
                  onChange={(e) =>
                    setForm({ ...form, studentCode: e.target.value })
                  }
                  placeholder="CF-2026-009"
                />
                {fieldErrors.studentCode ? (
                  <p className="text-xs text-red-500">{fieldErrors.studentCode}</p>
                ) : null}
              </div>

              {!editingStudent ? (
                <div className="space-y-1.5">
                  <Label htmlFor="s-pass">Initial Password</Label>
                  <Input
                    id="s-pass"
                    type="password"
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder="Defaults to Student@123"
                  />
                  {fieldErrors.password ? (
                    <p className="text-xs text-red-500">{fieldErrors.password}</p>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(val) =>
                      setForm({ ...form, status: val as StudentRow["status"] })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">Active</SelectItem>
                      <SelectItem value="INACTIVE">Inactive</SelectItem>
                      <SelectItem value="GRADUATED">Graduated</SelectItem>
                      <SelectItem value="SUSPENDED">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Department</Label>
                <Select
                  value={form.department}
                  onValueChange={(val) => setForm({ ...form, department: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {dept}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Year</Label>
                  <Select
                    value={form.year}
                    onValueChange={(val) => setForm({ ...form, year: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Year 1</SelectItem>
                      <SelectItem value="2">Year 2</SelectItem>
                      <SelectItem value="3">Year 3</SelectItem>
                      <SelectItem value="4">Year 4</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="s-sem">Semester</Label>
                  <Input
                    id="s-sem"
                    value={form.semester}
                    onChange={(e) =>
                      setForm({ ...form, semester: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s-phone">Phone (optional)</Label>
                <Input
                  id="s-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1 (555) 123-4567"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s-address">Address (optional)</Label>
                <Input
                  id="s-address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Campus Residence Hall"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Course Enrollments</Label>
              <div className="grid gap-2 sm:grid-cols-2 max-h-40 overflow-y-auto rounded-lg border border-border p-3">
                {courses.map((course) => {
                  const checked = form.courseIds.includes(course.id);
                  return (
                    <label
                      key={course.id}
                      className="flex items-center gap-2 text-sm cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCourseSelection(course.id)}
                        className="h-4 w-4 rounded accent-primary"
                      />
                      <span className="font-medium">{course.code}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {course.title}
                      </span>
                    </label>
                  );
                })}
              </div>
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
                  : editingStudent
                    ? "Save Changes"
                    : "Create Student"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Student Academic Profile</DialogTitle>
            <DialogDescription>
              Detailed enrollment, attendance, and assessment overview
            </DialogDescription>
          </DialogHeader>

          {detailLoading || !selectedDetail ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Loading profile...
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-secondary/50 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
                    {getInitials(selectedDetail.user.name)}
                  </div>
                  <div>
                    <h4 className="font-semibold text-base">
                      {selectedDetail.user.name}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {selectedDetail.studentCode} • {selectedDetail.department} (Year{" "}
                      {selectedDetail.year})
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 text-sm">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    <span className="font-semibold">
                      GPA {selectedDetail.gpa.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CalendarCheck className="h-4 w-4 text-emerald-500" />
                    <span className="font-semibold">
                      {selectedDetail.attendanceRate}% Att.
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                <div className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  <span className="truncate">{selectedDetail.user.email}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  <span>{selectedDetail.phone || "No phone"}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  <span className="truncate">
                    {selectedDetail.address || "No address"}
                  </span>
                </div>
              </div>

              <div>
                <h5 className="text-sm font-semibold mb-2">
                  Enrolled Courses ({selectedDetail.enrollments.length})
                </h5>
                <div className="flex flex-wrap gap-2">
                  {selectedDetail.enrollments.map(({ course }) => (
                    <Badge key={course.id} variant="secondary">
                      {course.code} — {course.title}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <h5 className="text-sm font-semibold mb-2">
                  Recent Grades ({selectedDetail.academicRecords.length})
                </h5>
                {selectedDetail.academicRecords.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No grades recorded yet.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {selectedDetail.academicRecords.slice(0, 6).map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium">{rec.course.code}</span>{" "}
                          <span className="text-muted-foreground">
                            • {rec.assessment}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {rec.score}/{rec.maxScore}
                          </span>
                          <Badge variant={getGradeBadgeVariant(rec.grade)}>
                            {rec.grade}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h5 className="text-sm font-semibold mb-2">
                  Recent Attendance ({selectedDetail.attendances.length})
                </h5>
                <div className="flex flex-wrap gap-2">
                  {selectedDetail.attendances.slice(0, 8).map((att) => (
                    <Badge
                      key={att.id}
                      variant={
                        att.status === "PRESENT"
                          ? "success"
                          : att.status === "LATE"
                            ? "warning"
                            : att.status === "EXCUSED"
                              ? "info"
                              : "destructive"
                      }
                    >
                      {att.course.code} • {formatShortDate(att.date)} ({att.status})
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Student Profile</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget?.name}
              </span>{" "}
              ({deleteTarget?.studentCode})? This permanently removes their account,
              enrollments, attendance, and grades.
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
              {submitting ? "Deleting..." : "Delete Student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
