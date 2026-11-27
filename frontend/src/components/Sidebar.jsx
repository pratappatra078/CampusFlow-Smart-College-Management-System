import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  BookOpen,
  BarChart3,
  CalendarCheck,
  FileText,
  Clock,
  Megaphone,
  CalendarDays,
  Download,
  MessageSquare,
  Users,
  ClipboardEdit,
  ShieldCheck,
  GraduationCap,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ mobileOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const role = user?.role || 'student';

  const studentNav = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/profile', label: 'Profile', icon: User },
    { to: '/courses', label: 'Courses', icon: BookOpen },
    { to: '/results', label: 'Results', icon: BarChart3 },
    { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/exams', label: 'Exams', icon: FileText },
    { to: '/timetable', label: 'Timetable', icon: Clock },
    { to: '/notices', label: 'Notice Board', icon: Megaphone },
    { to: '/calendar', label: 'Academic Calendar', icon: CalendarDays },
    { to: '/notes', label: 'Downloads & Notes', icon: Download },
    { to: '/feedback', label: 'Feedback', icon: MessageSquare },
  ];

  const facultyNav = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/manage-students', label: 'Manage Students', icon: Users },
    { to: '/manage-marks', label: 'Manage Marks', icon: ClipboardEdit },
    { to: '/notes', label: 'Give Notes', icon: Download },
    { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/courses', label: 'Courses', icon: BookOpen },
    { to: '/exams', label: 'Exams', icon: FileText },
    { to: '/timetable', label: 'Timetable', icon: Clock },
    { to: '/notices', label: 'Notice Board', icon: Megaphone },
    { to: '/calendar', label: 'Academic Calendar', icon: CalendarDays },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const adminNav = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/users', label: 'Manage All Users', icon: ShieldCheck },
    { to: '/manage-students', label: 'Student Records', icon: Users },
    { to: '/courses', label: 'Courses & Faculty', icon: BookOpen },
    { to: '/manage-marks', label: 'Marks & Results', icon: ClipboardEdit },
    { to: '/notes', label: 'Study Notes', icon: Download },
    { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/exams', label: 'Exams', icon: FileText },
    { to: '/timetable', label: 'Timetable', icon: Clock },
    { to: '/notices', label: 'Notice Board', icon: Megaphone },
    { to: '/calendar', label: 'Academic Calendar', icon: CalendarDays },
    { to: '/feedback', label: 'Feedbacks', icon: MessageSquare },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const navItems = role === 'admin' ? adminNav : role === 'faculty' ? facultyNav : studentNav;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col transition-all duration-200 ease-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top Royal Blue Brand Block */}
        <div className="bg-gradient-to-br from-[#1E6BFF] to-[#0D52D6] px-5 pt-6 pb-7 text-white relative">
          <button
            onClick={onClose}
            className="lg:hidden absolute top-4 right-4 p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center mb-2.5 shadow-inner border border-white/20">
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">CampusFlow</h1>
            <p className="text-[11px] text-blue-100 mt-0.5 leading-tight">
              Smart College
              <br />
              Management System
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto bg-white dark:bg-slate-900 -mt-3 rounded-t-2xl">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#1E6BFF] text-white shadow-md shadow-blue-500/25 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Logout Footer */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={() => {
              onClose?.();
              logout();
              navigate('/login');
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
