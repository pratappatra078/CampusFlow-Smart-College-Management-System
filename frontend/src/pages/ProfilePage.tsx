import React, { useEffect, useState } from "react";
import {
  Save,
  Lock,
  GraduationCap,
  CalendarCheck,
  BookOpen,
  ShieldCheck,
  Palette,
} from "lucide-react";
import { apiFetch, type AuthUser } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  AVATAR_COLOR_OPTIONS,
  AVATAR_GRADIENTS,
  type AvatarColor,
} from "@/lib/colors";
import { changePasswordSchema, updateProfileSchema } from "@/lib/validations";
import { formatShortDate, getInitials } from "@/lib/utils";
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
import { useToast } from "@/components/ui/toast";

interface ProfileResponse {
  profile: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "TEACHER" | "STUDENT";
    department: string;
    bio: string;
    phone: string;
    address: string;
    avatarColor: AvatarColor;
    createdAt: string;
    studentStats: {
      id: string;
      studentCode: string;
      year: number;
      semester: string;
      status: string;
      gpa: number;
      attendanceRate: number;
      enrolledCourses: Array<{
        id: string;
        code: string;
        title: string;
        credits: number;
      }>;
    } | null;
    taughtCourses: Array<{
      id: string;
      code: string;
      title: string;
      department: string;
      credits: number;
      semester: string;
    }>;
  };
}

