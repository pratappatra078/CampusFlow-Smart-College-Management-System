import { useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2, Edit3, Users, Clock } from 'lucide-react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function CoursesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [courses, setCourses] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [studentsList, setStudentsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    department: 'B.Tech CSE',
    semester: '3rd Year',
    credits: 4,
    faculty: '',
    schedule: 'Mon, Wed 10:00 AM',
    description: '',
    students: [],
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/shared/courses');
      setCourses(data.courses || []);
      if (isAdmin) {
        const usersRes = await api.get('/admin/users');
        const allUsers = usersRes.data.users || [];
        setFacultyList(allUsers.filter((u) => u.role === 'faculty'));
        setStudentsList(allUsers.filter((u) => u.role === 'student'));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      department: 'B.Tech CSE',
      semester: '3rd Year',
      credits: 4,
      faculty: facultyList[0]?._id || '',
      schedule: 'Mon, Wed 10:00 AM',
      description: '',
      students: studentsList.map((s) => s._id),
    });
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      code: c.code,
      name: c.name,
      department: c.department || 'B.Tech CSE',
      semester: c.semester || '3rd Year',
      credits: c.credits || 4,
      faculty: c.faculty?._id || '',
      schedule: c.schedule || '',
      description: c.description || '',
      students: (c.students || []).map((s) => (typeof s === 'string' ? s : s._id)),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (editing) {
      await api.put(`/admin/courses/${editing._id}`, form);
    } else {
      await api.post('/admin/courses', form);
    }
    setModalOpen(false);
    loadData();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this course and its associated marks/notes?')) return;
    await api.delete(`/admin/courses/${id}`);
    loadData();
  };

  const toggleStudent = (sid) => {
    setForm((prev) => ({
      ...prev,
      students: prev.students.includes(sid)
        ? prev.students.filter((id) => id !== sid)
        : [...prev.students, sid],
    }));
  };

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl';

  return (
    <Layout title={isAdmin ? 'Courses & Faculty Management' : 'Courses'}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            {user?.role === 'student'
              ? 'My Enrolled Courses'
              : user?.role === 'faculty'
              ? 'Courses You Teach'
              : 'All College Courses'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {courses.length} active course{courses.length === 1 ? '' : 's'} this semester
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={openCreate}
            className="px-4 py-2 rounded-xl bg-[#1E6BFF] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Course</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-12 text-center text-slate-400 text-sm">
          No courses found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => (
            <div
              key={course._id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                        {course.code} • {course.credits} Credits
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {course.name}
                      </h4>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEdit(course)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                        title="Edit Course"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(course._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                        title="Delete Course"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 line-clamp-2">
                  {course.description || 'Core departmental curriculum module.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Faculty</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {course.faculty?.name || 'Unassigned'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Schedule
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">{course.schedule}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Enrolled
                  </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {course.students?.length || 0} Students
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Course' : 'Add New Course'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course Code</label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="CS307"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Credits</label>
              <input
                type="number"
                min={1}
                max={6}
                value={form.credits}
                onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                className={fieldCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Cloud Computing"
              className={fieldCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Assign Faculty</label>
              <select
                value={form.faculty}
                onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                className={fieldCls}
              >
                <option value="">-- Select Faculty --</option>
                {facultyList.map((f) => (
                  <option key={f._id} value={f._id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Schedule</label>
              <input
                value={form.schedule}
                onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                className={fieldCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={fieldCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Enrolled Students ({form.students.length})
            </label>
            <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1 bg-slate-50 dark:bg-slate-800">
              {studentsList.map((stu) => (
                <label
                  key={stu._id}
                  className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 px-2 py-1 rounded hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.students.includes(stu._id)}
                    onChange={() => toggleStudent(stu._id)}
                  />
                  <span>{stu.name}</span>
                  <span className="text-slate-400 ml-auto">{stu.memberId}</span>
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
              className="px-4 py-2 rounded-xl bg-[#1E6BFF] text-white text-xs font-semibold hover:bg-blue-700"
            >
              {editing ? 'Update Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
