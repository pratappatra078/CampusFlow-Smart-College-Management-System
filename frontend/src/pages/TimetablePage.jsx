import { useEffect, useState } from 'react';
import { Clock, MapPin, Plus, Trash2 } from 'lucide-react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function TimetablePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [slots, setSlots] = useState([]);
  const [courses, setCourses] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    day: 'Monday',
    startTime: '09:00 AM',
    endTime: '10:00 AM',
    course: '',
    room: 'Room 301',
  });

  const loadData = async () => {
    const [tRes, cRes] = await Promise.all([
      api.get('/shared/timetable'),
      api.get('/shared/courses'),
    ]);
    setSlots(tRes.data.timetable || []);
    const cList = cRes.data.courses || [];
    setCourses(cList);
    if (!form.course && cList.length > 0) setForm((f) => ({ ...f, course: cList[0]._id }));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    const courseObj = courses.find((c) => c._id === form.course);
    await api.post('/admin/timetable', {
      ...form,
      faculty: courseObj?.faculty?._id,
    });
    setModalOpen(false);
    loadData();
  };

  const handleDelete = async (id) => {
    await api.delete(`/admin/timetable/${id}`);
    loadData();
  };

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl';

  return (
    <Layout title="Weekly Timetable">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Class Schedule</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Monday to Saturday lecture timetable</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#1E6BFF] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Slot
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {DAYS.map((day) => {
          const daySlots = slots.filter((s) => s.day === day);
          return (
            <div
              key={day}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
            >
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-100 dark:border-slate-800">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">{day}</h4>
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full">
                  {daySlots.length} {daySlots.length === 1 ? 'Class' : 'Classes'}
                </span>
              </div>

              {daySlots.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No scheduled classes</p>
              ) : (
                <div className="space-y-2.5">
                  {daySlots.map((slot) => (
                    <div
                      key={slot._id}
                      className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/70 flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                          {slot.course?.code}
                        </span>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{slot.course?.name}</p>
                        <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {slot.startTime} - {slot.endTime}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {slot.room}
                          </span>
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => handleDelete(slot._id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Timetable Slot">
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Day</label>
              <select
                value={form.day}
                onChange={(e) => setForm({ ...form, day: e.target.value })}
                className={fieldCls}
              >
                {DAYS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course</label>
              <select
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
                className={fieldCls}
              >
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Start</label>
              <input
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">End</label>
              <input
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Room</label>
              <input
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                className={fieldCls}
              />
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
              Add Slot
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