export function ProfilePage() {
  const { updateUser } = useAuth();
  const { toast } = useToast();

  const [profile, setProfile] = useState<ProfileResponse["profile"] | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: "",
    department: "",
    bio: "",
    phone: "",
    address: "",
    avatarColor: "indigo" as AvatarColor,
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      void apiFetch<ProfileResponse>("/api/profile")
        .then((res) => {
          setProfile(res.profile);
          setForm({
            name: res.profile.name,
            department: res.profile.department || "",
            bio: res.profile.bio || "",
            phone: res.profile.phone || "",
            address: res.profile.address || "",
            avatarColor: res.profile.avatarColor || "indigo",
          });
        })
        .finally(() => setLoading(false));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = updateProfileSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0] ?? "form")] = issue.message;
      }
      setProfileErrors(errs);
      return;
    }

    setProfileErrors({});
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: AuthUser; token?: string }>(
        "/api/profile",
        {
          method: "PATCH",
          body: JSON.stringify(parsed.data),
        }
      );
      if (res.token) {
        localStorage.setItem("campusflow_token", res.token);
      }
      updateUser(res.user);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              name: parsed.data.name,
              department: parsed.data.department ?? "",
              bio: parsed.data.bio ?? "",
              phone: parsed.data.phone ?? "",
              address: parsed.data.address ?? "",
              avatarColor: parsed.data.avatarColor,
            }
          : null
      );
      toast({
        type: "success",
        title: "Profile updated",
        description: "Your profile changes have been saved.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not save profile",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse(pwForm);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0] ?? "form")] = issue.message;
      }
      setPwErrors(errs);
      return;
    }

    setPwErrors({});
    setSavingPw(true);
    try {
      await apiFetch("/api/profile/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword: parsed.data.currentPassword,
          newPassword: parsed.data.newPassword,
        }),
      });
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast({
        type: "success",
        title: "Password updated",
        description: "Your account password has been changed.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Password update failed",
        description: err instanceof Error ? err.message : "Failed to change password",
      });
    } finally {
      setSavingPw(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-secondary" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-80 rounded-xl bg-secondary" />
          <div className="h-80 rounded-xl bg-secondary" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Profile Hero Cover */}
      <Card className="overflow-hidden border-0 shadow-lg">
        <div className="h-28 bg-gradient-to-r from-indigo-600 via-violet-600 to-pink-500" />
        <CardContent className="relative px-6 pb-6 pt-0">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between -mt-10">
            <div className="flex items-end gap-4">
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-card text-2xl font-bold shadow-md ${
                  AVATAR_GRADIENTS[form.avatarColor]
                }`}
              >
                {getInitials(form.name || profile.name)}
              </div>
              <div className="pt-10 sm:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold tracking-tight">
                    {profile.name}
                  </h2>
                  <Badge variant="default">{profile.role}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {profile.email} • Joined {formatShortDate(profile.createdAt)}
                </p>
              </div>
            </div>

            {profile.studentStats ? (
              <div className="flex flex-wrap gap-3">
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-4 py-2 text-center">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    GPA
                  </p>
                  <p className="text-lg font-bold text-amber-600 dark:text-amber-400">
                    {profile.studentStats.gpa.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 text-center">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Attendance
                  </p>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {profile.studentStats.attendanceRate}%
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Edit Profile */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Personal & Academic Details</CardTitle>
            <CardDescription>
              Customize your profile, bio, contact details, and avatar badge theme.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-name">Full Name</Label>
                  <Input
                    id="p-name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  {profileErrors.name ? (
                    <p className="text-xs text-red-500">{profileErrors.name}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="p-dept">Department</Label>
                  <Input
                    id="p-dept"
                    value={form.department}
                    onChange={(e) =>
                      setForm({ ...form, department: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="p-phone">Phone Number</Label>
                  <Input
                    id="p-phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+1 (555) 234-8910"
                  />
                </div>

                {profile.role === "STUDENT" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="p-addr">Campus Address</Label>
                    <Input
                      id="p-addr"
                      value={form.address}
                      onChange={(e) =>
                        setForm({ ...form, address: e.target.value })
                      }
                    />
                  </div>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-bio">Bio & Interests</Label>
                <textarea
                  id="p-bio"
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Share your academic focus, research topics, or clubs..."
                  className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Palette className="h-4 w-4 text-primary" />
                  Avatar Theme Color
                </Label>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, avatarColor: opt.value })
                      }
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                        form.avatarColor === opt.value
                          ? "border-primary bg-primary/10 text-foreground ring-2 ring-primary/30"
                          : "border-border bg-card text-muted-foreground hover:bg-secondary"
                      }`}
                    >
                      <span
                        className={`h-3.5 w-3.5 rounded-full ${
                          AVATAR_GRADIENTS[opt.value]
                        }`}
                      />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={savingProfile}>
                  <Save className="h-4 w-4" />
                  {savingProfile ? "Saving..." : "Save Profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right: Password + Role Academic Summary */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-indigo-500" />
                Account Security
              </CardTitle>
              <CardDescription>Update your login password</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pw-curr">Current Password</Label>
                  <Input
                    id="pw-curr"
                    type="password"
                    value={pwForm.currentPassword}
                    onChange={(e) =>
                      setPwForm({ ...pwForm, currentPassword: e.target.value })
                    }
                  />
                  {pwErrors.currentPassword ? (
                    <p className="text-xs text-red-500">
                      {pwErrors.currentPassword}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pw-new">New Password</Label>
                  <Input
                    id="pw-new"
                    type="password"
                    value={pwForm.newPassword}
                    onChange={(e) =>
                      setPwForm({ ...pwForm, newPassword: e.target.value })
                    }
                  />
                  {pwErrors.newPassword ? (
                    <p className="text-xs text-red-500">{pwErrors.newPassword}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pw-conf">Confirm Password</Label>
                  <Input
                    id="pw-conf"
                    type="password"
                    value={pwForm.confirmPassword}
                    onChange={(e) =>
                      setPwForm({ ...pwForm, confirmPassword: e.target.value })
                    }
                  />
                  {pwErrors.confirmPassword ? (
                    <p className="text-xs text-red-500">
                      {pwErrors.confirmPassword}
                    </p>
                  ) : null}
                </div>
                <Button
                  type="submit"
                  variant="outline"
                  className="w-full"
                  disabled={savingPw}
                >
                  {savingPw ? "Updating..." : "Change Password"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                {profile.role === "STUDENT" ? (
                  <>
                    <GraduationCap className="h-4 w-4 text-emerald-500" />
                    Academic Standing
                  </>
                ) : profile.role === "TEACHER" ? (
                  <>
                    <BookOpen className="h-4 w-4 text-sky-500" />
                    Teaching Load
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4 text-violet-500" />
                    Administrator Access
                  </>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {profile.studentStats ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Student ID</span>
                    <span className="font-mono font-medium">
                      {profile.studentStats.studentCode}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Year / Term</span>
                    <span>
                      Year {profile.studentStats.year} •{" "}
                      {profile.studentStats.semester}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-border">
                    <p className="text-xs font-semibold text-muted-foreground mb-2">
                      Enrolled Courses ({profile.studentStats.enrolledCourses.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.studentStats.enrolledCourses.map((c) => (
                        <Badge key={c.id} variant="secondary">
                          {c.code}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </>
              ) : profile.role === "TEACHER" ? (
                <div className="space-y-2">
                  {profile.taughtCourses.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No courses assigned yet.
                    </p>
                  ) : (
                    profile.taughtCourses.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-border p-2.5"
                      >
                        <div className="font-semibold text-xs">{c.code}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.title}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
                  <CalendarCheck className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    Full institutional control over students, courses, enrollments,
                    attendance, grades, timetable, forum moderation, and notices.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
