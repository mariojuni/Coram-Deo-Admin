import React, { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { ref, uploadString } from 'firebase/storage';
import { getActiveDb, getActiveStorage } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { parseCommentaryEpub } from '../../utils/epubCommentaryParser';
import {
  UploadCloud,
  ArrowLeft,
  Loader2,
  CheckCircle,
  AlertTriangle,
  BookOpen,
  FileText,
  Sparkles,
} from 'lucide-react';

const UPLOAD_BATCH_SIZE = 25;

function slugify(value) {
  return (value || 'commentary')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function CommentaryImportFlow() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState(0);
  const [parseError, setParseError] = useState('');
  const [parsedData, setParsedData] = useState(null);

  const [commentaryId, setCommentaryId] = useState('macarthur-esv');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');

  const [previewPassageId, setPreviewPassageId] = useState('GEN.1');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');

  const onDrop = useCallback(async (acceptedFiles) => {
    const selected = acceptedFiles[0];
    if (!selected) return;

    setFile(selected);
    setParseError('');
    setUploadError('');
    setParsing(true);
    setParseProgress(0);

    try {
      const buffer = await selected.arrayBuffer();
      const suggestedId = slugify(selected.name.replace(/\.epub$/i, '').slice(0, 40));
      const result = await parseCommentaryEpub(buffer, {
        commentaryId: suggestedId || 'study-commentary',
        onProgress: setParseProgress,
      });

      if (result.metadata.noteCount === 0) {
        setParseError('No study notes (id="n...") were found in this EPUB.');
        setParsedData(null);
      } else {
        setParsedData(result);
        setCommentaryId(result.metadata.commentaryId);
        setTitle(result.metadata.title);
        setAuthor(result.metadata.author);

        const firstPassage = result.chapters['GEN.1']
          ? 'GEN.1'
          : Object.keys(result.chapters)[0];
        if (firstPassage) setPreviewPassageId(firstPassage);
      }
    } catch (err) {
      console.error('EPUB parse error:', err);
      setParseError(err.message || 'Failed to parse EPUB file.');
      setParsedData(null);
    } finally {
      setParsing(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/epub+zip': ['.epub'] },
    maxFiles: 1,
  });

  const availablePassages = useMemo(() => {
    if (!parsedData) return [];
    return Object.values(parsedData.chapters).sort((a, b) => {
      if (a.bookNumber !== b.bookNumber) return a.bookNumber - b.bookNumber;
      return a.chapter - b.chapter;
    });
  }, [parsedData]);

  const previewChapter = parsedData?.chapters?.[previewPassageId] || null;

  const handleImport = async () => {
    if (!parsedData || !commentaryId.trim()) return;
    const cleanId = slugify(commentaryId);
    setUploading(true);
    setUploadProgress(0);
    setUploadError('');

    try {
      const activeDb = getActiveDb();
      const activeStorage = getActiveStorage();
      const chapterEntries = Object.entries(parsedData.chapters);
      const total = chapterEntries.length;

      for (let i = 0; i < total; i += UPLOAD_BATCH_SIZE) {
        const batch = chapterEntries.slice(i, i + UPLOAD_BATCH_SIZE);
        await Promise.all(
          batch.map(async ([passageId, chapterObj]) => {
            const payload = { ...chapterObj, commentaryId: cleanId };
            const storagePath = `commentaries/${cleanId}/chapters/${passageId}.json`;
            const storageRef = ref(activeStorage, storagePath);
            await uploadString(storageRef, JSON.stringify(payload), 'raw', {
              contentType: 'application/json',
            });
          })
        );
        setUploadProgress(Math.round((Math.min(i + UPLOAD_BATCH_SIZE, total) / total) * 100));
      }

      const existingRef = doc(activeDb, 'commentaryVersions', cleanId);
      const existingSnap = await getDoc(existingRef);
      const prevVersion = existingSnap.exists() ? existingSnap.data().contentVersion || 1 : 0;

      await setDoc(existingRef, {
        commentaryId: cleanId,
        title: title.trim() || parsedData.metadata.title,
        author: author.trim() || parsedData.metadata.author,
        bookCount: parsedData.metadata.bookCount,
        chapterCount: parsedData.metadata.chapterCount,
        noteCount: parsedData.metadata.noteCount,
        storageBasePath: `commentaries/${cleanId}/chapters`,
        status: 'published',
        contentVersion: prevVersion + 1,
        importedBy: currentUser?.uid || null,
        updatedAt: serverTimestamp(),
        ...(existingSnap.exists() ? {} : { createdAt: serverTimestamp() }),
      });

      navigate('/admin/commentary-library');
    } catch (err) {
      console.error('Commentary upload failed:', err);
      setUploadError(err.message || 'Failed to upload commentary chapters.');
      setUploading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <button
        onClick={() => navigate('/admin/commentary-library')}
        className="flex items-center text-gray-500 hover:text-gray-900 mb-6 transition-colors text-sm font-medium"
      >
        <ArrowLeft size={16} className="mr-2" />
        Back to Commentary Library
      </button>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Import Study Bible Commentary (EPUB)</h1>
        <p className="text-sm text-gray-500 mt-1">
          Extracts and normalizes per-chapter study notes from an EPUB directly in your browser. •{' '}
          <span className="font-mono text-xs text-gray-600">
            {getActiveDb()?.app?.options?.projectId || 'unknown'} (
            {getActiveDb()?._databaseId?.database || '(default)'})
          </span>
        </p>
      </div>

      {!parsedData && (
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors ${
              isDragActive
                ? 'border-[#2C4A60] bg-slate-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <input {...getInputProps()} />
            {parsing ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="animate-spin text-[#162533]" size={36} />
                <p className="text-sm font-semibold text-gray-800">
                  Parsing EPUB study notes... {parseProgress}%
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <UploadCloud className="text-gray-400" size={44} />
                <p className="text-base font-semibold text-gray-800">
                  {isDragActive ? 'Drop EPUB file here' : 'Drag & drop a Study Bible .epub file here'}
                </p>
                <p className="text-xs text-gray-500">
                  Only study notes (book + chapter) are extracted; scripture text is excluded.
                </p>
              </div>
            )}
          </div>

          {parseError && (
            <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-700 text-sm">
              <AlertTriangle size={18} />
              <span>{parseError}</span>
            </div>
          )}
        </div>
      )}

      {parsedData && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
                  <CheckCircle size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">EPUB Normalized Successfully</h2>
                  <p className="text-xs text-gray-500">{file?.name}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setParsedData(null);
                  setFile(null);
                }}
                disabled={uploading}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800"
              >
                Choose another file
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                  <BookOpen size={14} />
                  <span>Books Covered</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">{parsedData.metadata.bookCount}</p>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                  <FileText size={14} />
                  <span>Chapters Indexed</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">{parsedData.metadata.chapterCount}</p>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                  <Sparkles size={14} />
                  <span>Study Notes Extracted</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">
                  {parsedData.metadata.noteCount.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Commentary ID (slug)
                </label>
                <input
                  type="text"
                  value={commentaryId}
                  onChange={(e) => setCommentaryId(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Author</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
            </div>

            {uploadError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                {uploadError}
              </div>
            )}

            {uploading && (
              <div className="mb-4">
                <div className="flex justify-between text-xs font-semibold text-gray-700 mb-1">
                  <span>Uploading per-chapter JSON files to Firebase Storage...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-[#162533] h-2 rounded-full transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={handleImport}
                disabled={uploading || !commentaryId.trim()}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#162533] hover:bg-[#1E2E3D] text-white text-sm font-bold disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <Loader2 className="animate-spin" size={16} />
                    <span>Importing ({uploadProgress}%)</span>
                  </>
                ) : (
                  <span>Publish {parsedData.metadata.chapterCount} Chapters</span>
                )}
              </button>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">Per-Chapter Preview</h3>
                <p className="text-xs text-gray-500">
                  Verify normalized notes before publishing to your app.
                </p>
              </div>
              <select
                value={previewPassageId}
                onChange={(e) => setPreviewPassageId(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white"
              >
                {availablePassages.map((ch) => (
                  <option key={ch.passageId} value={ch.passageId}>
                    {ch.bookName} {ch.chapter} ({ch.notes.length} notes)
                  </option>
                ))}
              </select>
            </div>

            {previewChapter ? (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                {previewChapter.notes.map((note) => (
                  <div
                    key={note.id}
                    className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-sm"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#162533] text-white text-xs font-bold mb-2">
                      {note.ref}
                    </span>
                    <div
                      className="text-gray-700 leading-relaxed [&_span.xref]:text-blue-600 [&_span.xref]:font-medium"
                      dangerouslySetInnerHTML={{ __html: note.bodyHtml }}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No notes in this chapter.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
