import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import ThemeToggle from './ThemeToggle';

export default function Topbar({ title, onMenuClick }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [showNotifs, setShowNotifs] = useState(false);
  const [notices, setNotices] = useState([]);

  useEffect(() => {
    api
      .get('/shared/notices')
      .then((res) => setNotices(res.data.notices?.slice(0, 4) || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get(`/shared/search?q=${encodeURIComponent(query.trim())}`)
        .then((res) => setResults(res.data))
        .catch(() => setResults(null));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const subtitle =
    user?.role === 'student'
      ? `${user.department || 'B.Tech CSE'} - ${user.semester || '3rd Year'}`
      : user?.role === 'faculty'
      ? `Faculty • ${user.department || 'B.Tech CSE'}`
      : 'System Administrator';

  return (
    <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 px-4 lg:px-7 py-3 flex items-center justify-between gap-4 transition-colors duration-200">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 truncate">
          {title}
        </h2>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-4">
        {/* Global Search */}
        <div className="relative hidden md:block w-60 lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search anything..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
          {results && (
            <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 p-3 z-50 max-h-80 overflow-y-auto">
              {results.courses?.length === 0 &&
              results.notes?.length === 0 &&
              results.notices?.length === 0 &&
              results.students?.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                  No matching items found
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {results.courses?.map((c) => (
                    <button
                      key={c._id}
                      onClick={() => {
                        setQuery('');
                        navigate('/courses');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100">{c.name}</span>
                      <span className="text-blue-600 dark:text-blue-400 font-medium">{c.code}</span>
                    </button>
                  ))}
                  {results.notes?.map((n) => (
                    <button
                      key={n._id}
                      onClick={() => {
                        setQuery('');
                        navigate('/notes');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {n.title}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium shrink-0 ml-2">
                        Note
                      </span>
                    </button>
                  ))}
                  {results.students?.map((s) => (
                    <button
                      key={s._id}
                      onClick={() => {
                        setQuery('');
                        navigate('/manage-students');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100">{s.name}</span>
                      <span className="text-purple-600 dark:text-purple-400 font-medium">
                        {s.memberId}
                      </span>
                    </button>
                  ))}
                  {results.notices?.map((n) => (
                    <button
                      key={n._id}
                      onClick={() => {
                        setQuery('');
                        navigate('/notices');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {n.title}
                      </span>
                      <span className="text-amber-600 dark:text-amber-400 font-medium shrink-0 ml-2">
                        Notice
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Light / Dark Mode Toggle */}
        <ThemeToggle />

        {/* Notifications Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifs((v) => !v)}
            className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            {notices.length > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold bg-rose-500 text-white rounded-full flex items-center justify-center">
                {notices.length}
              </span>
            )}
          </button>
          {showNotifs && (
            <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 p-3 z-50">
              <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Recent Notices
                </span>
                <button
                  onClick={() => {
                    setShowNotifs(false);
                    navigate('/notices');
                  }}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {notices.map((n) => (
                  <div
                    key={n._id}
                    onClick={() => {
                      setShowNotifs(false);
                      navigate('/notices');
                    }}
                    className="p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {n.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Pill */}
        <button
          onClick={() => navigate('/profile')}
          className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
        >
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0">
            {initials}
          </div>
          <div className="hidden sm:block leading-tight">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Hello, {user?.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </button>

        {/* Logout Button */}
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          title="Logout"
          aria-label="Logout"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
