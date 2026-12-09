import React, { useCallback, useEffect, useState } from "react";
import { Megaphone, Plus, Trash2, Calendar, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { createAnnouncementSchema } from "@/lib/validations";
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
import { useToast } from "@/components/ui/toast";

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: "HIGH" | "NORMAL" | "EVENT";
  audience: "ALL" | "STUDENTS" | "TEACHERS";
  eventDate: string | null;
  createdAt: string;
  author: { id: string; name: string; role: string };
}

const EMPTY_NOTICE = {
  title: "",
  body: "",
  priority: "NORMAL" as "HIGH" | "NORMAL" | "EVENT",
  audience: "ALL" as "ALL" | "STUDENTS" | "TEACHERS",
  eventDate: "",
};

const PRIORITY_STYLE: Record<
  AnnouncementItem["priority"],
  { border: string; badge: "destructive" | "default" | "info" }
> = {
  HIGH: {
    border: "border-l-4 border-l-rose-500 bg-rose-500/[0.03]",
    badge: "destructive",
  },
  EVENT: {
    border: "border-l-4 border-l-violet-500 bg-violet-500/[0.03]",
    badge: "default",
  },
  NORMAL: {
    border: "border-l-4 border-l-sky-500 bg-sky-500/[0.03]",
    badge: "info",
  },
};

export function AnnouncementsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canPublish = user?.role === "ADMIN" || user?.role === "TEACHER";

  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_NOTICE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadNotices = useCallback(async () => {
    try {
      const res = await apiFetch<{ announcements: AnnouncementItem[] }>(
        "/api/announcements"
      );
      setItems(res.announcements ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadNotices();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadNotices]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createAnnouncementSchema.safeParse(form);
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
      await apiFetch("/api/announcements", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      toast({
        type: "success",
        title: "Announcement published",
        description: form.title,
      });
      setForm(EMPTY_NOTICE);
      setOpen(false);
      await loadNotices();
    } catch (err) {
      toast({
        type: "error",
        title: "Publish failed",
        description: err instanceof Error ? err.message : "Could not publish",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/announcements/${id}`, { method: "DELETE" });
      toast({ type: "success", title: "Announcement removed" });
      setItems((prev) => prev.filter((a) => a.id !== id));
    } catch {
      toast({ type: "error", title: "Delete failed" });
    }
  };

  const filtered =
    priorityFilter === "ALL"
      ? items
      : items.filter((item) => item.priority === priorityFilter);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 p-6 text-white shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              Official Notice Board
            </div>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight">
              Campus Announcements & Events
            </h2>
            <p className="mt-1 text-sm text-white/90">
              Stay up to date with exam schedules, workshops, and faculty circulars.
            </p>
          </div>
          {canPublish ? (
            <Button
              onClick={() => setOpen(true)}
              className="bg-white text-teal-700 hover:bg-white/90 shadow-md"
            >
              <Plus className="h-4 w-4" />
              New Announcement
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["ALL", "HIGH", "EVENT", "NORMAL"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPriorityFilter(p)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              priorityFilter === p
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:bg-secondary"
            }`}
          >
            {p === "ALL" ? "All Notices" : p}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl bg-secondary animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <Megaphone className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
            No announcements found.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const style = PRIORITY_STYLE[item.priority];
            const canDelete =
              user?.role === "ADMIN" || item.author.id === user?.userId;
            return (
              <Card key={item.id} className={style.border}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={style.badge}>{item.priority}</Badge>
                      <Badge variant="outline">Audience: {item.audience}</Badge>
                    </div>
                    {canDelete ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(item.id)}
                        className="text-muted-foreground hover:text-destructive -mt-1 -mr-2"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                  <CardTitle className="pt-2 text-base">{item.title}</CardTitle>
                  <CardDescription>
                    Posted by {item.author.name} • {formatShortDate(item.createdAt)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {item.body}
                  </p>
                  {item.eventDate ? (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">
                      <Calendar className="h-3.5 w-3.5 text-primary" />
                      Event Date: {formatShortDate(item.eventDate)}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Publish Campus Announcement</DialogTitle>
            <DialogDescription>
              Broadcast an important notice or upcoming event.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePublish} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="n-title">Title</Label>
              <Input
                id="n-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Midterm Exam Timetable Released"
              />
              {fieldErrors.title ? (
                <p className="text-xs text-red-500">{fieldErrors.title}</p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select
                  value={form.priority}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      priority: val as "HIGH" | "NORMAL" | "EVENT",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NORMAL">Normal</SelectItem>
                    <SelectItem value="HIGH">Urgent / High</SelectItem>
                    <SelectItem value="EVENT">Campus Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Audience</Label>
                <Select
                  value={form.audience}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      audience: val as "ALL" | "STUDENTS" | "TEACHERS",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Everyone</SelectItem>
                    <SelectItem value="STUDENTS">Students Only</SelectItem>
                    <SelectItem value="TEACHERS">Teachers Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="n-date">Event Date</Label>
                <Input
                  id="n-date"
                  type="date"
                  value={form.eventDate}
                  onChange={(e) =>
                    setForm({ ...form, eventDate: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="n-body">Message</Label>
              <textarea
                id="n-body"
                rows={4}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder="Provide details, locations, or deadlines..."
                className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {fieldErrors.body ? (
                <p className="text-xs text-red-500">{fieldErrors.body}</p>
              ) : null}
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
                {submitting ? "Publishing..." : "Publish Notice"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
