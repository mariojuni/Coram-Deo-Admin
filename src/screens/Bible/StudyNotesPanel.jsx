import React from 'react';
import { BookOpen, Loader2 } from 'lucide-react';

function isNoteSelected(note, selectedVerses) {
  if (!selectedVerses || selectedVerses.length === 0) return false;
  return selectedVerses.some((v) => {
    const verseNum = parseInt(v, 10);
    if (Number.isNaN(verseNum)) return false;
    const endV = note.endChapter === note.startChapter ? note.endVerse : 999;
    return verseNum >= note.startVerse && verseNum <= endV;
  });
}

const StudyNotesPanel = ({
  commentaries = [],
  activeCommentaryId,
  onSelectCommentary,
  chapterData,
  loading,
  selectedVerses = [],
  bookName,
  chapter,
  onNavigatePassage,
}) => {
  const handleBodyClick = (e) => {
    const xref = e.target.closest('.xref');
    if (xref && onNavigatePassage) {
      const refStr = xref.getAttribute('data-ref'); // e.g. PSA.90.2
      if (!refStr) return;
      const [bookId, ch] = refStr.split('.');
      if (bookId && ch) {
        onNavigatePassage(bookId, ch);
      }
    }
  };

  const notes = chapterData?.notes || [];

  return (
    <div style={{ padding: '16px 18px 24px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '16px',
          paddingBottom: '12px',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--primary)' }}>
            Study Notes
          </div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: '2px 0 0' }}>
            {bookName} {chapter}
          </h2>
        </div>

        {commentaries.length > 1 && (
          <select
            value={activeCommentaryId || ''}
            onChange={(e) => onSelectCommentary?.(e.target.value)}
            style={{
              padding: '6px 10px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {commentaries.map((c) => (
              <option key={c.id} value={c.commentaryId || c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '40px 0', color: 'var(--text-secondary)', fontSize: '14px' }}>
          <Loader2 size={18} className="animate-spin" />
          <span>Loading study notes...</span>
        </div>
      ) : commentaries.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-secondary)', fontSize: '14px' }}>
          <BookOpen size={28} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
          <div>No published commentaries available yet.</div>
        </div>
      ) : notes.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-secondary)', fontSize: '14px' }}>
          <BookOpen size={28} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
          <div>No study notes for {bookName} {chapter}.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} onClick={handleBodyClick}>
          {notes.map((note) => {
            const highlighted = isNoteSelected(note, selectedVerses);
            return (
              <article
                key={note.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: '14px',
                  background: highlighted ? 'rgba(59, 130, 246, 0.08)' : 'var(--surface)',
                  border: highlighted ? '1px solid var(--primary)' : '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    background: 'var(--primary)',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 700,
                    marginBottom: '8px',
                  }}
                >
                  {note.ref}
                </span>
                <div
                  className="study-note-body"
                  style={{
                    fontSize: '14px',
                    lineHeight: 1.65,
                    color: 'var(--text-primary)',
                  }}
                  dangerouslySetInnerHTML={{ __html: note.bodyHtml }}
                />
              </article>
            );
          })}
        </div>
      )}

      <style>{`
        .study-note-body .xref {
          color: var(--primary);
          font-weight: 600;
          cursor: pointer;
          text-decoration: underline;
          text-decoration-style: dotted;
          text-underline-offset: 2px;
        }
      `}</style>
    </div>
  );
};

export default StudyNotesPanel;
