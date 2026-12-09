import React, { useCallback, useEffect, useState } from "react";
import { CalendarDays, Clock, MapPin, Plus, Trash2, User } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { createTimetableSlotSchema } from "@/lib/validations";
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
import { useToast } from "@/components/ui/toast";

type DayKey = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY";

interface TimetableSlotItem {
  id: string;
  day: DayKey;
  startTime: string;
  endTime: string;
  room: string;
  type: "LECTURE" | "LAB" | "SEMINAR";
  course: {
    id: string;
    code: string;
    title: string;
    department: string;
    teacherName: string;
  };
}

interface CourseOption {
  id: string;
  code: string;
  title: string;
}

const DAYS: Array<{ key: DayKey; label: string; headerGradient: string }> = [
  { key: "MONDAY", label: "Monday", headerGradient: "from-indigo-500 to-blue-600" },
  { key: "TUESDAY", label: "Tuesday", headerGradient: "from-violet-500 to-purple-600" },
  { key: "WEDNESDAY", label: "Wednesday", headerGradient: "from-emerald-500 to-teal-600" },
  { key: "THURSDAY", label: "Thursday", headerGradient: "from-amber-500 to-orange-600" },
  { key: "FRIDAY", label: "Friday", headerGradient: "from-pink-500 to-rose-600" },
];

const TYPE_BADGE: Record<TimetableSlotItem["type"], "default" | "success" | "warning"> = {
  LECTURE: "default",
  LAB: "success",
  SEMINAR: "warning",
};

export function TimetablePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = user?.role === "ADMIN" || user?.role === "TEACHER";

  const [slots, setSlots] = useState<TimetableSlotItem[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [onlyMine, setOnlyMine] = useState(user?.role !== "ADMIN");
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    courseId: "",
    day: "MONDAY" as DayKey,
    startTime: "10:00",
    endTime: "11:30",
    room: "ENG-304",
    type: "LECTURE" as "LECTURE" | "LAB" | "SEMINAR",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const courseUrl =
        user?.role === "TEACHER" ? "/api/courses?mine=true" : "/api/courses";
      const [slotRes, courseRes] = await Promise.all([
        apiFetch<{ slots: TimetableSlotItem[] }>(
          `/api/timetable${onlyMine ? "?mine=true" : ""}`
        ),
        apiFetch<{ courses: CourseOption[] }>(courseUrl),
      ]);
      setSlots(slotRes.slots ?? []);
      const loadedCourses = courseRes.courses ?? [];
      setCourses(loadedCourses);
      setForm((prev) => ({
        ...prev,
        courseId: prev.courseId || loadedCourses[0]?.id || "",
      }));
    } finally {
      setLoading(false);
    }
  }, [onlyMine, user?.role]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createTimetableSlotSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0] ?? "form")] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await apiFetch("/api/timetable", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      toast({ type: "success", title: "Class slot scheduled" });
      setOpen(false);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Scheduling failed",
        description: err instanceof Error ? err.message : "Could not add slot",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    try {
      await apiFetch(`/api/timetable/${slotId}`, { method: "DELETE" });
      toast({ type: "success", title: "Slot removed" });
      setSlots((prev) => prev.filter((s) => s.id !== slotId));
    } catch {
      toast({ type: "error", title: "Unable to delete slot" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 p-6 text-white shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <CalendarDays className="h-3.5 w-3.5" />
              Weekly Academic Schedule
            </div>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight">
              Class Timetable
            </h2>
            <p className="mt-1 text-sm text-white/90">
              Color-coded weekly lectures, labs, and seminar sessions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {user?.role !== "ADMIN" ? (
              <Button
                variant="secondary"
                onClick={() => setOnlyMine((prev) => !prev)}
                className="bg-white/15 text-white hover:bg-white/25 border-0"
              >
                {onlyMine ? "Showing My Schedule" : "Showing All Courses"}
              </Button>
            ) : null}
            {canEdit ? (
              <Button
                onClick={() => setOpen(true)}
                className="bg-white text-blue-700 hover:bg-white/90 shadow-md"
              >
                <Plus className="h-4 w-4" />
                Add Class Slot
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-64 rounded-xl bg-secondary animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {DAYS.map((day) => {
            const daySlots = slots.filter((s) => s.day === day.key);
            return (
              <Card key={day.key} className="overflow-hidden">
                <CardHeader
                  className={`bg-gradient-to-r ${day.headerGradient} text-white py-3.5`}
                >
                  <CardTitle className="text-sm font-bold flex items-center justify-between">
                    <span>{day.label}</span>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">
                      {daySlots.length}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3 space-y-3">
                  {daySlots.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      No classes scheduled
                    </p>
                  ) : (
                    daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="rounded-xl border border-border bg-secondary/40 p-3 space-y-2 transition-colors hover:bg-secondary/70"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <Badge variant={TYPE_BADGE[slot.type]}>
                            {slot.type}
                          </Badge>
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slot.id)}
                              className="text-muted-foreground hover:text-destructive cursor-pointer"
                              title="Remove slot"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-primary">
                            {slot.course.code}
                          </p>
                          <p className="text-xs font-medium text-foreground line-clamp-2">
                            {slot.course.title}
                          </p>
                        </div>
                        <div className="space-y-1 text-[11px] text-muted-foreground pt-1 border-t border-border">
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3" />
                            <span>
                              {slot.startTime} – {slot.endTime}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MapPin className="h-3 w-3" />
                            <span>{slot.room}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <User className="h-3 w-3" />
                            <span className="truncate">
                              {slot.course.teacherName}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Timetable Slot</DialogTitle>
            <DialogDescription>
              Assign a recurring weekly session to a course.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddSlot} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Course</Label>
              <Select
                value={form.courseId}
                onValueChange={(val) => setForm({ ...form, courseId: val })}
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

            <div className="grid gap-3 grid-cols-2">
              <div className="space-y-1.5">
                <Label>Day</Label>
                <Select
                  value={form.day}
                  onValueChange={(val) => setForm({ ...form, day: val as DayKey })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DAYS.map((d) => (
                      <SelectItem key={d.key} value={d.key}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Session Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      type: val as "LECTURE" | "LAB" | "SEMINAR",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LECTURE">Lecture</SelectItem>
                    <SelectItem value="LAB">Lab</SelectItem>
                    <SelectItem value="SEMINAR">Seminar</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="t-start">Start Time</Label>
                <Input
                  id="t-start"
                  value={form.startTime}
                  onChange={(e) =>
                    setForm({ ...form, startTime: e.target.value })
                  }
                  placeholder="10:00"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="t-end">End Time</Label>
                <Input
                  id="t-end"
                  value={form.endTime}
                  onChange={(e) =>
                    setForm({ ...form, endTime: e.target.value })
                  }
                  placeholder="11:30"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-room">Room / Lab</Label>
              <Input
                id="t-room"
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                placeholder="ENG-304"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Adding..." : "Save Slot"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
