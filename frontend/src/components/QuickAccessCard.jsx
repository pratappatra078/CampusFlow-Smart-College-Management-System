import { useNavigate } from 'react-router-dom';

export default function QuickAccessCard({ items = [] }) {
  const navigate = useNavigate();

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] h-full flex flex-col justify-between">
      <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-3">Quick Access</h3>
      <div className="grid grid-cols-3 gap-2.5 my-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => navigate(item.to)}
              className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/70 hover:border-blue-200 dark:hover:border-blue-700 transition-all group"
            >
              <div
                className={`w-9 h-9 rounded-xl ${item.bg || 'bg-blue-100'} ${
                  item.color || 'text-blue-600'
                } dark:bg-slate-900 flex items-center justify-center group-hover:scale-105 transition-transform`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
