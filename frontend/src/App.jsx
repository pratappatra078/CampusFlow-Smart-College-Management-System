import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ToastProvider } from "@/components/ui/toast";
import { AppShell } from "@/components/layout/AppShell";

const LoginPage = lazy(() =>
  import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import("@/pages/RegisterPage").then((m) => ({ default: m.RegisterPage }))
);
const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const StudentsPage = lazy(() =>
  import("@/pages/StudentsPage").then((m) => ({ default: m.StudentsPage }))
);
const CoursesPage = lazy(() =>
  import("@/pages/CoursesPage").then((m) => ({ default: m.CoursesPage }))
);
const AttendancePage = lazy(() =>
  import("@/pages/AttendancePage").then((m) => ({ default: m.AttendancePage }))
);
const RecordsPage = lazy(() =>
  import("@/pages/RecordsPage").then((m) => ({ default: m.RecordsPage }))
);
const ForumPage = lazy(() =>
  import("@/pages/ForumPage").then((m) => ({ default: m.ForumPage }))
);
const ProfilePage = lazy(() =>
  import("@/pages/ProfilePage").then((m) => ({ default: m.ProfilePage }))
);
const AnnouncementsPage = lazy(() =>
  import("@/pages/AnnouncementsPage").then((m) => ({ default: m.AnnouncementsPage }))
);
const TimetablePage = lazy(() =>
  import("@/pages/TimetablePage").then((m) => ({ default: m.TimetablePage }))
);

function RouteFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-muted-foreground">
      Loading...
    </div>
  );
}

function ProtectedLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
        Loading CampusFlow...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell user={user} />;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function StaffOnlyRoute({ children }) {
  const { user } = useAuth();
  if (user?.role === "STUDENT") {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnlyRoute>
                    <RegisterPage />
                  </PublicOnlyRoute>
                }
              />

              <Route element={<ProtectedLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route
                  path="/students"
                  element={
                    <StaffOnlyRoute>
                      <StudentsPage />
                    </StaffOnlyRoute>
                  }
                />
                <Route path="/courses" element={<CoursesPage />} />
                <Route path="/attendance" element={<AttendancePage />} />
                <Route path="/records" element={<RecordsPage />} />
                <Route path="/timetable" element={<TimetablePage />} />
                <Route path="/forum" element={<ForumPage />} />
                <Route path="/announcements" element={<AnnouncementsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
