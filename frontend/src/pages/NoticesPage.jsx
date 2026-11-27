import { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import { CategoryBadge } from '../components/Badge';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function NoticesPage() {
  const { user } = useAuth();
  const canPost = user?.role === 'faculty' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';
  const [notices, setNotices] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'Academic',
    targetRole: 'all',
  });

  const loadNotices = () => {
    api.get('/shared/notices').then((res) => setNotices(res.data.notices || []));
  };

  useEffect(() => {
    loadNotices();
  }, []);

  const handlePost = async (e) => {
    e.preventDefault();
    await api.post('/faculty/notices', form);
    setModalOpen(false);
    setForm({ title: '', content: '', category: 'Academic', targetRole: 'all' });
    loadNotices();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this notice?')) return;
    await api.delete(`/admin/notices/${id}`);
    loadNotices();
  };

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl';

  return (
    <Layout title="Notice Board">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Campus Announcements</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Official circulars, exam schedules, and deadlines</p>
        </div>
        {canPost && (
          <button
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#1E6BFF] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Post Notice
          </button>
        )}
      </div>

      <div className="space-y-3.5">
        {notices.map((n) => (
          <div
            key={n._id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex items-start gap-4"
          >
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h4>
                  <CategoryBadge category={n.category} />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {new Date(n.date || n.createdAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                  {isAdmin && (
                    <button
                      onClick={() => handleDelete(n._id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{n.content}</p>
              <p className="text-[11px] text-slate-400 mt-2">
                Posted by {n.postedBy?.name || 'Administration'} • Audience: {n.targetRole}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Post Campus Notice">
        <form onSubmit={handlePost} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Notice Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={fieldCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={fieldCls}
              >
                <option>Academic</option>
                <option>Exam</option>
                <option>Urgent</option>
                <option>Event</option>
                <option>General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Target Role</label>
              <select
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                className={fieldCls}
              >
                <option value="all">All Users</option>
                <option value="student">Students Only</option>
                <option value="faculty">Faculty Only</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Content</label>
            <textarea
              required
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className={fieldCls}
            />
          </div>
          <div className="flex justify-end gap-2">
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
              Publish Notice
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
