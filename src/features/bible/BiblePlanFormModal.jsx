import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  X, FileText, Check, Plus, Trash2, Calendar, BookOpen, 
  Settings, ChevronLeft, ChevronRight, Search, Upload, 
  ListOrdered, Sparkles, Layers, BookMarked, Info, AlertCircle
} from 'lucide-react';
import { collection, doc, setDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../../firebase';
import ModernDropdown from '../../components/ui/ModernDropdown';
import ModernDatePicker from '../../components/ui/ModernDatePicker';
import DaySequenceBuilder from './DaySequenceBuilder';
import { parseScriptureReference } from '../../constants/bibleCanon';
import Modal from '../../components/ui/Modal';

// Pre-built sample for 7-day Devotional (clean without emojis)
const SAMPLE_DEVOTIONAL_DAYS = [
  {
    dayNumber: 1,
    title: "The Call to Holiness",
    items: [
      {
        id: "dev_1",
        type: "devotional",
        title: "The Call to Holiness",
        author: "R.C. Sproul",
        content: "Holiness is not an option for the Christian. It is the primary calling of God on our lives. God commands us, 'Be holy, for I am holy.' This is not a suggestion for super-spiritual believers; it is the universal standard for every child of God.",
        estimatedMinutes: 3
      },
      {
        id: "scr_1",
        type: "scripture",
        bookId: "1PE",
        bookName: "1 Peter",
        chapter: 1,
        endChapter: 1,
        startVerse: 15,
        endVerse: 16,
        display: "1 Peter 1:15-16",
        usfmRange: "1PE.1.15-1PE.1.16"
      }
    ]
  },
  {
    dayNumber: 2,
    title: "The God Who Sanctifies",
    items: [
      {
        id: "dev_2",
        type: "devotional",
        title: "The God Who Sanctifies",
        author: "R.C. Sproul",
        content: "We cannot make ourselves holy by our own strength. Sanctification is the work of God's free grace, whereby we are renewed in the whole person after the image of God, and are enabled more and more to die unto sin and live unto righteousness.",
        estimatedMinutes: 3
      },
      {
        id: "scr_2",
        type: "scripture",
        bookId: "1TH",
        bookName: "1 Thessalonians",
        chapter: 5,
        endChapter: 5,
        startVerse: 23,
        endVerse: 24,
        display: "1 Thessalonians 5:23-24",
        usfmRange: "1TH.5.23-1TH.5.24"
      }
    ]
  },
  {
    dayNumber: 3,
    title: "The Priority of Love",
    items: [
      {
        id: "dev_3",
        type: "devotional",
        title: "The Priority of Love",
        author: "R.C. Sproul",
        content: "The chief virtue of the Christian life is love. Paul tells us so in his writings to the Galatians. Love is the first fruit of the Spirit. It is impossible to love God with all your heart and to hate your neighbor.",
        estimatedMinutes: 4
      },
      {
        id: "scr_3_1",
        type: "scripture",
        bookId: "GAL",
        bookName: "Galatians",
        chapter: 5,
        endChapter: 5,
        startVerse: 22,
        endVerse: 23,
        display: "Galatians 5:22-23",
        usfmRange: "GAL.5.22-GAL.5.23"
      },
      {
        id: "scr_3_2",
        type: "scripture",
        bookId: "1JN",
        bookName: "1 John",
        chapter: 4,
        endChapter: 4,
        startVerse: 7,
        endVerse: 11,
        display: "1 John 4:7-11",
        usfmRange: "1JN.4.7-1JN.4.11"
      }
    ]
  }
];

export function parseScheduleOutlineText(rawText) {
  if (!rawText) return [];
  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const parsedDays = [];

  lines.forEach((line, index) => {
    let dayNum = index + 1;
    let dayTitle = '';
    let passagePart = line;

    // Check for explicit "Day X" or "X." or "X:" prefix
    const dayPrefixMatch = line.match(/^(?:Day\s+)?(\d+)[\.\:\-\s]\s*(.*)$/i);
    if (dayPrefixMatch) {
      dayNum = parseInt(dayPrefixMatch[1], 10) || (index + 1);
      passagePart = dayPrefixMatch[2].trim();
    }

    // Check for title separator: pipe ("|") or spaced hyphen (" - ")
    if (passagePart.includes('|')) {
      const parts = passagePart.split('|');
      passagePart = parts[0].trim();
      dayTitle = parts.slice(1).join('|').trim();
    } else if (passagePart.includes(' - ')) {
      const parts = passagePart.split(' - ');
      const parsedA = parseScriptureReference(parts[0]);
      if (parsedA.length > 0) {
        passagePart = parts[0].trim();
        dayTitle = parts.slice(1).join(' - ').trim();
      }
    }

    const scriptures = parseScriptureReference(passagePart);
    if (!dayTitle) {
      if (scriptures.length > 0) {
        dayTitle = scriptures.map(s => s.display).join('; ');
      } else {
        dayTitle = `Day ${dayNum}`;
      }
    }

    parsedDays.push({
      dayNumber: dayNum,
      title: dayTitle,
      items: scriptures
    });
  });

  return parsedDays.map((d, i) => ({
    ...d,
    dayNumber: i + 1,
    title: d.title || `Day ${i + 1}`
  }));
}

export default function BiblePlanFormModal({ isOpen, onClose, plan = null }) {
  const { userProfile, activeChurchId } = useAuth();
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'curriculum'
  
  const [formData, setFormData] = useState({
    title: '',
    subtitle: '',
    author: '',
    coverImageUrl: '',
    description: '',
    type: 'devotional', // 'devotional' | 'bible_reading'
    durationDays: 7,
    startDate: '',
    endDate: '',
    status: 'draft',
    days: []
  });

  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [dayFilterQuery, setDayFilterQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [templateLoaded, setTemplateLoaded] = useState(false);

  // Outline Parser Drawer / Modal State
  const [isOutlineModalOpen, setIsOutlineModalOpen] = useState(false);
  const [outlineRawText, setOutlineRawText] = useState('');
  const [outlineError, setOutlineError] = useState('');

  useEffect(() => {
    if (plan) {
      setFormData({
        title: plan.title || '',
        subtitle: plan.subtitle || '',
        author: plan.author || '',
        coverImageUrl: plan.coverImageUrl || '',
        description: plan.description || '',
        type: plan.type || (plan.days?.some(d => d.items?.some(it => it.type === 'devotional')) ? 'devotional' : 'bible_reading'),
        durationDays: plan.durationDays || plan.days?.length || 7,
        startDate: plan.startDate || '',
        endDate: plan.endDate || '',
        status: plan.status || 'draft',
        days: plan.days && plan.days.length > 0 ? plan.days : (
          plan.readings ? plan.readings.map(r => ({
            dayNumber: r.day,
            title: `Day ${r.day}`,
            items: parseScriptureReference(r.passage || '')
          })) : []
        )
      });
      setActiveDayIndex(0);
      setActiveTab('overview');
    } else {
      // Default new 7-day plan
      const defaultDays = Array.from({ length: 7 }, (_, i) => ({
        dayNumber: i + 1,
        title: `Day ${i + 1}`,
        items: []
      }));

      setFormData({
        title: '',
        subtitle: '',
        author: '',
        coverImageUrl: '',
        description: '',
        type: 'devotional',
        durationDays: 7,
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        status: 'draft',
        days: defaultDays
      });
      setActiveDayIndex(0);
      setActiveTab('overview');
    }
    setError('');
    setDayFilterQuery('');
  }, [plan, isOpen]);

  if (!isOpen) return null;

  const calculateEndDate = (startStr, durationDays) => {
    if (!startStr || !durationDays) return '';
    const date = new Date(startStr);
    date.setDate(date.getDate() + parseInt(durationDays, 10) - 1);
    return date.toISOString().split('T')[0];
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };

      if (name === 'startDate' && updated.durationDays) {
        updated.endDate = calculateEndDate(value, updated.durationDays);
      } else if (name === 'durationDays' && updated.startDate) {
        updated.endDate = calculateEndDate(updated.startDate, value);

        // Adjust days array length if duration changes
        const num = parseInt(value, 10) || 1;
        const currentDays = [...(prev.days || [])];
        if (num > currentDays.length) {
          for (let i = currentDays.length; i < num; i++) {
            currentDays.push({
              dayNumber: i + 1,
              title: `Day ${i + 1}`,
              items: []
            });
          }
        } else if (num < currentDays.length) {
          currentDays.splice(num);
        }
        updated.days = currentDays;
      }

      return updated;
    });
  };

  const handleDayChange = (updatedDay) => {
    setFormData(prev => {
      const updatedDays = [...prev.days];
      updatedDays[activeDayIndex] = updatedDay;
      return { ...prev, days: updatedDays };
    });
  };

  const handleAddDay = () => {
    setFormData(prev => {
      const nextDayNum = prev.days.length + 1;
      const newDay = {
        dayNumber: nextDayNum,
        title: `Day ${nextDayNum}`,
        items: []
      };
      return {
        ...prev,
        durationDays: nextDayNum,
        endDate: calculateEndDate(prev.startDate, nextDayNum),
        days: [...prev.days, newDay]
      };
    });
    setActiveDayIndex(formData.days.length);
  };

  const handleRemoveDay = (idx) => {
    if (formData.days.length <= 1) return;
    setFormData(prev => {
      const remaining = prev.days.filter((_, i) => i !== idx).map((d, i) => ({
        ...d,
        dayNumber: i + 1
      }));
      return {
        ...prev,
        durationDays: remaining.length,
        endDate: calculateEndDate(prev.startDate, remaining.length),
        days: remaining
      };
    });
    setActiveDayIndex(Math.max(0, activeDayIndex - 1));
  };

  const handleLoadSampleDevotional = () => {
    setFormData(prev => ({
      ...prev,
      title: "Growing in Holiness",
      subtitle: "A 7-Day Devotional Journey by R.C. Sproul",
      author: "R.C. Sproul",
      description: "Discover what it means to be holy as God is holy through this structured 7-day devotional reflection and scripture reading track.",
      type: "devotional",
      durationDays: SAMPLE_DEVOTIONAL_DAYS.length,
      days: SAMPLE_DEVOTIONAL_DAYS,
      endDate: calculateEndDate(prev.startDate, SAMPLE_DEVOTIONAL_DAYS.length)
    }));
    setActiveDayIndex(0);
    setTemplateLoaded(true);
    setTimeout(() => setTemplateLoaded(false), 2000);
  };

  // Schedule Text Parser Handler
  const handleApplyOutline = (mode = 'replace') => {
    setOutlineError('');
    if (!outlineRawText.trim()) {
      setOutlineError('Please paste outline text lines to generate days.');
      return;
    }

    const parsed = parseScheduleOutlineText(outlineRawText);
    if (parsed.length === 0) {
      setOutlineError('Could not identify valid scripture lines from the outline.');
      return;
    }

    setFormData(prev => {
      let finalDays = [];
      if (mode === 'append') {
        const offset = prev.days.length;
        const renumbered = parsed.map((d, i) => ({
          ...d,
          dayNumber: offset + i + 1
        }));
        finalDays = [...prev.days, ...renumbered];
      } else {
        finalDays = parsed;
      }

      return {
        ...prev,
        days: finalDays,
        durationDays: finalDays.length,
        endDate: calculateEndDate(prev.startDate, finalDays.length)
      };
    });

    setIsOutlineModalOpen(false);
    setOutlineRawText('');
    setActiveDayIndex(0);
    setActiveTab('curriculum');
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        if (Array.isArray(json)) {
          const converted = json.map(item => ({
            dayNumber: item.day,
            title: `Day ${item.day}`,
            items: parseScriptureReference(item.passage || '')
          }));
          setFormData(prev => ({
            ...prev,
            days: converted,
            durationDays: converted.length,
            endDate: calculateEndDate(prev.startDate, converted.length)
          }));
          alert(`Successfully loaded ${converted.length} days!`);
        } else if (json.days && Array.isArray(json.days)) {
          setFormData(prev => ({
            ...prev,
            title: json.title || prev.title,
            author: json.author || prev.author,
            type: json.type || prev.type,
            durationDays: json.days.length,
            days: json.days,
            endDate: calculateEndDate(prev.startDate, json.days.length)
          }));
          alert(`Successfully loaded ${json.days.length} structured days!`);
        } else {
          setError("Invalid JSON format.");
        }
      } catch (err) {
        setError("Error parsing JSON file.");
        console.error(err);
      }
    };
    reader.readAsText(file);
    e.target.value = null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const planId = plan ? plan.id : `plan_${Date.now()}`;
      const planRef = doc(db, 'plans', planId);
      const legacyRef = doc(db, 'bible_plans', planId);

      const daysSummary = (formData.days || []).map(d => ({
        dayNumber: d.dayNumber,
        title: d.title || `Day ${d.dayNumber}`,
        itemCount: d.items?.length || 0,
        hasDevotional: d.items?.some(it => it.type === 'devotional') || false,
        passages: d.items?.filter(it => it.type === 'scripture').map(it => it.display) || []
      }));

      const legacyReadings = (formData.days || []).map(d => ({
        day: d.dayNumber,
        passage: d.items?.filter(it => it.type === 'scripture').map(it => it.display).join('; ') || ''
      }));

      const effectiveChurchId = (activeChurchId && activeChurchId !== 'system')
        ? activeChurchId
        : (plan?.churchId || userProfile?.churchId || null);

      const planMasterDoc = {
        id: planId,
        title: formData.title,
        subtitle: formData.subtitle || '',
        author: formData.author || '',
        coverImageUrl: formData.coverImageUrl || '',
        description: formData.description || '',
        type: formData.type || 'devotional',
        durationDays: parseInt(formData.durationDays, 10) || formData.days.length,
        startDate: formData.startDate || '',
        endDate: formData.endDate || '',
        status: formData.status || 'draft',
        isFeaturedGlobal: effectiveChurchId ? false : true,
        daysSummary,
        readings: legacyReadings,
        updatedAt: serverTimestamp(),
      };

      if (effectiveChurchId) {
        planMasterDoc.churchId = effectiveChurchId;
      }

      if (!plan) {
        planMasterDoc.createdAt = serverTimestamp();
      }

      // 1. Write to Global /plans master doc
      await setDoc(planRef, planMasterDoc, { merge: true });

      // 2. Write to subcollection /plans/{planId}/days/{dayNumber}
      const batch = writeBatch(db);
      for (const day of formData.days) {
        const dayRef = doc(db, 'plans', planId, 'days', String(day.dayNumber));
        batch.set(dayRef, {
          dayNumber: day.dayNumber,
          title: day.title || `Day ${day.dayNumber}`,
          items: day.items || [],
          updatedAt: serverTimestamp()
        }, { merge: true });
      }
      await batch.commit();

      // 3. Dual-write to root /bible_plans for backwards compatibility
      try {
        await setDoc(legacyRef, planMasterDoc, { merge: true });
      } catch (legacyErr) {
        console.warn("Dual-write to legacy /bible_plans skipped:", legacyErr?.message || legacyErr);
      }

      onClose();
    } catch (err) {
      console.error(err);
      setError('Failed to save Plan: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const activeDay = formData.days[activeDayIndex] || { dayNumber: 1, title: 'Day 1', items: [] };

  const filteredDays = formData.days.filter((d) => {
    if (!dayFilterQuery.trim()) return true;
    const q = dayFilterQuery.toLowerCase();
    const titleMatch = (d.title || '').toLowerCase().includes(q);
    const dayMatch = `day ${d.dayNumber}`.includes(q);
    const passageMatch = d.items?.some(it => (it.display || '').toLowerCase().includes(q));
    return titleMatch || dayMatch || passageMatch;
  });

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={plan ? 'Edit Spiritual Plan' : 'Create Spiritual Growth & Devotional Plan'}
        subtitle="Global Plan Catalog"
        icon={BookOpen}
        maxWidth="5xl"
        headerActions={
          <div className="flex items-center gap-2">
            {!plan && (
              <button
                type="button"
                onClick={handleLoadSampleDevotional}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/70 rounded-xl text-xs font-semibold transition-colors"
              >
                {templateLoaded ? <><Check size={13} /> Sample Loaded</> : <><FileText size={13} /> Load Sample</>}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOutlineModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-colors"
            >
              <ListOrdered size={13} className="text-[#2C4A60]" />
              Paste Schedule
            </button>
          </div>
        }
        footer={
          <div className="flex items-center justify-between w-full">
            <div>
              {activeTab === 'curriculum' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 shadow-2xs"
                >
                  <ChevronLeft size={14} />
                  Plan Details
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('curriculum')}
                  className="px-3.5 py-2 text-xs font-semibold text-[#162533] hover:text-[#1E2E3D] bg-slate-100 border border-slate-200 rounded-xl hover:bg-slate-200 transition-colors inline-flex items-center gap-1.5"
                >
                  Edit Curriculum ({formData.days.length} Days)
                  <ChevronRight size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-2xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="bible-plan-form"
                disabled={loading}
                className="px-5 py-2 text-xs sm:text-sm font-bold text-white bg-[#162533] hover:bg-[#1E2E3D] rounded-xl transition-all shadow-2xs hover:shadow-xs disabled:opacity-50"
              >
                {loading ? 'Saving Plan...' : 'Save & Publish Global Plan'}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 text-rose-600 rounded-xl text-xs font-semibold border border-rose-200/70 flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Navigation Tabs Header */}
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                  activeTab === 'overview'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Settings size={13} className={activeTab === 'overview' ? 'text-[#2C4A60]' : 'text-slate-400'} />
                1. Plan Details & Schedule
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('curriculum')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                  activeTab === 'curriculum'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen size={13} className={activeTab === 'curriculum' ? 'text-[#2C4A60]' : 'text-slate-400'} />
                2. Curriculum & Daily Content
                <span className="ml-1 px-1.5 py-0.2 bg-slate-200 text-slate-700 text-[10px] rounded-full font-bold">
                  {formData.days.length}
                </span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{formData.durationDays} Days Total</span>
              <span>•</span>
              <span className="capitalize font-medium text-slate-600">{formData.status}</span>
            </div>
          </div>

          <form id="bible-plan-form" onSubmit={handleSubmit}>
            {/* TAB 1: Plan Details & Overview */}
            {activeTab === 'overview' && (
              <div className="space-y-4 animate-fade-in">
                {/* Plan Type Selector */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Plan Type
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFormData(p => ({ ...p, type: 'devotional' }))}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        formData.type === 'devotional'
                          ? 'border-[#2C4A60] bg-[#2C4A60]/5 ring-2 ring-[#2C4A60]/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-lg ${
                          formData.type === 'devotional' ? 'bg-[#2C4A60] text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          <FileText size={15} />
                        </div>
                        <span className="font-bold text-xs text-slate-800">
                          Devotional & Scripture Plan
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                        Daily meditation reflections accompanied by assigned Scripture readings (e.g. R.C. Sproul, pastoral tracks).
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormData(p => ({ ...p, type: 'bible_reading' }))}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        formData.type === 'bible_reading'
                          ? 'border-[#2C4A60] bg-[#2C4A60]/5 ring-2 ring-[#2C4A60]/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-lg ${
                          formData.type === 'bible_reading' ? 'bg-[#2C4A60] text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          <BookOpen size={15} />
                        </div>
                        <span className="font-bold text-xs text-slate-800">
                          Pure Bible Reading Plan
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                        Chronological, canonical, or thematic Scripture reading schedule without long written reflections.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Title & Author */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Plan Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="title"
                      required
                      value={formData.title}
                      onChange={handleChange}
                      placeholder="e.g. Walking with the Reformers"
                      className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] font-semibold text-slate-800 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Author / Teacher / Ministry
                    </label>
                    <input
                      type="text"
                      name="author"
                      value={formData.author}
                      onChange={handleChange}
                      placeholder="e.g. R.C. Sproul, Ligonier Ministries"
                      className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-slate-800 bg-white"
                    />
                  </div>
                </div>

                {/* Subtitle & Cover Image URL */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subtitle / Tagline
                    </label>
                    <input
                      type="text"
                      name="subtitle"
                      value={formData.subtitle}
                      onChange={handleChange}
                      placeholder="e.g. A 7-Day Journey through God's Attributes"
                      className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-slate-800 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cover Image URL
                    </label>
                    <input
                      type="url"
                      name="coverImageUrl"
                      value={formData.coverImageUrl}
                      onChange={handleChange}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-slate-800 bg-white"
                    />
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Plan Overview & Pastoral Description
                  </label>
                  <textarea
                    name="description"
                    rows="3"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Provide context, spiritual goals, and encouragement for church members embarking on this reading track..."
                    className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] resize-none text-slate-800 bg-white leading-relaxed"
                  />
                </div>

                {/* Schedule & Duration Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200/80">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Duration (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      name="durationDays"
                      value={formData.durationDays}
                      onChange={handleChange}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] font-bold text-slate-800 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Publication Status
                    </label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleChange}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] bg-white font-semibold text-slate-800"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published (Active)</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Start Date
                    </label>
                    <ModernDatePicker
                      name="startDate"
                      value={formData.startDate}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Calculated End Date
                    </label>
                    <ModernDatePicker
                      name="endDate"
                      value={formData.endDate}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Curriculum & Daily Content (Master-Detail) */}
            {activeTab === 'curriculum' && (
              <div className="flex flex-col sm:flex-row gap-4 h-[530px] animate-fade-in">
                {/* Left Pane: Day Navigator Sidebar */}
                <div className="w-full sm:w-72 border border-slate-200 rounded-2xl bg-slate-50/50 p-3 flex flex-col shrink-0 h-48 sm:h-full">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <ListOrdered size={14} className="text-[#2C4A60]" />
                      Days ({formData.days.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleAddDay}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2C4A60] hover:text-[#162533] bg-white px-2 py-0.5 rounded-lg border border-slate-200 shadow-2xs hover:bg-slate-50"
                    >
                      <Plus size={12} />
                      Add Day
                    </button>
                  </div>

                  {/* Day Search Filter */}
                  <div className="relative mb-2">
                    <Search size={12} className="absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={dayFilterQuery}
                      onChange={(e) => setDayFilterQuery(e.target.value)}
                      placeholder="Filter by title or day..."
                      className="w-full pl-7 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#2C4A60] text-slate-800 placeholder-slate-400"
                    />
                  </div>

                  {/* Scrollable Day List */}
                  <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 scrollbar-thin">
                    {filteredDays.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        No matching days found
                      </div>
                    ) : (
                      filteredDays.map((d) => {
                        const actualIdx = formData.days.findIndex(item => item.dayNumber === d.dayNumber);
                        const isActive = activeDayIndex === actualIdx;
                        const scriptureCount = d.items?.filter(it => it.type === 'scripture').length || 0;
                        const hasDevotional = d.items?.some(it => it.type === 'devotional');

                        return (
                          <button
                            key={d.dayNumber}
                            type="button"
                            onClick={() => setActiveDayIndex(actualIdx)}
                            className={`w-full text-left p-2.5 rounded-xl transition-all border ${
                              isActive
                                ? 'bg-[#162533] text-white border-[#162533] shadow-xs'
                                : 'bg-white hover:bg-slate-100/80 text-slate-800 border-slate-200/80'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className={`text-xs font-bold ${isActive ? 'text-white' : 'text-slate-800'}`}>
                                Day {d.dayNumber}
                              </span>
                              <div className="flex items-center gap-1">
                                {scriptureCount > 0 && (
                                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-semibold ${
                                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                  }`}>
                                    {scriptureCount} read
                                  </span>
                                )}
                                {hasDevotional && (
                                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-semibold ${
                                    isActive ? 'bg-amber-400 text-[#162533]' : 'bg-amber-50 text-amber-800 border border-amber-200/60'
                                  }`}>
                                    Devo
                                  </span>
                                )}
                                {scriptureCount === 0 && !hasDevotional && (
                                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                                    isActive ? 'text-white/60' : 'text-slate-400'
                                  }`}>
                                    Empty
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className={`text-[11px] truncate mt-0.5 ${isActive ? 'text-slate-200' : 'text-slate-500'}`}>
                              {d.title || `Day ${d.dayNumber}`}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Sidebar Footer: Import JSON or Outline */}
                  <div className="pt-2 mt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                    <div className="relative overflow-hidden inline-block">
                      <button type="button" className="text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1">
                        <Upload size={12} />
                        Import JSON
                      </button>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleFileUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsOutlineModalOpen(true)}
                      className="text-[#2C4A60] hover:text-[#162533] font-bold"
                    >
                      Paste Outline
                    </button>
                  </div>
                </div>

                {/* Right Pane: Focused Active Day Workspace */}
                <div className="flex-1 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col h-full overflow-hidden">
                  {/* Active Day Header Bar */}
                  <div className="flex flex-wrap items-center justify-between pb-3 mb-3 border-b border-slate-200 gap-2 shrink-0">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <span className="text-xs font-black text-white bg-[#162533] px-2.5 py-1 rounded-lg shrink-0">
                        Day {activeDay.dayNumber}
                      </span>
                      <input
                        type="text"
                        value={activeDay.title || ''}
                        onChange={(e) => handleDayChange({ ...activeDay, title: e.target.value })}
                        placeholder="Day Title (e.g. The Call to Holiness)"
                        className="flex-1 px-3 py-1 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] font-bold text-slate-800"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveDayIndex(Math.max(0, activeDayIndex - 1))}
                        disabled={activeDayIndex === 0}
                        className="p-1.5 text-slate-500 hover:text-slate-800 disabled:opacity-30 rounded-lg hover:bg-slate-100 transition-colors"
                        title="Previous Day"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <span className="text-[11px] font-medium text-slate-400 px-1">
                        {activeDayIndex + 1} of {formData.days.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveDayIndex(Math.min(formData.days.length - 1, activeDayIndex + 1))}
                        disabled={activeDayIndex === formData.days.length - 1}
                        className="p-1.5 text-slate-500 hover:text-slate-800 disabled:opacity-30 rounded-lg hover:bg-slate-100 transition-colors"
                        title="Next Day"
                      >
                        <ChevronRight size={16} />
                      </button>

                      {formData.days.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDay(activeDayIndex)}
                          className="ml-2 text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                          title="Delete this Day"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Day Content Scrollable Body */}
                  <div className="flex-1 overflow-y-auto pr-1 scrollbar-thin">
                    <DaySequenceBuilder
                      day={activeDay}
                      onChange={handleDayChange}
                      planType={formData.type}
                      planAuthor={formData.author}
                    />
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>
      </Modal>

      {/* Schedule Outline Parser Modal */}
      {isOutlineModalOpen && (
        <Modal
          isOpen={isOutlineModalOpen}
          onClose={() => setIsOutlineModalOpen(false)}
          title="Paste Multi-Day Schedule Outline"
          subtitle="Generate entire multi-week or multi-month reading tracks in seconds"
          icon={ListOrdered}
          maxWidth="lg"
          footer={
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => setIsOutlineModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyOutline('append')}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Append to Days
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyOutline('replace')}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#162533] hover:bg-[#1E2E3D] rounded-xl transition-all shadow-2xs"
                >
                  Replace All Days
                </button>
              </div>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="p-3 bg-blue-50/60 border border-blue-200/70 rounded-2xl text-xs text-blue-900 leading-relaxed">
              <p className="font-bold flex items-center gap-1 mb-1">
                <Info size={13} className="text-[#2C4A60]" />
                How to paste your outline:
              </p>
              <p className="text-[11px] text-blue-800/90">
                Paste one reading per line. Supports day prefixes, multiple passages, and title separators:
              </p>
              <pre className="mt-2 p-2 bg-white/80 rounded-xl font-mono text-[11px] text-slate-700 border border-blue-100/80">
{`Day 1: Genesis 1-2 | The Creation
Day 2: Genesis 3-5 | The Fall of Man
Day 3: Genesis 6-9; Psalm 104 | The Great Flood
Day 4: Romans 8:1-17`}
              </pre>
            </div>

            {outlineError && (
              <p className="text-xs text-rose-600 font-medium flex items-center gap-1">
                <AlertCircle size={13} />
                {outlineError}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Outline Text (1 line per day)
              </label>
              <textarea
                rows="8"
                value={outlineRawText}
                onChange={(e) => setOutlineRawText(e.target.value)}
                placeholder="Day 1: Genesis 1-2 | Creation&#10;Day 2: Genesis 3-5 | The Fall&#10;Day 3: Genesis 6-9&#10;..."
                className="w-full p-3 text-xs bg-slate-50/70 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] font-mono leading-relaxed text-slate-800"
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
