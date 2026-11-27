export default function PerformanceChart({ performance, onViewDetails }) {
  const {
    overallPct = 0,
    excellent = 0,
    good = 0,
    average = 0,
    needsImprovement = 0,
  } = performance || {};

  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { label: 'Excellent', pct: excellent, color: '#22C55E', dot: 'bg-green-500' },
    { label: 'Good', pct: good, color: '#2563EB', dot: 'bg-blue-600' },
    { label: 'Average', pct: average, color: '#F59E0B', dot: 'bg-amber-500' },
    { label: 'Needs Improvement', pct: needsImprovement, color: '#F43F5E', dot: 'bg-rose-500' },
  ];

  let accumulated = 0;
  const hasData = excellent + good + average + needsImprovement > 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Performance Overview</h3>
        {onViewDetails && (
          <button
            onClick={onViewDetails}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700"
          >
            View Details
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 my-auto">
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg className="w-36 h-36 -rotate-90" viewBox="0 0 132 132">
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              className="stroke-slate-100 dark:stroke-slate-800"
              strokeWidth="16"
            />
            {hasData &&
              segments.map((seg) => {
                if (seg.pct <= 0) return null;
                const segLength = (seg.pct / 100) * circumference;
                const offset = -(accumulated / 100) * circumference;
                accumulated += seg.pct;
                return (
                  <circle
                    key={seg.label}
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={`${segLength} ${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{overallPct}%</span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
              Overall
              <br />
              Performance
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5">
          {segments.map((seg) => (
            <div key={seg.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${seg.dot}`} />
                <span className="text-slate-600 dark:text-slate-300 font-medium">{seg.label}</span>
              </div>
              <span className="font-bold text-slate-800 dark:text-slate-100">{seg.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
