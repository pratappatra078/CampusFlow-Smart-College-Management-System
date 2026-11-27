export function GradeBadge({ grade }) {
  const styles = {
    'A+': 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
    A: 'bg-green-50 dark:bg-green-950/60 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800',
    'B+': 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800',
    B: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800',
    'C+': 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800',
    C: 'bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800',
    D: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800',
    F: 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800',
  };
  return (
    <span
      className={`inline-flex items-center justify-center min-w-8 px-2 py-0.5 text-xs font-bold rounded-full border ${
        styles[grade] || 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
      }`}
    >
      {grade}
    </span>
  );
}

export function RoleBadge({ role }) {
  const styles = {
    admin: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    faculty: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    student: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold capitalize rounded-full border ${
        styles[role] || 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
      }`}
    >
      {role}
    </span>
  );
}

export function CategoryBadge({ category }) {
  const styles = {
    Exam: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
    Urgent: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
    Academic: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    Event: 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400',
    General: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
    Pending: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
    Reviewed: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    Resolved: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    Upcoming: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    Completed: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full ${
        styles[category] || 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
      }`}
    >
      {category}
    </span>
  );
}
