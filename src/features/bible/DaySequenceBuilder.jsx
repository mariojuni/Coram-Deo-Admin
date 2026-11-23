import React, { useState } from 'react';
import { 
  BookOpen, FileText, Plus, Trash2, ArrowUp, ArrowDown, 
  Clock, BookmarkPlus, AlertCircle, Sparkles, Layers, Wand2 
} from 'lucide-react';
import { BIBLE_BOOKS, BIBLE_BOOKS_BY_ID, parseScriptureReference } from '../../constants/bibleCanon';

export default function DaySequenceBuilder({ day, onChange, planType = 'devotional', planAuthor = '' }) {
  const items = day.items || [];
  const [quickScriptureInput, setQuickScriptureInput] = useState('');
  const [quickError, setQuickError] = useState('');

  const updateItems = (newItems) => {
    onChange({
      ...day,
      items: newItems
    });
  };

  const handleMoveUp = (index) => {
    if (index === 0) return;
    const newItems = [...items];
    const temp = newItems[index - 1];
    newItems[index - 1] = newItems[index];
    newItems[index] = temp;
    updateItems(newItems);
  };

  const handleMoveDown = (index) => {
    if (index === items.length - 1) return;
    const newItems = [...items];
    const temp = newItems[index + 1];
    newItems[index + 1] = newItems[index];
    newItems[index] = temp;
    updateItems(newItems);
  };

  const handleDeleteItem = (index) => {
    updateItems(items.filter((_, idx) => idx !== index));
  };

  const handleAddScripture = () => {
    const defaultBook = BIBLE_BOOKS[0]; // Genesis
    const newPassage = {
      id: `scr_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type: 'scripture',
      bookId: defaultBook.id,
      bookName: defaultBook.name,
      chapter: 1,
      endChapter: 1,
      startVerse: null,
      endVerse: null,
      display: `${defaultBook.name} 1`,
      usfmRange: `${defaultBook.id}.1-${defaultBook.id}.1`
    };
    updateItems([...items, newPassage]);
  };

  const handleAddDevotional = () => {
    const newDevotional = {
      id: `dev_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type: 'devotional',
      title: day.title || 'Daily Meditation',
      content: '',
      author: planAuthor || '',
      estimatedMinutes: 3
    };
    updateItems([...items, newDevotional]);
  };

  // Quick Preset Pattern: Scripture -> Devotional -> Scripture
  const handleApplyScriptureDevoScripturePattern = () => {
    const openingScr = {
      id: `scr_${Date.now()}_open`,
      type: 'scripture',
      bookId: 'PSA',
      bookName: 'Psalms',
      chapter: 23,
      endChapter: 23,
      startVerse: null,
      endVerse: null,
      display: 'Psalms 23',
      usfmRange: 'PSA.23-PSA.23'
    };
    const devo = {
      id: `dev_${Date.now()}_med`,
      type: 'devotional',
      title: day.title || 'Walking in His Presence',
      content: '',
      author: planAuthor || '',
      estimatedMinutes: 3
    };
    const closingScr = {
      id: `scr_${Date.now()}_close`,
      type: 'scripture',
      bookId: 'ROM',
      bookName: 'Romans',
      chapter: 8,
      endChapter: 8,
      startVerse: 31,
      endVerse: 39,
      display: 'Romans 8:31-39',
      usfmRange: 'ROM.8.31-ROM.8.39'
    };

    updateItems([...items, openingScr, devo, closingScr]);
  };

  const handleQuickAddScripture = () => {
    setQuickError('');
    if (!quickScriptureInput.trim()) return;

    const parsed = parseScriptureReference(quickScriptureInput);
    if (parsed.length === 0) {
      setQuickError('Could not recognize Bible books or chapters.');
      return;
    }

    updateItems([...items, ...parsed]);
    setQuickScriptureInput('');
  };

  const handleUpdateScripture = (index, updates) => {
    const current = items[index];
    const book = BIBLE_BOOKS_BY_ID[updates.bookId || current.bookId] || BIBLE_BOOKS[0];
    
    let chapter = updates.chapter !== undefined ? updates.chapter : (current.chapter || 1);
    let endChapter = updates.endChapter !== undefined ? updates.endChapter : (current.endChapter || chapter);
    let startVerse = updates.startVerse !== undefined ? updates.startVerse : current.startVerse;
    let endVerse = updates.endVerse !== undefined ? updates.endVerse : current.endVerse;

    chapter = Math.min(Math.max(1, parseInt(chapter, 10) || 1), book.chapters);
    endChapter = Math.min(Math.max(chapter, parseInt(endChapter, 10) || chapter), book.chapters);

    let display = `${book.name} ${chapter}`;
    if (startVerse != null) {
      display += `:${startVerse}`;
      if (endVerse != null && endVerse !== startVerse) {
        display += `-${endVerse}`;
      }
    } else if (endChapter > chapter) {
      display += `–${endChapter}`;
    }

    const updatedItem = {
      ...current,
      ...updates,
      bookId: book.id,
      bookName: book.name,
      chapter,
      endChapter,
      startVerse,
      endVerse,
      display,
      usfmRange: startVerse != null
        ? `${book.id}.${chapter}.${startVerse}-${book.id}.${endChapter}.${endVerse || startVerse}`
        : `${book.id}.${chapter}-${book.id}.${endChapter}`
    };

    const newItems = [...items];
    newItems[index] = updatedItem;
    updateItems(newItems);
  };

  const handleUpdateDevotional = (index, updates) => {
    const current = items[index];
    let est = updates.estimatedMinutes !== undefined ? updates.estimatedMinutes : current.estimatedMinutes;
    if (updates.content !== undefined) {
      const words = updates.content.trim() ? updates.content.trim().split(/\s+/).length : 0;
      est = Math.max(1, Math.ceil(words / 150));
    }
    const updatedItem = { ...current, ...updates, estimatedMinutes: est };
    const newItems = [...items];
    newItems[index] = updatedItem;
    updateItems(newItems);
  };

  return (
    <div className="space-y-4">
      {/* Quick Add Bar & Sequence Flow Helper */}
      <div className="p-3 bg-slate-50/90 border border-slate-200/90 rounded-2xl space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <BookmarkPlus size={14} className="text-[#2C4A60]" />
            Quick Scripture Entry
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyScriptureDevoScripturePattern}
              className="text-[11px] font-semibold text-[#2C4A60] hover:text-[#162533] bg-white px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors flex items-center gap-1 shadow-2xs"
              title="Adds: 1. Opening Scripture -> 2. Devotional Reflection -> 3. Closing Scripture"
            >
              <Wand2 size={12} />
              + Pattern: Scripture → Reflection → Scripture
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={quickScriptureInput}
            onChange={(e) => setQuickScriptureInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleQuickAddScripture())}
            placeholder="Type or paste references like 'Psalm 23; Romans 8:31-39' to add as steps..."
            className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-slate-800 placeholder-slate-400"
          />
          <button
            type="button"
            onClick={handleQuickAddScripture}
            className="px-3.5 py-1.5 bg-[#162533] text-white text-xs font-semibold rounded-xl hover:bg-[#1E2E3D] shrink-0 transition-colors shadow-2xs"
          >
            Add to Sequence
          </button>
        </div>

        {quickError && (
          <p className="text-xs text-rose-600 flex items-center gap-1 font-medium">
            <AlertCircle size={13} className="shrink-0" />
            {quickError}
          </p>
        )}
      </div>

      {/* Sequential Reading Flow */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Layers size={14} className="text-[#2C4A60]" />
            Reading Flow & Sequence ({items.length} {items.length === 1 ? 'Step' : 'Steps'})
          </span>
          <span className="text-[11px] text-slate-400">
            Rendered in the mobile app in this exact step-by-step order
          </span>
        </div>

        {items.length === 0 ? (
          <div className="py-8 px-4 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 text-center space-y-3">
            <p className="text-xs text-slate-500">
              No reading steps added to this day yet. Add scripture passages and devotional reflections in any custom sequence.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleAddScripture}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-slate-700 hover:text-slate-900 border border-slate-200 rounded-xl text-xs font-semibold shadow-2xs hover:bg-slate-50 transition-colors"
              >
                <Plus size={13} className="text-[#2C4A60]" />
                Add Scripture Reading
              </button>
              <button
                type="button"
                onClick={handleAddDevotional}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-slate-700 hover:text-slate-900 border border-slate-200 rounded-xl text-xs font-semibold shadow-2xs hover:bg-slate-50 transition-colors"
              >
                <Plus size={13} className="text-amber-700" />
                Add Devotional Reflection
              </button>
              <button
                type="button"
                onClick={handleApplyScriptureDevoScripturePattern}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-800 border border-amber-200/80 rounded-xl text-xs font-semibold hover:bg-amber-100 transition-colors"
              >
                <Wand2 size={13} />
                Load Scripture → Devotional → Scripture
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => {
              const isScripture = item.type === 'scripture';
              const isDevotional = item.type === 'devotional';

              return (
                <div
                  key={item.id || idx}
                  className="p-3.5 bg-white border border-slate-200 rounded-2xl space-y-3 shadow-2xs hover:border-slate-300 transition-colors"
                >
                  {/* Step Card Header */}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#162533] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>

                      {isScripture ? (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold bg-blue-50 text-[#162533] border border-blue-200/60">
                            <BookOpen size={12} className="text-[#2C4A60]" />
                            Scripture Reading
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            {item.display}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200/70">
                            <FileText size={12} className="text-amber-700" />
                            Devotional Reflection
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            {item.title || 'Untitled Meditation'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Step Action Buttons */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveUp(idx)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-20 rounded transition-colors"
                        title="Move Up in sequence"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveDown(idx)}
                        disabled={idx === items.length - 1}
                        className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-20 rounded transition-colors"
                        title="Move Down in sequence"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors ml-1"
                        title="Delete this step"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Step Card Content Editor */}
                  {isScripture && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      {/* Book Selector */}
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          Book
                        </label>
                        <select
                          value={item.bookId}
                          onChange={(e) => handleUpdateScripture(idx, { bookId: e.target.value })}
                          className="w-full text-xs px-2.5 py-1.5 bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] font-medium text-slate-800"
                        >
                          <optgroup label="Old Testament">
                            {BIBLE_BOOKS.filter(b => b.testament === 'OT').map(b => (
                              <option key={b.id} value={b.id}>
                                {b.name} ({b.id})
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="New Testament">
                            {BIBLE_BOOKS.filter(b => b.testament === 'NT').map(b => (
                              <option key={b.id} value={b.id}>
                                {b.name} ({b.id})
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      {/* Chapter Range */}
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          Chapters
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={item.chapter || 1}
                            onChange={(e) => handleUpdateScripture(idx, { 
                              chapter: parseInt(e.target.value, 10),
                              endChapter: Math.max(parseInt(e.target.value, 10), item.endChapter || parseInt(e.target.value, 10))
                            })}
                            className="w-full text-xs px-2 py-1.5 bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-slate-800"
                          >
                            {Array.from({ length: (BIBLE_BOOKS_BY_ID[item.bookId]?.chapters || 50) }, (_, i) => i + 1).map(ch => (
                              <option key={ch} value={ch}>Ch {ch}</option>
                            ))}
                          </select>
                          <span className="text-slate-400 text-xs">to</span>
                          <select
                            value={item.endChapter || item.chapter || 1}
                            onChange={(e) => handleUpdateScripture(idx, { endChapter: parseInt(e.target.value, 10) })}
                            className="w-full text-xs px-2 py-1.5 bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-slate-800"
                          >
                            {Array.from({ 
                              length: Math.max(1, (BIBLE_BOOKS_BY_ID[item.bookId]?.chapters || 50) - (item.chapter || 1) + 1) 
                            }, (_, i) => (item.chapter || 1) + i).map(ch => (
                              <option key={ch} value={ch}>Ch {ch}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Verses */}
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Verses
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              if (item.startVerse != null) {
                                handleUpdateScripture(idx, { startVerse: null, endVerse: null });
                              } else {
                                handleUpdateScripture(idx, { startVerse: 1, endVerse: 1 });
                              }
                            }}
                            className="text-[10px] text-[#2C4A60] font-bold hover:underline"
                          >
                            {item.startVerse != null ? 'Clear (Whole Ch)' : 'Pick Verses'}
                          </button>
                        </div>
                        {item.startVerse != null ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="1"
                              placeholder="Start"
                              value={item.startVerse || ''}
                              onChange={(e) => handleUpdateScripture(idx, { startVerse: parseInt(e.target.value, 10) || 1 })}
                              className="w-full text-xs px-2 py-1.5 bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60]"
                            />
                            <span className="text-slate-400 text-xs">-</span>
                            <input
                              type="number"
                              min={item.startVerse || 1}
                              placeholder="End"
                              value={item.endVerse || ''}
                              onChange={(e) => handleUpdateScripture(idx, { endVerse: parseInt(e.target.value, 10) || item.startVerse })}
                              className="w-full text-xs px-2 py-1.5 bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60]"
                            />
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 py-1.5 px-2 bg-slate-50/70 rounded-xl border border-dashed border-slate-200 text-center font-medium">
                            Whole Chapter(s)
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {isDevotional && (
                    <div className="space-y-3 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            Devotional Title
                          </label>
                          <input
                            type="text"
                            value={item.title || ''}
                            onChange={(e) => handleUpdateDevotional(idx, { title: e.target.value })}
                            placeholder="e.g. Walking by Faith"
                            className="w-full px-3 py-1.5 text-xs bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] font-semibold text-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            Author / Speaker
                          </label>
                          <input
                            type="text"
                            value={item.author || ''}
                            onChange={(e) => handleUpdateDevotional(idx, { author: e.target.value })}
                            placeholder="e.g. R.C. Sproul, Pastor John Doe"
                            className="w-full px-3 py-1.5 text-xs bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-slate-800"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Reflection / Meditation Content
                          </label>
                          <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                            <Clock size={11} />
                            {item.content?.trim() ? item.content.trim().split(/\s+/).length : 0} words • ~{item.estimatedMinutes || 1} min read
                          </span>
                        </div>
                        <textarea
                          rows="6"
                          value={item.content || ''}
                          onChange={(e) => handleUpdateDevotional(idx, { content: e.target.value })}
                          placeholder="Enter theological reflection, pastoral commentary, or study notes..."
                          className="w-full px-3.5 py-2 text-xs bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] resize-y leading-relaxed text-slate-800 font-sans"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add Step Action Bar */}
        <div className="pt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAddScripture}
            className="flex-1 py-2 px-3 border border-dashed border-slate-300 hover:border-slate-400 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus size={14} className="text-[#2C4A60]" />
            + Add Scripture Reading Step
          </button>
          <button
            type="button"
            onClick={handleAddDevotional}
            className="flex-1 py-2 px-3 border border-dashed border-amber-300 hover:border-amber-400 rounded-xl text-xs font-semibold text-amber-800 hover:bg-amber-50/50 flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus size={14} className="text-amber-700" />
            + Add Devotional Reflection Step
          </button>
        </div>
      </div>
    </div>
  );
}
