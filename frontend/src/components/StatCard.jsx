export default function StatCard({ icon: Icon, label, value, subtext, color = 'blue' }) {
  const colorMap = {
    blue: {
      bg: 'bg-blue-50 dark:bg-blue-950/60',
      icon: 'text-blue-600 dark:text-blue-400',
      sub: 'text-blue-600 dark:text-blue-400',
    },
    emerald: {
      bg: 'bg-emerald-50 dark:bg-emerald-950/60',
      icon: 'text-emerald-600 dark:text-emerald-400',
      sub: 'text-emerald-600 dark:text-emerald-400',
    },
    purple: {
      bg: 'bg-purple-50 dark:bg-purple-950/60',
      icon: 'text-purple-600 dark:text-purple-400',
      sub: 'text-purple-600 dark:text-purple-400',
    },
    amber: {
      bg: 'bg-amber-50 dark:bg-amber-950/60',
      icon: 'text-amber-500 dark:text-amber-400',
      sub: 'text-amber-600 dark:text-amber-400',
    },
    rose: {
      bg: 'bg-rose-50 dark:bg-rose-950/60',
      icon: 'text-rose-500 dark:text-rose-400',
      sub: 'text-rose-500 dark:text-rose-400',
    },
  };

  const theme = colorMap[color] || colorMap.blue;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:shadow-md transition-all flex items-center gap-3.5">
      <div className={`w-12 h-12 rounded-xl ${theme.bg} flex items-center justify-center shrink-0`}>
        <Icon className={`w-6 h-6 ${theme.icon}`} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</p>
        <p className="text-2xl font-bold text-slate-900 dark:text-white leading-tight mt-0.5">{value}</p>
        {subtext && <p className={`text-[11px] font-medium mt-0.5 truncate ${theme.sub}`}>{subtext}</p>}
      </div>
    </div>
  );
}
