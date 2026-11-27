import { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import Layout from '../components/Layout';
import { CategoryBadge } from '../components/Badge';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function FeedbackPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [feedbacks, setFeedbacks] = useState([]);
  const [form, setForm] = useState({ subject: '', category: 'Academic', message: '' });
  const [replyMap, setReplyMap] = useState({});

  const loadFeedbacks = () => {
    api.get('/shared/feedbacks').then((res) => setFeedbacks(res.data.feedbacks || []));
  };

  useEffect(() => {
    loadFeedbacks();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post('/shared/feedbacks', form);
    setForm({ subject: '', category: 'Academic', message: '' });
    loadFeedbacks();
  };

  const handleReply = async (id, status) => {
    await api.put(`/admin/feedbacks/${id}`, {
      status,
      adminReply: replyMap[id] ?? '',
    });
    loadFeedbacks();
  };

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl';

  return (
    <Layout title={isAdmin ? 'Student & Campus Feedbacks' : 'Feedback & Support'}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {!isAdmin && (
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Submit Feedback</h3>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject</label>
              <input
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="Query about syllabus or facilities"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={fieldCls}
              >
                <option>Academic</option>
                <option>Course</option>
                <option>Facility</option>
                <option>General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Message</label>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className={fieldCls}
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1E6BFF] text-white text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" /> Send Feedback
            </button>
          </form>
        )}

        <div className={isAdmin ? 'lg:col-span-12 space-y-3.5' : 'lg:col-span-7 space-y-3.5'}>
          {feedbacks.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
              No feedback entries yet.
            </div>
          ) : (
            feedbacks.map((fb) => (
              <div
                key={fb._id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{fb.subject}</h4>
                    <CategoryBadge category={fb.category} />
                  </div>
                  <CategoryBadge category={fb.status} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{fb.message}</p>
                {fb.user?.name && (
                  <p className="text-[11px] text-slate-400">
                    From: <strong className="text-slate-600 dark:text-slate-300">{fb.user.name}</strong> ({fb.user.memberId})
                  </p>
                )}
                {fb.adminReply && (
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-200">
                    <strong>Response:</strong> {fb.adminReply}
                  </div>
                )}

                {isAdmin && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Write admin reply..."
                      value={replyMap[fb._id] ?? fb.adminReply ?? ''}
                      onChange={(e) => setReplyMap({ ...replyMap, [fb._id]: e.target.value })}
                      className="flex-1 min-w-48 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl"
                    />
                    <button
                      onClick={() => handleReply(fb._id, 'Reviewed')}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      onClick={() => handleReply(fb._id, 'Resolved')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Resolve
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
