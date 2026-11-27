import { useEffect, useState } from 'react';
import { Search, UserPlus, Edit3 } from 'lucide-react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import api from '../api/client';

export default function StudentsManagePage() {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: 'Password@123',
    dob: '2005-05-15',
    department: 'B.Tech CSE',
    semester: '3rd Year',
    phone: '',
    guardianName: '',
    courseIds: [],
  });

  const loadData = async () => {
    const { data } = await api.get('/faculty/students');
    setStudents(data.students || []);
    setCourses(data.courses || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setError('');
    setForm({
      name: '',
      email: '',
      password: 'Password@123',
      dob: '2005-05-15',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      phone: '',
      guardianName: '',
      courseIds: courses.map((c) => c._id),
    });
    setModalOpen(true);
  };

  const openEdit = (stu) => {
    setEditing(stu);
    setError('');
    setForm({
      name: stu.name,
      email: stu.email,
      password: '',
      dob: stu.dob ? new Date(stu.dob).toISOString().split('T')[0] : '2005-05-15',
      department: stu.department || 'B.Tech CSE',
      semester: stu.semester || '3rd Year',
      phone: stu.phone || '',
      guardianName: stu.guardianName || '',
      courseIds: (stu.enrolledCourses || []).map((c) => c._id),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await api.put(`/faculty/students/${editing._id}`, form);
      } else {
        await api.post('/faculty/students', form);
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save student');
    }
  };

  const toggleCourse = (cid) => {
    setForm((prev) => ({
      ...prev,
      courseIds: prev.courseIds.includes(cid)
        ? prev.courseIds.filter((id) => id !== cid)
        : [...prev.courseIds, cid],
    }));
  };

  const filtered = students.filter(
    (s) =>
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.email?.toLowerCase().includes(search.toLowerCase()) ||
      s.memberId?.toLowerCase().includes(search.toLowerCase())
  );

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl';

  return (
    <Layout title="Manage Students">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or ID..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl focus:outline-none focus:border-blue-600"
          />
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#1E6BFF] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
        >
          <UserPlus className="w-4 h-4" /> Add Student
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <th className="py-3 px-4 rounded-l-xl">Student ID</th>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Dept & Year</th>
              <th className="py-3 px-4">CGPA</th>
              <th className="py-3 px-4">Attendance</th>
              <th className="py-3 px-4">Courses</th>
              <th className="py-3 px-4 rounded-r-xl text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {filtered.map((s) => (
              <tr key={s._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                <td className="py-3.5 px-4 font-bold text-blue-600 dark:text-blue-400">{s.memberId}</td>
                <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-100">{s.name}</td>
                <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{s.email}</td>
                <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                  {s.department} • {s.semester}
                </td>
                <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">{(s.cgpa ?? 0).toFixed(2)}</td>
                <td className="py-3.5 px-4">
                  <span
                    className={`font-bold ${
                      s.attendancePct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {s.attendancePct}%
                  </span>
                </td>
                <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{s.enrolledCourses?.length || 0}</td>
                <td className="py-3.5 px-4 text-right">
                  <button
                    onClick={() => openEdit(s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-semibold"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Manage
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
        title={editing ? `Manage Student: ${editing.name}` : 'Add New Student'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-xs font-medium">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Full Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Date of Birth</label>
              <input
                type="date"
                required
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className={fieldCls}
              />
            </div>
          </div>

          {!editing && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={fieldCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Initial Password
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className={fieldCls}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Department</label>
              <input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Year / Sem</label>
              <input
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className={fieldCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Guardian</label>
              <input
                value={form.guardianName}
                onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                className={fieldCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Course Enrollments
            </label>
            <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 bg-slate-50 dark:bg-slate-800 space-y-1">
              {courses.map((c) => (
                <label
                  key={c._id}
                  className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 px-2 py-1 rounded hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.courseIds.includes(c._id)}
                    onChange={() => toggleCourse(c._id)}
                  />
                  <span>
                    <strong>{c.code}</strong> — {c.name}
                  </span>
                </label>
              ))}
            </div>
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
              {editing ? 'Update Student' : 'Create Student'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
