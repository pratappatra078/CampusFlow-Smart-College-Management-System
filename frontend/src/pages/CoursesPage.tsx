import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  Clock,
  MapPin,
  UserPlus,
  UserMinus,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { createCourseSchema, updateCourseSchema } from "@/lib/validations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { useToast } from "@/components/ui/toast";

interface TeacherOption {
  id: string;
  name: string;
  email: string;
  department: string | null;
}

interface EnrolledStudentSummary {
  id: string;
  studentCode: string;
  name: string;
  email: string;
}

interface CourseItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  department: string;
  credits: number;
  semester: string;
  schedule: string | null;
  room: string | null;
  maxCapacity: number;
  teacherId: string | null;
  teacher: { id: string; name: string; email: string } | null;
  enrolledCount: number;
  isEnrolled: boolean;
  avgPercentage: number;
  enrolledStudents: EnrolledStudentSummary[];
}

interface StudentOption {
  id: string;
  name: string;
  studentCode: string;
  department: string;
}

const DEPARTMENTS = [
  "Computer Science",
  "Data Science",
  "Electrical Engineering",
  "Business Analytics",
  "Mathematics",
];

const EMPTY_COURSE_FORM = {
  code: "",
  title: "",
  description: "",
  department: "Computer Science",
  credits: "3",
  semester: "Fall 2026",
  schedule: "",
  room: "",
  maxCapacity: "45",
  teacherId: "",
};

