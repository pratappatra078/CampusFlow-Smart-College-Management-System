import { Megaphone } from 'lucide-react';

export default function NoticeBoardCard({ notices = [], onViewAll }) {
  const formatDate = (d) =>
    new Date(d).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Notice Board</h3>
        {onViewAll && (
          <button
            onClick={onViewAll}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700"
          >
            View All Notices
          </button>
        )}
      </div>

      <div className="space-y-3 flex-1">
        {notices.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">No notices posted yet.</p>
        ) : (
          notices.slice(0, 3).map((notice) => (
            <div
              key={notice._id}
              className="flex items-start gap-3.5 p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/60 hover:bg-blue-50/50 dark:hover:bg-slate-800 transition-colors border border-slate-100 dark:border-slate-700/70"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-100/80 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {notice.title}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                  {notice.content}
                </p>
                <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mt-1">
                  {formatDate(notice.date || notice.createdAt)}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
