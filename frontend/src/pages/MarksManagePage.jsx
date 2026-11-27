import { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Search } from 'lucide-react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import { GradeBadge } from '../components/Badge';
import api from '../api/client';

export default function MarksManagePage() {
  const [marks, setMarks] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    student: '',
    course: '',
    examType: 'Mid Sem',
    score: 85,
    maxScore: 100,
    remarks: '',
  });

  const loadData = async () => {
    const { data } = await api.get('/faculty/overview');
    setMarks(data.marks || []);
    setStudents(data.students || []);
    setCourses(data.courses || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      student: students[0]?._id || '',
      course: courses[0]?._id || '',
      examType: 'Mid Sem',
      score: 85,
      maxScore: 100,
      remarks: '',
    });
    setModalOpen(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    setForm({
      student: m.student?._id || '',
      course: m.course?._id || '',
      examType: m.examType,
      score: m.score,
      maxScore: m.maxScore || 100,
      remarks: m.remarks || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (editing) {
      await api.put(`/faculty/marks/${editing._id}`, form);
    } else {
      await api.post('/faculty/marks', form);
    }
    setModalOpen(false);
    loadData();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this mark record?')) return;
    await api.delete(`/faculty/marks/${id}`);
    loadData();
  };

  const filtered = marks.filter(
    (m) =>
      m.student?.name?.toLowerCase().includes(search.toLowerCase()) ||
      m.course?.name?.toLowerCase().includes(search.toLowerCase()) ||
      m.course?.code?.toLowerCase().includes(search.toLowerCase())
  );

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl';

  return (
    <Layout title="Marks & Results Management">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by student or subject..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-none focus:border-blue-600"
          />
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#1E6BFF] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" /> Enter Marks
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <th className="py-3 px-4 rounded-l-xl">Student</th>
              <th className="py-3 px-4">Subject</th>
              <th className="py-3 px-4">Exam Type</th>
              <th className="py-3 px-4">Score</th>
              <th className="py-3 px-4">Grade</th>
              <th className="py-3 px-4">Remarks</th>
              <th className="py-3 px-4 rounded-r-xl text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {filtered.map((m) => (
              <tr key={m._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                <td className="py-3.5 px-4">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">{m.student?.name}</p>
                  <p className="text-[11px] text-slate-400">{m.student?.memberId}</p>
                </td>
                <td className="py-3.5 px-4">
                  <span className="font-bold text-blue-600 dark:text-blue-400 mr-1.5">{m.course?.code}</span>
                  <span className="text-slate-700 dark:text-slate-200 font-medium">{m.course?.name}</span>
                </td>
                <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{m.examType}</td>
                <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                  {m.score} / {m.maxScore || 100}
                </td>
                <td className="py-3.5 px-4">
                  <GradeBadge grade={m.grade} />
                </td>
                <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 max-w-48 truncate">{m.remarks || '—'}</td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                  <button
                    onClick={() => openEdit(m)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                    title="Edit Mark"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(m._id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                    title="Delete Mark"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update Student Marks' : 'Enter Student Marks'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Student</label>
            <select
              required
              disabled={!!editing}
              value={form.student}
              onChange={(e) => setForm({ ...form, student: e.target.value })}
              className={`${fieldCls} disabled:opacity-70`}
            >
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.memberId})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course</label>
            <select
              required
              disabled={!!editing}
              value={form.course}
              onChange={(e) => setForm({ ...form, course: e.target.value })}
              className={`${fieldCls} disabled:opacity-70`}
            >
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Type</label>
              <select
                value={form.examType}
                onChange={(e) => setForm({ ...form, examType: e.target.value })}
                className={fieldCls}
              >
                <option>Mid Sem</option>
                <option>End Sem</option>
                <option>Quiz</option>
                <option>Assignment</option>
                <option>Lab</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Score</label>
              <input
                type="number"
                required
                min={0}
                max={form.maxScore}
                value={form.score}
                onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Score</label>
              <input
                type="number"
                required
                min={1}
                value={form.maxScore}
                onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })}
                className={fieldCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Remarks</label>
            <input
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="Optional performance feedback"
              className={fieldCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#1E6BFF] text-white text-xs font-semibold"
            >
              {editing ? 'Update Mark' : 'Save Mark'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
