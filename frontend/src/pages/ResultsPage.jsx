import { useEffect, useState } from 'react';
import { Printer, Award } from 'lucide-react';
import Layout from '../components/Layout';
import api from '../api/client';
import { GradeBadge } from '../components/Badge';

export default function ResultsPage() {
  const [overview, setOverview] = useState(null);
  const [filterType, setFilterType] = useState('All');

  useEffect(() => {
    api.get('/student/overview').then((res) => setOverview(res.data));
  }, []);

  const marks = overview?.marks || [];
  const filtered =
    filterType === 'All' ? marks : marks.filter((m) => m.examType === filterType);

  return (
    <Layout title="Results & Academic Transcript">
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cumulative GPA</p>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {(overview?.stats?.cgpa ?? 0).toFixed(2)}{' '}
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  • Rank #{overview?.stats?.overallRank ?? 1} of {overview?.stats?.totalStudents ?? 1}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl"
            >
              <option value="All">All Exam Types</option>
              <option value="Mid Sem">Mid Sem</option>
              <option value="End Sem">End Sem</option>
              <option value="Quiz">Quiz</option>
              <option value="Assignment">Assignment</option>
              <option value="Lab">Lab</option>
            </select>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print Transcript</span>
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4 rounded-l-xl">Course Code</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Exam Type</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4">Grade</th>
                <th className="py-3 px-4">Faculty Remarks</th>
                <th className="py-3 px-4 rounded-r-xl">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No results recorded for this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50">
                    <td className="py-3.5 px-4 font-bold text-blue-600 dark:text-blue-400">{m.course?.code}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-100">{m.course?.name}</td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{m.examType}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                      {m.score} / {m.maxScore}
                    </td>
                    <td className="py-3.5 px-4">
                      <GradeBadge grade={m.grade} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{m.remarks || '—'}</td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(m.examDate || m.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
