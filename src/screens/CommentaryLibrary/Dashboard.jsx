import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { getActiveDb } from '../../firebase';
import { Plus, BookOpen, CheckCircle, Archive, Trash2, AlertTriangle } from 'lucide-react';

export default function CommentaryLibraryDashboard() {
  const navigate = useNavigate();
  const [commentaries, setCommentaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const activeDb = getActiveDb();
  const projectId = activeDb?.app?.options?.projectId || 'unknown';
  const databaseId = activeDb?._databaseId?.database || '(default)';

  useEffect(() => {
    const colRef = collection(getActiveDb(), 'commentaryVersions');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
        setCommentaries(items);
        setLoadError('');
        setLoading(false);
      },
      (err) => {
        console.error('Error loading commentaryVersions:', err);
        setLoadError(err?.message || 'Failed to load commentaries.');
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const toggleStatus = async (item) => {
    const nextStatus = item.status === 'published' ? 'archived' : 'published';
    await updateDoc(doc(getActiveDb(), 'commentaryVersions', item.id), { status: nextStatus });
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Remove "${item.title}" from the commentary catalog?`)) return;
    await deleteDoc(doc(getActiveDb(), 'commentaryVersions', item.id));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bible Commentary Library</h1>
          <p className="text-gray-500 text-sm mt-1">
            Manage study Bible commentaries indexed per chapter •{' '}
            <span className="font-mono text-xs text-gray-600">
              {projectId} ({databaseId})
            </span>
          </p>
        </div>
        <button
          onClick={() => navigate('/admin/commentary-library/import')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#162533] hover:bg-[#1E2E3D] text-white text-xs font-bold transition-all shadow-sm"
        >
          <Plus size={16} />
          <span>Import Commentary EPUB</span>
        </button>
      </div>

      {loadError && (
        <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-700 text-sm">
          <AlertTriangle size={18} />
          <span>{loadError}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Loading commentaries...</div>
        ) : commentaries.length === 0 ? (
          <div className="p-12 text-center">
            <BookOpen className="mx-auto text-gray-300 mb-3" size={40} />
            <h3 className="text-base font-semibold text-gray-900">No commentaries imported yet</h3>
            <p className="text-sm text-gray-500 mt-1 mb-4">
              Import an EPUB study Bible to extract per-chapter study notes.
            </p>
            <button
              onClick={() => navigate('/admin/commentary-library/import')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#162533] text-white text-xs font-bold"
            >
              <Plus size={14} />
              <span>Import Commentary EPUB</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {commentaries.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-bold text-gray-900">{item.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        item.status === 'published'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {item.status || 'published'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {item.author} • {item.bookCount} books • {item.chapterCount} chapters •{' '}
                    {(item.noteCount || 0).toLocaleString()} study notes
                  </p>
                  <p className="text-[11px] text-gray-400 mt-0.5 font-mono">
                    ID: {item.commentaryId || item.id} (v{item.contentVersion || 1})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleStatus(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                  >
                    {item.status === 'published' ? (
                      <>
                        <Archive size={14} />
                        <span>Archive</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle size={14} />
                        <span>Publish</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-xl text-red-600 hover:bg-red-50"
                    title="Delete catalog entry"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
