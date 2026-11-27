import { useEffect, useState } from 'react';
import { FileText, FileType2, Plus, Download, Trash2, BookOpen, Eye } from 'lucide-react';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function NotesPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'faculty' || user?.role === 'admin';
  const [notes, setNotes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [formatFilter, setFormatFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewNote, setViewNote] = useState(null);
  const [file, setFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [form, setForm] = useState({
    title: '',
    course: '',
    topic: 'Lecture Notes',
    fileFormat: 'PDF',
    description: '',
    content: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [notesRes, coursesRes] = await Promise.all([
        api.get('/shared/notes'),
        api.get('/shared/courses'),
      ]);
      setNotes(notesRes.data.notes || []);
      const cList = coursesRes.data.courses || [];
      setCourses(cList);
      if (!form.course && cList.length > 0) {
        setForm((f) => ({ ...f, course: cList[0]._id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFileChange = (e) => {
    setUploadError('');
    const selected = e.target.files?.[0];
    if (!selected) {
      setFile(null);
      return;
    }
    const ext = selected.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'doc', 'docx'].includes(ext)) {
      setUploadError('Invalid file type. Only PDF (.pdf) and Word (.doc, .docx) files are allowed.');
      e.target.value = '';
      setFile(null);
      return;
    }
    setFile(selected);
    setForm((prev) => ({
      ...prev,
      fileFormat: ext === 'pdf' ? 'PDF' : 'Word',
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('course', form.course);
      fd.append('topic', form.topic);
      fd.append('fileFormat', form.fileFormat);
      fd.append('description', form.description);
      fd.append('content', form.content);
      if (file) fd.append('file', file);

      await api.post('/faculty/notes', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setCreateOpen(false);
      setFile(null);
      setForm({
        title: '',
        course: courses[0]?._id || '',
        topic: 'Lecture Notes',
        fileFormat: 'PDF',
        description: '',
        content: '',
      });
      loadData();
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Failed to publish note.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this study note?')) return;
    await api.delete(`/faculty/notes/${id}`);
    loadData();
  };

  const downloadNote = async (note, targetFormat) => {
    if (!targetFormat && note.fileUrl) {
      window.open(note.fileUrl, '_blank');
      return;
    }
    const fmt = (targetFormat || note.fileFormat || 'PDF').toLowerCase();
    const res = await api.get(`/shared/notes/${note._id}/download?format=${fmt}`, {
      responseType: 'blob',
    });
    const ext = fmt === 'word' ? 'doc' : 'pdf';
    const safeName = (note.title || 'study-note').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredNotes =
    formatFilter === 'All'
      ? notes
      : notes.filter((n) => (n.fileFormat || 'PDF') === formatFilter);

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl';

  return (
    <Layout title={canManage ? 'Give Notes & Study Materials' : 'Notes & Downloads'}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            {canManage ? 'Published Study Notes (PDF & Word)' : 'Course Notes & Downloads (PDF & Word)'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {canManage
              ? 'Upload or author lecture notes in PDF (.pdf) or Word (.doc, .docx) format.'
              : 'Read or download study notes in PDF or Word format.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1">
            {['All', 'PDF', 'Word'].map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  formatFilter === fmt
                    ? 'bg-[#1E6BFF] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          {canManage && (
            <button
              onClick={() => {
                setUploadError('');
                setCreateOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#1E6BFF] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Give Notes</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-12 text-center text-slate-400 text-sm">
          No study notes found for this format.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotes.map((note) => {
            const fmt = note.fileFormat || 'PDF';
            const isWord = fmt === 'Word';
            return (
              <div
                key={note._id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isWord
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isWord ? <FileType2 className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                            <BookOpen className="w-3 h-3" /> {note.course?.code} • {note.topic}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              isWord
                                ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                : 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                            }`}
                          >
                            {fmt}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                          {note.title}
                        </h4>
                      </div>
                    </div>
                    {canManage && (
                      <button
                        onClick={() => handleDelete(note._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                        title="Delete Note"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 line-clamp-2">
                    {note.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    By <strong className="text-slate-600 dark:text-slate-300">{note.uploadedBy?.name}</strong> •{' '}
                    {new Date(note.createdAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => setViewNote(note)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> Read
                    </button>
                    {note.fileUrl ? (
                      <button
                        onClick={() => downloadNote(note)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> {fmt} ({note.fileSize})
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => downloadNote(note, 'pdf')}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                        <button
                          onClick={() => downloadNote(note, 'word')}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> Word
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={!!viewNote}
        onClose={() => setViewNote(null)}
        title={viewNote?.title || 'Study Note'}
        maxWidth="max-w-2xl"
      >
        {viewNote && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold">
                {viewNote.course?.code} — {viewNote.course?.name}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                {viewNote.topic}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold">
                {viewNote.fileFormat || 'PDF'} Format
              </span>
              <span>Shared by {viewNote.uploadedBy?.name}</span>
            </div>
            {viewNote.description && (
              <p className="text-sm text-slate-600 dark:text-slate-300">{viewNote.description}</p>
            )}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed font-mono">
              {viewNote.content || 'See attached PDF/Word document.'}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {viewNote.fileUrl && (
                <button
                  onClick={() => downloadNote(viewNote)}
                  className="px-4 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> Download Original ({viewNote.fileFormat})
                </button>
              )}
              <button
                onClick={() => downloadNote(viewNote, 'pdf')}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download PDF
              </button>
              <button
                onClick={() => downloadNote(viewNote, 'word')}
                className="px-4 py-2 rounded-xl bg-[#1E6BFF] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download Word (.doc)
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Publish Study Note (PDF / Word)">
        <form onSubmit={handleCreate} className="space-y-4">
          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-600 dark:text-rose-400">
              {uploadError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course</label>
              <select
                required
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
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Primary Format
              </label>
              <select
                value={form.fileFormat}
                onChange={(e) => setForm({ ...form, fileFormat: e.target.value })}
                className={fieldCls}
              >
                <option value="PDF">PDF (.pdf)</option>
                <option value="Word">Word (.doc / .docx)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Note Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Graph Shortest Paths"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Topic</label>
              <input
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                className={fieldCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Short Summary</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Dijkstra, Bellman-Ford, and Floyd-Warshall comparison"
              className={fieldCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Note Content / Key Points
            </label>
            <textarea
              rows={5}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write lecture notes, formulas, or exam revision points..."
              className={fieldCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Upload File — PDF or Word Only (.pdf, .doc, .docx)
            </label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 dark:file:bg-blue-950/60 file:text-blue-700 dark:file:text-blue-300 file:font-semibold"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#1E6BFF] text-white text-xs font-semibold hover:bg-blue-700"
            >
              Publish Note
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