export function CoursesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "ADMIN";
  const isStaff = user?.role === "ADMIN" || user?.role === "TEACHER";

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [allStudents, setAllStudents] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [onlyMine, setOnlyMine] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [form, setForm] = useState(EMPTY_COURSE_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [rosterCourse, setRosterCourse] = useState<CourseItem | null>(null);
  const [selectedStudentToAdd, setSelectedStudentToAdd] = useState("");
  const [rosterSubmitting, setRosterSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CourseItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (departmentFilter !== "ALL") params.set("department", departmentFilter);
      if (onlyMine) params.set("mine", "true");

      const coursesRes = await apiFetch<{ courses: CourseItem[] }>(
        `/api/courses?${params.toString()}`
      );
      const loaded = coursesRes.courses ?? [];
      setCourses(loaded);
      setRosterCourse((prev) =>
        prev ? loaded.find((c) => c.id === prev.id) ?? null : null
      );

      if (isStaff) {
        const [tRes, sRes] = await Promise.all([
          apiFetch<{ teachers: TeacherOption[] }>("/api/teachers"),
          apiFetch<{ students: StudentOption[] }>("/api/students"),
        ]);
        setTeachers(tRes.teachers ?? []);
        setAllStudents(sRes.students ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, onlyMine, isStaff]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = () => {
    setEditingCourse(null);
    setForm(EMPTY_COURSE_FORM);
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEditModal = (course: CourseItem) => {
    setEditingCourse(course);
    setForm({
      code: course.code,
      title: course.title,
      description: course.description ?? "",
      department: course.department,
      credits: String(course.credits),
      semester: course.semester,
      schedule: course.schedule ?? "",
      room: course.room ?? "",
      maxCapacity: String(course.maxCapacity),
      teacherId: course.teacherId ?? "",
    });
    setFieldErrors({});
    setFormOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      code: form.code,
      title: form.title,
      description: form.description,
      department: form.department,
      credits: Number(form.credits),
      semester: form.semester,
      schedule: form.schedule,
      room: form.room,
      maxCapacity: Number(form.maxCapacity),
      teacherId: form.teacherId || null,
    };

    const schema = editingCourse ? updateCourseSchema : createCourseSchema;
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
      const url = editingCourse
        ? `/api/courses/${editingCourse.id}`
        : "/api/courses";
      const method = editingCourse ? "PATCH" : "POST";

      await apiFetch(url, {
        method,
        body: JSON.stringify(parsed.data),
      });

      toast({
        type: "success",
        title: editingCourse ? "Course updated" : "Course created",
        description: `${form.code.toUpperCase()} — ${form.title}`,
      });
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not save course",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/courses/${deleteTarget.id}`, { method: "DELETE" });
      toast({
        type: "success",
        title: "Course deleted",
        description: `${deleteTarget.code} has been removed.`,
      });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Unable to delete course",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnrollStudent = async () => {
    if (!rosterCourse || !selectedStudentToAdd) return;
    setRosterSubmitting(true);
    try {
      await apiFetch("/api/enrollments", {
        method: "POST",
        body: JSON.stringify({
          courseId: rosterCourse.id,
          studentId: selectedStudentToAdd,
        }),
      });
      toast({
        type: "success",
        title: "Student enrolled",
        description: `Added student to ${rosterCourse.code}.`,
      });
      setSelectedStudentToAdd("");
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Enrollment failed",
        description: err instanceof Error ? err.message : "Unable to enroll student",
      });
    } finally {
      setRosterSubmitting(false);
    }
  };

  const handleUnenrollStudent = async (studentId: string) => {
    if (!rosterCourse) return;
    setRosterSubmitting(true);
    try {
      await apiFetch(
        `/api/enrollments?studentId=${studentId}&courseId=${rosterCourse.id}`,
        { method: "DELETE" }
      );
      toast({
        type: "success",
        title: "Student removed",
        description: `Unenrolled student from ${rosterCourse.code}.`,
      });
      await loadData();
    } catch {
      toast({
        type: "error",
        title: "Action failed",
        description: "Unable to unenroll student",
      });
    } finally {
      setRosterSubmitting(false);
    }
  };

  const availableStudentsForRoster = rosterCourse
    ? allStudents.filter(
        (s) => !rosterCourse.enrolledStudents.some((e) => e.id === s.id)
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Course Catalog</h2>
          <p className="text-sm text-muted-foreground">
            Browse academic courses, faculty assignments, schedules, and student rosters.
          </p>
        </div>
        {isAdmin ? (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Course
          </Button>
        ) : null}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by course code, title, or department..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="w-full md:w-56">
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
            </div>

            {user?.role !== "ADMIN" ? (
              <Button
                variant={onlyMine ? "default" : "outline"}
                onClick={() => setOnlyMine((prev) => !prev)}
              >
                {user?.role === "TEACHER"
                  ? "My Assigned Courses"
                  : "My Enrolled Courses"}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-56 rounded-xl bg-secondary animate-pulse" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No courses found matching your filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const canEditThisCourse =
              isAdmin ||
              (user?.role === "TEACHER" && course.teacherId === user.userId);

            return (
              <Card key={course.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="default">{course.code}</Badge>
                      <Badge variant="secondary">{course.credits} Credits</Badge>
                      {course.isEnrolled ? (
                        <Badge variant="success">Enrolled</Badge>
                      ) : null}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {course.semester}
                    </span>
                  </div>
                  <CardTitle className="pt-2 text-base">{course.title}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {course.description || `${course.department} department course`}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-center justify-between">
                    <span>Department</span>
                    <span className="font-medium text-foreground">
                      {course.department}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Instructor</span>
                    <span className="font-medium text-foreground">
                      {course.teacher?.name ?? "Unassigned"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Schedule
                    </span>
                    <span>{course.schedule || "TBA"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      Room
                    </span>
                    <span>{course.room || "TBA"}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-border">
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      Enrollment
                    </span>
                    <span className="font-semibold text-foreground">
                      {course.enrolledCount} / {course.maxCapacity}
                    </span>
                  </div>
                </CardContent>

                {canEditThisCourse ? (
                  <CardFooter className="justify-between gap-2 border-t border-border pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedStudentToAdd("");
                        setRosterCourse(course);
                      }}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Roster ({course.enrolledCount})
                    </Button>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditModal(course)}
                        title="Edit course"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {isAdmin ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(course)}
                          title="Delete course"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </CardFooter>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingCourse ? "Edit Course" : "Create New Course"}
            </DialogTitle>
            <DialogDescription>
              Configure course metadata, instructor assignment, and class capacity.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCourse} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="c-code">Course Code</Label>
                <Input
                  id="c-code"
                  value={form.code}
                  disabled={Boolean(editingCourse && !isAdmin)}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="CS-401"
                />
                {fieldErrors.code ? (
                  <p className="text-xs text-red-500">{fieldErrors.code}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="c-title">Course Title</Label>
                <Input
                  id="c-title"
                  value={form.title}
                  disabled={Boolean(editingCourse && !isAdmin)}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Operating Systems"
                />
                {fieldErrors.title ? (
                  <p className="text-xs text-red-500">{fieldErrors.title}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label>Department</Label>
                <Select
                  value={form.department}
                  disabled={Boolean(editingCourse && !isAdmin)}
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

              <div className="space-y-1.5">
                <Label>Assigned Teacher</Label>
                <Select
                  value={form.teacherId || "UNASSIGNED"}
                  disabled={!isAdmin}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      teacherId: val === "UNASSIGNED" ? "" : val,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select instructor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                    {teachers.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="c-credits">Credits</Label>
                  <Input
                    id="c-credits"
                    type="number"
                    min={1}
                    max={10}
                    disabled={Boolean(editingCourse && !isAdmin)}
                    value={form.credits}
                    onChange={(e) =>
                      setForm({ ...form, credits: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="c-cap">Max Capacity</Label>
                  <Input
                    id="c-cap"
                    type="number"
                    min={1}
                    max={500}
                    disabled={Boolean(editingCourse && !isAdmin)}
                    value={form.maxCapacity}
                    onChange={(e) =>
                      setForm({ ...form, maxCapacity: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="c-sem">Semester</Label>
                <Input
                  id="c-sem"
                  disabled={Boolean(editingCourse && !isAdmin)}
                  value={form.semester}
                  onChange={(e) =>
                    setForm({ ...form, semester: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="c-sched">Schedule</Label>
                <Input
                  id="c-sched"
                  value={form.schedule}
                  onChange={(e) =>
                    setForm({ ...form, schedule: e.target.value })
                  }
                  placeholder="Mon / Wed 10:00 AM"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="c-room">Room</Label>
                <Input
                  id="c-room"
                  value={form.room}
                  onChange={(e) => setForm({ ...form, room: e.target.value })}
                  placeholder="ENG-304"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="c-desc">Description</Label>
              <Input
                id="c-desc"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Brief syllabus overview..."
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
                  : editingCourse
                    ? "Save Course"
                    : "Create Course"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rosterCourse)}
        onOpenChange={(open) => !open && setRosterCourse(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{rosterCourse?.code} — Enrolled Roster</DialogTitle>
            <DialogDescription>
              Manage enrolled students ({rosterCourse?.enrolledCount ?? 0} /{" "}
              {rosterCourse?.maxCapacity ?? 0} seats)
            </DialogDescription>
          </DialogHeader>

          {rosterCourse ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <div className="flex-1">
                  <Select
                    value={selectedStudentToAdd}
                    onValueChange={setSelectedStudentToAdd}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select student to enroll..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableStudentsForRoster.length === 0 ? (
                        <SelectItem value="NONE" disabled>
                          All students already enrolled
                        </SelectItem>
                      ) : (
                        availableStudentsForRoster.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} ({s.studentCode})
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={handleEnrollStudent}
                  disabled={
                    !selectedStudentToAdd ||
                    selectedStudentToAdd === "NONE" ||
                    rosterSubmitting
                  }
                >
                  <UserPlus className="h-4 w-4" />
                  Enroll
                </Button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {rosterCourse.enrolledStudents.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No students enrolled in this course yet.
                  </p>
                ) : (
                  rosterCourse.enrolledStudents.map((student) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-medium">{student.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {student.studentCode} • {student.email}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleUnenrollStudent(student.id)}
                        disabled={rosterSubmitting}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <UserMinus className="h-4 w-4" />
                        Remove
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Course</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget?.code} — {deleteTarget?.title}
              </span>
              ? Associated enrollments, attendance logs, and grades for this course will also be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteCourse}
              disabled={submitting}
            >
              {submitting ? "Deleting..." : "Delete Course"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
