import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  User,
  Users,
  BookOpen,
  BarChart3,
  CalendarCheck,
  CalendarDays,
  Megaphone,
  MessageSquareText,
  GraduationCap,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  Bell,
  Search,
  ChevronDown,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
  {
    label: "Profile",
    href: "/profile",
    icon: User,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
  {
    label: "Students",
    href: "/students",
    icon: Users,
    roles: ["ADMIN", "TEACHER"],
  },
  {
    label: "Courses",
    href: "/courses",
    icon: BookOpen,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
  {
    label: "Results",
    href: "/records",
    icon: BarChart3,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
  {
    label: "Attendance",
    href: "/attendance",
    icon: CalendarCheck,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
  {
    label: "Timetable",
    href: "/timetable",
    icon: CalendarDays,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
  {
    label: "Notice Board",
    href: "/announcements",
    icon: Megaphone,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
  {
    label: "Forum",
    href: "/forum",
    icon: MessageSquareText,
    roles: ["ADMIN", "TEACHER", "STUDENT"],
  },
];

function subscribeTheme(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener("campusflow-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("campusflow-theme-change", callback);
  };
}

function getThemeSnapshot() {
  return localStorage.getItem("campusflow-theme") === "dark";
}

function getServerThemeSnapshot() {
  return false;
}

export function AppShell({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [noticeCount, setNoticeCount] = useState(0);
  const [quickSearch, setQuickSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const darkMode = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    const fetchNoticeCount = () => {
      void apiFetch("/api/announcements")
        .then((res) => setNoticeCount(res.announcements?.length ?? 0))
        .catch(() => {});
    };

    const timer = setTimeout(fetchNoticeCount, 0);
    const interval = setInterval(fetchNoticeCount, 60_000);
    window.addEventListener("campusflow-notices-updated", fetchNoticeCount);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("campusflow-notices-updated", fetchNoticeCount);
    };
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    localStorage.setItem("campusflow-theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
    window.dispatchEvent(new Event("campusflow-theme-change"));
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const activeNav =
    visibleNav.find(
      (item) =>
        location.pathname === item.href ||
        location.pathname.startsWith(`${item.href}/`)
    ) ?? visibleNav[0];

  const matchingNav = quickSearch.trim()
    ? visibleNav.filter((item) =>
        item.label.toLowerCase().includes(quickSearch.trim().toLowerCase())
      )
    : [];

  const SidebarContent = (
    <div className="flex h-full flex-col bg-card">
      {/* Royal Blue Top Brand Banner */}
      <div className="bg-gradient-to-br from-[#1d63ed] via-[#1b5be0] to-[#1346b5] px-5 pt-6 pb-8 text-white">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs shadow-sm mb-2.5">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">CampusFlow</span>
          <span className="mt-0.5 text-[11px] leading-tight text-blue-100">
            Student Management System
          </span>
        </div>
      </div>

      {/* Overlapping White Navigation Sheet */}
      <div className="-mt-4 flex flex-1 flex-col justify-between rounded-t-2xl bg-card px-3 pt-4 pb-3 overflow-y-auto">
        <nav className="space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.href ||
              location.pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "bg-[#1d63ed] text-white shadow-sm shadow-blue-500/25"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-white" : "text-slate-500 dark:text-slate-400"
                  )}
                />
                <span className="flex-1">{item.label}</span>
                {item.href === "/announcements" && noticeCount > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                      isActive
                        ? "bg-white/25 text-white"
                        : "bg-blue-500/15 text-[#1d63ed] dark:text-blue-400"
                    )}
                  >
                    {noticeCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 border-t border-border pt-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{loggingOut ? "Logging out..." : "Logout"}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-border bg-card shadow-xs lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[85vw] flex-col bg-card shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 z-20 rounded-md p-1.5 text-white/80 hover:bg-white/15"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              {activeNav?.label ?? "Dashboard"}
            </h1>
          </div>

          {/* Search anything + Notifications + User Profile */}
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="relative hidden md:block w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={quickSearch}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
                onChange={(e) => {
                  setQuickSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search anything..."
                className="h-9 w-full rounded-xl border border-border bg-muted/60 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-card focus:outline-none"
              />
              {searchOpen && matchingNav.length > 0 ? (
                <div className="absolute left-0 right-0 top-11 z-50 rounded-xl border border-border bg-card p-1.5 shadow-lg">
                  {matchingNav.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onMouseDown={() => {
                          navigate(item.href);
                          setQuickSearch("");
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-secondary cursor-pointer text-left"
                      >
                        <Icon className="h-4 w-4 text-primary" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <Link
              to="/announcements"
              className="relative flex h-9 w-9 items-center justify-center rounded-full hover:bg-muted transition-colors"
              title="Notice Board"
            >
              <Bell className="h-5 w-5 text-slate-600 dark:text-slate-300" />
              {noticeCount > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#1d63ed] text-[10px] font-bold text-white">
                  {noticeCount}
                </span>
              ) : null}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title="Toggle light/dark mode"
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-muted transition-colors cursor-pointer"
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-600" />
              )}
            </button>

            <Link
              to="/profile"
              className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 hover:bg-muted/70 transition-colors"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1d63ed] to-sky-500 text-xs font-bold text-white shadow-xs">
                {getInitials(user.name)}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-foreground">
                  Hello, {user.name}
                </p>
                <p className="text-[11px] text-muted-foreground capitalize">
                  {user.role.toLowerCase()} Portal
                </p>
              </div>
              <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-muted-foreground" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-border bg-card/70 px-6 py-3.5 text-xs text-muted-foreground">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
            <span>© 2026 CampusFlow Student Management System. All rights reserved.</span>
            <span>Made with ❤️ for Students & Faculty</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
