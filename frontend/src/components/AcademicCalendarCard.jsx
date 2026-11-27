export default function AcademicCalendarCard({ events = [], onViewCalendar }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();

  const monthName = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const eventDays = new Map();
  events.forEach((ev) => {
    const d = new Date(ev.date);
    if (d.getFullYear() === year && d.getMonth() === month) {
      eventDays.set(d.getDate(), ev);
    }
  });

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] h-full flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Academic Calendar</h3>
        {onViewCalendar && (
          <button
            onClick={onViewCalendar}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700"
          >
            View Calendar
          </button>
        )}
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 text-center mb-2">
          {monthName}
        </p>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-1">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="h-7" />;
            const isToday = day === today;
            const ev = eventDays.get(day);
            const isSunday = (idx + 1) % 7 === 0;
            return (
              <div
                key={day}
                title={ev ? ev.title : ''}
                className={`relative h-7 flex items-center justify-center rounded-lg font-medium transition-colors ${
                  isToday
                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                    : ev
                    ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-semibold'
                    : isSunday
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {day}
                {ev && !isToday && (
                  <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-blue-600 dark:bg-blue-400" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
