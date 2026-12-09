import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  GraduationCap,
  ShieldCheck,
  BookOpen,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Loader2,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { loginSchema } from "@/lib/validations";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

type PortalTab = "STUDENT" | "TEACHER" | "ADMIN";

const PORTAL_TABS: Array<{
  role: PortalTab;
  label: string;
  email: string;
  password: string;
  icon: React.ComponentType<{ className?: string }>;
  pillActive: string;
  demoChip: string;
}> = [
  {
    role: "STUDENT",
    label: "Student",
    email: "alex.rivera@campusflow.edu",
    password: "Student@123",
    icon: GraduationCap,
    pillActive: "bg-[#1d63ed] text-white shadow-xs",
    demoChip:
      "border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100/80 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  {
    role: "TEACHER",
    label: "Teacher",
    email: "sarah.chen@campusflow.edu",
    password: "Teacher@123",
    icon: BookOpen,
    pillActive: "bg-[#1d63ed] text-white shadow-xs",
    demoChip:
      "border-blue-200 bg-blue-50/80 text-blue-700 hover:bg-blue-100/80 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300",
  },
  {
    role: "ADMIN",
    label: "Admin",
    email: "admin@campusflow.edu",
    password: "Admin@123",
    icon: ShieldCheck,
    pillActive: "bg-[#1d63ed] text-white shadow-xs",
    demoChip:
      "border-violet-200 bg-violet-50/80 text-violet-700 hover:bg-violet-100/80 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300",
  },
];

const HIGHLIGHTS = [
  "Real-time GPA, attendance & academic performance charts",
  "Weekly class timetable, notice board & campus Q&A forum",
  "Dedicated portals for Students, Teachers, and Administrators",
];

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { toast } = useToast();

  const [selectedTab, setSelectedTab] = useState<PortalTab>("STUDENT");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  const submitLogin = async (loginEmail: string, loginPassword: string) => {
    setServerError("");
    const parsed = loginSchema.safeParse({
      email: loginEmail,
      password: loginPassword,
    });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") nextErrors.email = issue.message;
        if (issue.path[0] === "password") nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const user = await login(parsed.data.email, parsed.data.password);
      toast({
        type: "success",
        title: `Welcome back, ${user.name}`,
        description: `Signed in to ${user.role.toLowerCase()} portal`,
      });
      navigate("/dashboard");
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Invalid email or password"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitLogin(email, password);
  };

  const activePortal =
    PORTAL_TABS.find((t) => t.role === selectedTab) ?? PORTAL_TABS[0];

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#edf4ff] via-[#f6f9ff] to-[#e1edff] dark:from-slate-950 dark:via-slate-900 dark:to-blue-950/30 p-4 sm:p-6">
      {/* Subtle decorative orbs */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-blue-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />

      <div className="relative z-10 w-full max-w-5xl overflow-hidden rounded-3xl border border-blue-100/80 dark:border-slate-800 bg-card shadow-2xl shadow-blue-900/10 grid lg:grid-cols-12">
        {/* Left Showcase Panel */}
        <div className="lg:col-span-5 flex flex-col justify-between bg-gradient-to-br from-[#1d63ed] via-[#1a55d3] to-[#113da8] p-8 text-white">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs shadow-sm">
                  <GraduationCap className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold tracking-tight">CampusFlow</h1>
                  <p className="text-xs text-blue-100">
                    Student Management System
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-blue-50">
                <Sparkles className="h-3 w-3" />
                Fall 2026
              </span>
            </div>

            <div className="mt-10 space-y-3">
              <h2 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
                Your Smart Academic Hub.
              </h2>
              <p className="text-sm text-blue-100/90 leading-relaxed">
                Manage courses, attendance, results, schedules, and campus
                discussions from one unified portal.
              </p>
            </div>

            <ul className="mt-7 space-y-3">
              {HIGHLIGHTS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-blue-50/95"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Bottom Clean Academic Stats Strip */}
          <div className="mt-10 grid grid-cols-3 gap-2.5 rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs border border-white/10">
            <div className="text-center">
              <p className="text-base font-bold">3 Roles</p>
              <p className="text-[11px] text-blue-100/80">RBAC Security</p>
            </div>
            <div className="text-center border-x border-white/15">
              <p className="text-base font-bold">Live</p>
              <p className="text-[11px] text-blue-100/80">GPA & Charts</p>
            </div>
            <div className="text-center">
              <p className="text-base font-bold">MERN</p>
              <p className="text-[11px] text-blue-100/80">Full Stack</p>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form Panel */}
        <div className="lg:col-span-7 flex flex-col justify-center p-6 sm:p-10">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Sign in to CampusFlow
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Select your portal or enter your institutional credentials.
              </p>
            </div>

            {/* Role Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted/80 p-1">
              {PORTAL_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = selectedTab === tab.role;
                return (
                  <button
                    key={tab.role}
                    type="button"
                    onClick={() => setSelectedTab(tab.role)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? tab.pillActive
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {serverError ? (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-400">
                  {serverError}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder={activePortal.email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className="h-10 pl-9"
                  />
                </div>
                {fieldErrors.email ? (
                  <p className="text-xs text-rose-500">{fieldErrors.email}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(activePortal.email);
                      setPassword(activePortal.password);
                    }}
                    className="text-xs font-medium text-[#1d63ed] hover:underline cursor-pointer"
                  >
                    Fill {activePortal.label} demo
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="h-10 pl-9 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p className="text-xs text-rose-500">{fieldErrors.password}</p>
                ) : null}
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#1d63ed]"
                  />
                  Keep me signed in
                </label>
                <span className="text-muted-foreground">
                  Secured with JWT
                </span>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full h-11 bg-[#1d63ed] hover:bg-[#1854cc] text-white font-semibold shadow-sm shadow-blue-500/25"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In to {activePortal.label} Portal
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            {/* Instant 1-Click Demo Access */}
            <div className="space-y-2.5 pt-1">
              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-border" />
                <span className="bg-card px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                  Instant Demo Access
                </span>
                <div className="w-full border-t border-border" />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {PORTAL_TABS.map((demo) => {
                  const Icon = demo.icon;
                  return (
                    <button
                      key={demo.role}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setSelectedTab(demo.role);
                        setEmail(demo.email);
                        setPassword(demo.password);
                        void submitLogin(demo.email, demo.password);
                      }}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 ${demo.demoChip}`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{demo.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-center text-sm text-muted-foreground">
              New to CampusFlow?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#1d63ed] hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
