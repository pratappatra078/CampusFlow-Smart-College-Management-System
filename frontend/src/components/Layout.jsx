import { useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function Layout({ title, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#F5F7FB] dark:bg-slate-950 transition-colors duration-200">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar title={title} onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
        <footer className="px-6 py-3 border-t border-slate-200/60 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 text-[11px] text-slate-400 dark:text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} CampusFlow — Smart College Management System. All rights reserved.</span>
          <span>MERN Role-Based Academic Portal</span>
        </footer>
      </div>
    </div>
  );
}
