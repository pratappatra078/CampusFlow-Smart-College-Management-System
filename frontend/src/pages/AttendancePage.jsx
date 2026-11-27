import { useEffect, useState } from 'react';
import { CalendarCheck, CheckCircle2, XCircle } from 'lucide-react';
import Layout from '../components/Layout';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AttendancePage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'faculty' || user?.role === 'admin';
  const [records, setRecords] = useState([]);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isStaff) {
        const { data } = await api.get('/faculty/overview');
        setRecords(data.attendance || []);
        setCourses(data.courses || []);
        setStudents(data.students || []);
        if (!selectedCourse && data.courses?.length > 0) {
          setSelectedCourse(data.courses[0]._id);
        }
      } else {
        const { data } = await api.get('/student/overview');
        setRecords(data.attendance || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.role]);

  const markAttendance = async (studentId, courseId, attendedClasses, totalClasses) => {
    await api.post('/faculty/attendance', {
      student: studentId,
      course: courseId,
      attendedClasses,
      totalClasses,
    });
    loadData();
  };

  if (!isStaff) {
    const totalAtt = records.reduce((s, r) => s + r.attendedClasses, 0);
    const totalCls = records.reduce((s, r) => s + r.totalClasses, 0);
    const overallPct = totalCls > 0 ? Math.round((totalAtt / totalCls) * 100) : 0;

    return (
      <Layout title="Attendance">
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 dark:text-rose-400 flex items-center justify-center">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall Semester Attendance</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {overallPct}%{' '}
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    ({totalAtt} / {totalCls} classes attended)
                  </span>
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                overallPct >= 75
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
              }`}
            >
              {overallPct >= 75 ? 'Good Standing (≥ 75%)' : 'Below 75% Target'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {records.map((rec) => {
              const pct =
                rec.totalClasses > 0
                  ? Math.round((rec.attendedClasses / rec.totalClasses) * 100)
                  : 0;
              return (
                <div
                  key={rec._id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">{rec.course?.code}</span>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">{rec.course?.name}</h4>
                    </div>
                    <span
                      className={`text-sm font-extrabold ${
                        pct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-4 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 75 ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5">
                    Attended <strong className="text-slate-700 dark:text-slate-200">{rec.attendedClasses}</strong> of{' '}
                    <strong className="text-slate-700 dark:text-slate-200">{rec.totalClasses}</strong> lectures
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Manage Attendance">
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Mark Course Attendance</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Select a course and mark Present or Absent per student</p>
          </div>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-3.5 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl"
          >
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 overflow-x-auto">
          {loading ? (
            <p className="text-xs text-slate-400 py-8 text-center">Loading attendance...</p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                  <th className="py-3 px-4 rounded-l-xl">Student ID</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Attended / Total</th>
                  <th className="py-3 px-4">Percentage</th>
                  <th className="py-3 px-4 rounded-r-xl text-right">Quick Mark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {students.map((stu) => {
                  const rec = records.find(
                    (r) =>
                      String(r.student?._id || r.student) === String(stu._id) &&
                      String(r.course?._id || r.course) === String(selectedCourse)
                  );
                  const att = rec?.attendedClasses || 0;
                  const tot = rec?.totalClasses || 0;
                  const pct = tot > 0 ? Math.round((att / tot) * 100) : 0;

                  return (
                    <tr key={stu._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4 font-bold text-blue-600 dark:text-blue-400">{stu.memberId}</td>
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-100">{stu.name}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {att} / {tot}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-bold ${
                            pct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                          }`}
                        >
                          {pct}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => markAttendance(stu._id, selectedCourse, att + 1, tot + 1)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Present
                        </button>
                        <button
                          onClick={() => markAttendance(stu._id, selectedCourse, att, tot + 1)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-300 font-semibold"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Absent
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Layout>
  );
}
