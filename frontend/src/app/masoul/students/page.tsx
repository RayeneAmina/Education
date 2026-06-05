"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search, Calendar, XCircle, Loader2, BookOpen,
  CheckSquare, Square, Bell, LayoutGrid, Table2,
  FileDown, Filter, X, Phone, Mail, MapPin,
  GraduationCap, User, BookMarked, Hash, History, StickyNote,
} from "lucide-react";
import { MasoulSidebar } from "@/components/MasoulSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

function toInputDT(iso: string) { return iso ? iso.slice(0, 16) : ''; }
function toDateStr(iso: string)  { return iso ? iso.slice(0, 10) : ''; }

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: 'قيد التحقق',      color: 'bg-neutral-100 text-neutral-500' },
  verified:  { label: 'مفعّل',           color: 'bg-blue-100 text-blue-700'       },
  waiting:   { label: 'انتظار',          color: 'bg-amber-100 text-amber-700'     },
  interview: { label: 'مقابلة',          color: 'bg-indigo-100 text-indigo-700'   },
  absent:    { label: 'غائب',            color: 'bg-orange-100 text-orange-700'   },
  review:    { label: 'قيد المعالجة',    color: 'bg-purple/10 text-purple'        },
  accepted:  { label: 'مقبول',           color: 'bg-emerald-100 text-emerald-700' },
  rejected:  { label: 'مرفوض',           color: 'bg-red-100 text-red-700'        },
};

const GROUP_OPTIONS = [
  { value: '',          label: 'بدون تجميع'        },
  { value: 'status',   label: 'حسب الحالة'         },
  { value: 'program',  label: 'حسب البرنامج'       },
  { value: 'day',      label: 'حسب يوم المقابلة'   },
  { value: 'name',     label: 'حسب الاسم (مكررات)' },
];

// ─── Excel Export — calls server-side API route ───────────────────────────────
async function exportToExcel(students: any[], programName: string) {
  const res = await fetch('/export-excel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ students, programName }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  const date = new Date().toISOString().slice(0, 10);
  a.download = `مقابلات_${programName || 'الكل'}_${date}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Student Card ──────────────────────────────────────────────────────────────
function StudentCard({ s, checked, onCheck, onManage }: { s: any; checked: boolean; onCheck: () => void; onManage: () => void }) {
  return (
    <div className={`bg-white rounded-[18px] border-2 p-4 transition ${checked ? 'border-emerald-400 bg-emerald-50/30' : 'border-neutral-200'}`}>
      <div className="flex items-start justify-between mb-3">
        <button onClick={onCheck} className="text-neutral-300 hover:text-emerald-600 transition mt-0.5">
          {checked ? <CheckSquare size={16} className="text-emerald-600" /> : <Square size={16} />}
        </button>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${STATUS_LABELS[s.status]?.color || ''}`}>
          {STATUS_LABELS[s.status]?.label || s.status}
        </span>
      </div>
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-700 font-black text-base flex-shrink-0">
          {s.full_name?.[0]}
        </div>
        <div className="min-w-0">
          <p className="font-black text-neutral-900 text-sm truncate">{s.full_name}</p>
          <p className="text-xs text-neutral-400 truncate">{s.email}</p>
        </div>
      </div>
      {s.program_name && (
        <p className="text-xs text-neutral-400 font-bold mb-2 flex items-center gap-1">
          <BookOpen size={11} />{s.program_name}
        </p>
      )}
      {s.interview_date && (
        <p className="text-xs text-indigo-600 font-bold mb-2 flex items-center gap-1">
          <Calendar size={11} />
          {new Date(s.interview_date).toLocaleString('ar', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </p>
      )}
      <button onClick={onManage}
        className="w-full text-center text-xs font-black text-emerald-700 bg-emerald-50 hover:bg-emerald-100 py-2 rounded-xl transition">
        إدارة
      </button>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
function MasoulStudentsPage() {
  const router       = useRouter();
  const searchParams = useSearchParams();

  const [allStudents, setAllStudents]       = useState<any[]>([]);
  const [programs, setPrograms]             = useState<any[]>([]);
  const [programFilter, setProgramFilter]   = useState<string>(searchParams.get('program') || '');
  const [search, setSearch]                 = useState('');
  const [statusFilter, setStatusFilter]     = useState('');
  const [genderFilter, setGenderFilter]     = useState('');
  const [interviewDayFilter, setInterviewDayFilter] = useState('');
  const [groupBy, setGroupBy]               = useState('');
  const [viewMode, setViewMode]             = useState<'table' | 'card'>('table');
  const [showFilters, setShowFilters]       = useState(false);
  const [exporting, setExporting]           = useState(false);

  const [checkedIds, setCheckedIds]   = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus]   = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);

  const [selected, setSelected]           = useState<any>(null);
  const [interviewDate, setInterviewDate] = useState('');
  const [saving, setSaving]               = useState(false);
  const [newPwd, setNewPwd]               = useState('');
  const [pwdSaving, setPwdSaving]         = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [pendingStatus, setPendingStatus] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [notesFilter, setNotesFilter] = useState('');
  const [detailTab, setDetailTab] = useState<'info' | 'activity'>('info');
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  const [toast, setToast] = useState<any>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("masoul_token")}` } });
  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, message: msg }); setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!localStorage.getItem("masoul_token")) { router.push("/masoul/login"); return; }
    Promise.all([
      apiClient.get("/api/students/", auth()),
      apiClient.get("/api/programs/", auth()),
    ]).then(([s, p]) => { setAllStudents(s.data); setPrograms(p.data); })
      .catch(() => router.push("/masoul/login"));
  }, []);

  const load = () =>
    apiClient.get("/api/students/", auth()).then(r => setAllStudents(r.data)).catch(() => {});

  // ── Filtered list
  const filtered = allStudents.filter(s => {
    if (programFilter && String(s.program) !== String(programFilter)) return false;
    if (statusFilter && s.status !== statusFilter) return false;
    if (genderFilter && s.gender !== genderFilter) return false;
    if (notesFilter && !(s.notes || '').includes(notesFilter)) return false;
    if (interviewDayFilter && toDateStr(s.interview_date) !== interviewDayFilter) return false;
    if (search && !s.full_name.includes(search) && !s.email.includes(search) && !(s.candidate_code || '').includes(search)) return false;
    return true;
  });

  // ── Interview days available (for the day filter select)
  const interviewDays = Array.from(
    new Set(
      allStudents
        .filter(s => s.interview_date && (!programFilter || String(s.program) === String(programFilter)))
        .map(s => toDateStr(s.interview_date))
    )
  ).sort();

  // ── Grouping
  const grouped: { key: string; label: string; items: any[] }[] = (() => {
    if (!groupBy) return [{ key: 'all', label: '', items: filtered }];
    if (groupBy === 'status') {
      return Object.entries(STATUS_LABELS)
        .map(([k, v]) => ({ key: k, label: v.label, items: filtered.filter(s => s.status === k) }))
        .filter(g => g.items.length > 0);
    }
    if (groupBy === 'program') {
      const byProg: Record<string, any[]> = {};
      filtered.forEach(s => {
        const key = s.program_name || 'بدون برنامج';
        if (!byProg[key]) byProg[key] = [];
        byProg[key].push(s);
      });
      return Object.entries(byProg).map(([k, v]) => ({ key: k, label: k, items: v }));
    }
    if (groupBy === 'day') {
      const byDay: Record<string, any[]> = {};
      filtered.forEach(s => {
        const key = s.interview_date ? toDateStr(s.interview_date) : 'بدون موعد';
        if (!byDay[key]) byDay[key] = [];
        byDay[key].push(s);
      });
      return Object.entries(byDay)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => ({
          key: k,
          label: k === 'بدون موعد' ? 'بدون موعد' : new Date(k).toLocaleDateString('ar', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
          items: v,
        }));
    }
    if (groupBy === 'name') {
      const byName: Record<string, any[]> = {};
      filtered.forEach(s => {
        const key = s.full_name || 'بدون اسم';
        if (!byName[key]) byName[key] = [];
        byName[key].push(s);
      });
      return Object.entries(byName)
        .sort(([, a], [, b]) => b.length - a.length || a[0].full_name.localeCompare(b[0].full_name, 'ar'))
        .map(([k, v]) => ({ key: k, label: k, items: v }));
    }
    return [{ key: 'all', label: '', items: filtered }];
  })();

  const selectedProgram = programs.find(p => String(p.id) === String(programFilter));

  const allChecked  = filtered.length > 0 && filtered.every(s => checkedIds.has(s.id));
  const acceptedChk = filtered.filter(s => checkedIds.has(s.id) && s.status === 'accepted').length;
  const notifiableChk = filtered.filter(s => checkedIds.has(s.id) && (s.status === 'accepted' || s.status === 'rejected') && !s.result_notified).length;
  const toggleCheck = (id: number) => setCheckedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll   = () => setCheckedIds(allChecked ? new Set() : new Set(filtered.map(s => s.id)));

  const handleBulkStatus = async () => {
    if (!bulkStatus || checkedIds.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post('/api/students/bulk-status/', { ids: [...checkedIds], status: bulkStatus }, auth());
      showToast('success', `تم تحديث ${res.data.updated} طالب.`);
      load(); setBulkStatus(''); setCheckedIds(new Set());
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
    finally { setBulkLoading(false); }
  };

  const handleBulkNotify = async () => {
    if (checkedIds.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post('/api/students/bulk-notify/', { ids: [...checkedIds] }, auth());
      showToast('success', `تم إشعار ${res.data.notified} طالب بالنتيجة.`);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل.'); }
    finally { setBulkLoading(false); }
  };

  // ── Notify single student ──
  const handleNotifyOne = async (id: string) => {
    setSaving(true);
    try {
      await apiClient.post('/api/students/bulk-notify/', { ids: [id] }, auth());
      showToast('success', 'تم إشعار الطالب بالنتيجة.');
      load();
      setSelected((prev: any) => prev ? { ...prev, result_notified: true } : prev);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل الإرسال.'); }
    finally { setSaving(false); }
  };

  const handleSaveNote = async () => {
    if (!selected) return;
    setNoteSaving(true);
    try {
      const resNote = await apiClient.patch(`/api/students/${selected.id}/approve/`, { status: selected.status, notes: noteText }, auth());
      showToast('success', 'تم حفظ الملاحظة.');
      setSelected((prev: any) => prev ? { ...prev, notes: resNote.data.notes } : prev);
      load();
    } catch (e: any) { showToast('error', 'فشل الحفظ.'); }
    finally { setNoteSaving(false); }
  };

  const handleApprove = async (id: string, status: string, reason = '') => {
    setSaving(true);
    try {
      const res = await apiClient.patch(`/api/students/${id}/approve/`, { status, rejection_reason: reason }, auth());
      showToast('success', 'تم تحديث الحالة.');
      setSelected((prev: any) => prev ? { ...prev, ...res.data } : prev);
      setRejectionReason('');
      setPendingStatus('');
      load();
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت.'); }
    finally { setSaving(false); }
  };

  const handleSetInterview = async () => {
    if (!selected || !interviewDate) return;
    setSaving(true);
    try {
      const resIv = await apiClient.patch(`/api/students/${selected.id}/set-interview/`, { interview_date: interviewDate }, auth());
      showToast('success', 'تم تحديد الموعد وإرسال الإشعار.');
      setSelected((prev: any) => prev ? { ...prev, ...resIv.data } : prev);
      load();
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت.'); }
    finally { setSaving(false); }
  };

  const handleResetPassword = async () => {
    if (!selected || newPwd.length < 6) return;
    setPwdSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/reset-password/`, { password: newPwd }, auth());
      showToast('success', 'تم تغيير كلمة المرور.'); setNewPwd('');
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل.'); }
    finally { setPwdSaving(false); }
  };

  const openManage = (s: any) => { setSelected(s); setInterviewDate(s.interview_date ? s.interview_date.slice(0, 16) : ''); setNewPwd(''); setRejectionReason(''); setPendingStatus(''); setNoteText(s.notes || ''); setDetailTab('info'); setActivityLogs([]); };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportToExcel(filtered, selectedProgram?.name || 'جميع البرامج');
      showToast('success', 'تم تصدير الملف بنجاح.');
    } catch (e) { showToast('error', 'فشل تصدير الملف.'); }
    finally { setExporting(false); }
  };

  const activeFiltersCount = [statusFilter, genderFilter, interviewDayFilter, search].filter(Boolean).length;

  return (
    <PageShell sidebar={<MasoulSidebar />} title="الطلاب">
      <Toast toast={toast} />

      {/* Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-neutral-900">الطلاب</h1>
          <p className="text-neutral-500 text-sm">
            {selectedProgram ? `برنامج: ${selectedProgram.name}` : 'جميع البرامج'} — {filtered.length} طالب
          </p>
        </div>
        <button onClick={handleExport} disabled={exporting || filtered.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 transition shadow-sm">
          {exporting ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
          تصدير Excel
        </button>
      </div>

      {/* Program tabs */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2 scrollbar-hide">
        <button onClick={() => { setProgramFilter(''); setCheckedIds(new Set()); }}
          className={`flex-shrink-0 px-3 sm:px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition ${!programFilter ? 'bg-emerald-600 text-white' : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'}`}>
          الكل ({allStudents.length})
        </button>
        {programs.map(p => {
          const count = allStudents.filter(s => String(s.program) === String(p.id)).length;
          return (
            <button key={p.id} onClick={() => { setProgramFilter(String(p.id)); setCheckedIds(new Set()); }}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition ${String(programFilter) === String(p.id) ? 'bg-emerald-600 text-white' : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'}`}>
              <BookOpen size={12} />{p.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Program stats banner */}
      {selectedProgram && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
          {[
            { v: selectedProgram.registered_count, l: 'مسجّل',  c: 'text-blue-600',    b: 'bg-blue-50'    },
            { v: selectedProgram.waiting_count,    l: 'انتظار', c: 'text-amber-600',   b: 'bg-amber-50'   },
            { v: selectedProgram.review_count,     l: 'معالجة', c: 'text-purple',      b: 'bg-purple/10'  },
            { v: selectedProgram.interview_count,  l: 'مقابلة', c: 'text-indigo-600',  b: 'bg-indigo-50'  },
            { v: selectedProgram.accepted_count,   l: 'مقبول',  c: 'text-emerald-600', b: 'bg-emerald-50' },
            { v: selectedProgram.rejected_count,   l: 'مرفوض',  c: 'text-red-500',     b: 'bg-red-50'     },
          ].map(({ v, l, c, b }) => (
            <div key={l} className={`${b} rounded-xl p-2.5 text-center`}>
              <p className={`text-lg sm:text-xl font-black ${c}`}>{v ?? 0}</p>
              <p className="text-[10px] sm:text-xs text-neutral-400 font-bold">{l}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search + filters */}
      <div className="bg-white rounded-[20px] border border-neutral-200 mb-3 p-3 sm:p-4">
        {/* Top row: search + toggle */}
        <div className="flex gap-2 items-center mb-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              type="search" placeholder="بحث بالاسم أو البريد أو الرمز..."
              className="w-full pr-8 pl-3 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
          </div>
          <button onClick={() => setShowFilters(v => !v)}
            className={`relative flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-bold transition ${showFilters ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'border-neutral-200 text-neutral-500 hover:bg-neutral-50'}`}>
            <Filter size={14} />
            <span className="hidden sm:inline">فلترة</span>
            {activeFiltersCount > 0 && (
              <span className="absolute -top-1.5 -left-1.5 w-4 h-4 bg-emerald-600 text-white text-[10px] font-black rounded-full flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </button>
          {/* View toggle */}
          <div className="flex items-center gap-1 border border-neutral-200 rounded-xl p-1 bg-neutral-50">
            <button onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition ${viewMode === 'table' ? 'bg-white text-emerald-600 shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}>
              <Table2 size={15} />
            </button>
            <button onClick={() => setViewMode('card')}
              className={`p-1.5 rounded-lg transition ${viewMode === 'card' ? 'bg-white text-emerald-600 shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}>
              <LayoutGrid size={15} />
            </button>
          </div>
        </div>

        {/* Expanded filter row */}
        {showFilters && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-100">
            {/* Status filter */}
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="flex-1 min-w-[140px] border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none bg-white">
              <option value="">كل الحالات</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>

            {/* Gender filter */}
            <select value={genderFilter} onChange={e => setGenderFilter(e.target.value)}
              className="flex-1 min-w-[120px] border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none bg-white">
              <option value="">كل الجنسين</option>
              <option value="ذكر">ذكر</option>
              <option value="أنثى">أنثى</option>
            </select>

            {/* Interview day filter */}
            <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
              <Calendar size={14} className="text-neutral-400 flex-shrink-0" />
              <select value={interviewDayFilter} onChange={e => setInterviewDayFilter(e.target.value)}
                className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none bg-white">
                <option value="">كل أيام المقابلات</option>
                {interviewDays.map(d => (
                  <option key={d} value={d}>
                    {new Date(d).toLocaleDateString('ar', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </option>
                ))}
              </select>
              {interviewDayFilter && (
                <button onClick={() => setInterviewDayFilter('')} className="text-neutral-400 hover:text-red-500 transition">
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Notes filter */}
            <div className="relative flex-1 min-w-[160px]">
              <StickyNote size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none" />
              <input value={notesFilter} onChange={e => setNotesFilter(e.target.value)}
                placeholder="بحث في الملاحظات..."
                className="w-full pr-8 pl-4 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-300/50 focus:border-amber-400 bg-white" />
            </div>

            {/* Group by */}
            <select value={groupBy} onChange={e => setGroupBy(e.target.value)}
              className="flex-1 min-w-[160px] border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none bg-white">
              {GROUP_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>

            {/* Clear all filters */}
            {activeFiltersCount > 0 && (
              <button onClick={() => { setStatusFilter(''); setGenderFilter(''); setInterviewDayFilter(''); setSearch(''); }}
                className="px-3 py-2 text-sm font-bold text-red-500 hover:bg-red-50 rounded-xl transition">
                مسح الكل
              </button>
            )}
          </div>
        )}
      </div>

      {/* Interview day banner (when filtered) */}
      {interviewDayFilter && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-[16px] px-4 py-3 mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-indigo-700">
            <Calendar size={16} />
            <span className="font-black text-sm">
              يوم المقابلة: {new Date(interviewDayFilter).toLocaleDateString('ar', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
            <span className="text-xs bg-indigo-100 px-2 py-0.5 rounded-full font-bold">{filtered.length} طالب</span>
          </div>
          <button onClick={() => setInterviewDayFilter('')} className="text-indigo-400 hover:text-red-500 transition">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Bulk action bar */}
      {checkedIds.size > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-[16px] p-3 mb-3 flex flex-wrap items-center gap-3" dir="rtl">
          <span className="text-sm font-black text-emerald-700">{checkedIds.size} محدد</span>
          <select value={bulkStatus} onChange={e => setBulkStatus(e.target.value)}
            className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none flex-1 min-w-[140px]">
            <option value="">تغيير الحالة إلى...</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button onClick={handleBulkStatus} disabled={!bulkStatus || bulkLoading}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-sm disabled:opacity-60 transition hover:bg-emerald-700">
            {bulkLoading ? <Loader2 size={14} className="animate-spin" /> : <CheckSquare size={14} />}تطبيق
          </button>
          {notifiableChk > 0 && (
            <button onClick={handleBulkNotify} disabled={bulkLoading}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm disabled:opacity-60 transition hover:bg-indigo-700">
              {bulkLoading ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
              إشعار بالنتائج ({notifiableChk})
            </button>
          )}
        </div>
      )}

      {/* Student list — grouped */}
      {grouped.map(group => (
        <div key={group.key} className="mb-5">
          {groupBy && group.label && (
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-xs font-black px-3 py-1 rounded-full ${
                groupBy === 'status'  ? (STATUS_LABELS[group.key]?.color || 'bg-neutral-100 text-neutral-500') :
                groupBy === 'day'    ? 'bg-indigo-100 text-indigo-700' :
                groupBy === 'name' && group.items.length > 1 ? 'bg-red-100 text-red-700' :
                'bg-neutral-100 text-neutral-600'
              }`}>
                {groupBy === 'day' && group.key !== 'بدون موعد' && <Calendar size={11} className="inline ml-1" />}
                {group.label} ({group.items.length})
                {groupBy === 'name' && group.items.length > 1 && <span className="mr-1">⚠ مكرر</span>}
              </span>
            </div>
          )}

          {/* Table view */}
          {viewMode === 'table' && (
            <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
              <div className="overflow-x-auto -mx-0">
                <table className="w-full text-sm min-w-[600px]" dir="rtl">
                  <thead className="bg-neutral-50 border-b border-neutral-200">
                    <tr>
                      <th className="px-3 py-3 w-10">
                        <button onClick={
                          groupBy
                            ? () => {
                                const allG = group.items.every(s => checkedIds.has(s.id));
                                setCheckedIds(prev => {
                                  const n = new Set(prev);
                                  group.items.forEach(s => allG ? n.delete(s.id) : n.add(s.id));
                                  return n;
                                });
                              }
                            : toggleAll
                        } className="text-neutral-400 hover:text-emerald-600 transition">
                          {(groupBy
                            ? group.items.length > 0 && group.items.every(s => checkedIds.has(s.id))
                            : allChecked)
                            ? <CheckSquare size={16} className="text-emerald-600" />
                            : <Square size={16} />}
                        </button>
                      </th>
                      {['الاسم', 'البريد', 'البرنامج', 'الحالة', 'موعد المقابلة', 'إجراء'].map(h =>
                        <th key={h} className="px-3 sm:px-4 py-3 text-right text-xs font-black text-neutral-500 whitespace-nowrap">{h}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {group.items.map(s => (
                      <tr key={s.id} className={`hover:bg-neutral-50 transition-colors ${checkedIds.has(s.id) ? 'bg-emerald-50/40' : ''}`}>
                        <td className="px-3 py-3">
                          <button onClick={() => toggleCheck(s.id)} className="text-neutral-300 hover:text-emerald-600 transition">
                            {checkedIds.has(s.id) ? <CheckSquare size={15} className="text-emerald-600" /> : <Square size={15} />}
                          </button>
                        </td>
                        <td className="px-3 sm:px-4 py-3 font-bold text-neutral-900 whitespace-nowrap">{s.full_name}</td>
                        <td className="px-3 sm:px-4 py-3 text-neutral-500 text-xs max-w-[160px] truncate">{s.email}</td>
                        <td className="px-3 sm:px-4 py-3 text-neutral-500 text-xs whitespace-nowrap">{s.program_name || '—'}</td>
                        <td>
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${STATUS_LABELS[s.status]?.color || ''}`}>
                            {STATUS_LABELS[s.status]?.label || s.status}
                          </span>
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-neutral-500 text-xs whitespace-nowrap">
                          {s.interview_date
                            ? new Date(s.interview_date).toLocaleString('ar', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                            : '—'}
                        </td>
                        <td className="px-3 sm:px-4 py-3">
                          <button onClick={() => openManage(s)}
                            className="text-emerald-600 font-bold text-xs hover:underline whitespace-nowrap">إدارة</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {group.items.length === 0 && (
                  <div className="text-center py-10 text-neutral-400 font-bold text-sm">لا توجد نتائج</div>
                )}
              </div>
            </div>
          )}

          {/* Card view */}
          {viewMode === 'card' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {group.items.map(s => (
                <StudentCard key={s.id} s={s}
                  checked={checkedIds.has(s.id)}
                  onCheck={() => toggleCheck(s.id)}
                  onManage={() => openManage(s)} />
              ))}
              {group.items.length === 0 && (
                <div className="col-span-4 text-center py-10 text-neutral-400 font-bold text-sm">لا توجد نتائج</div>
              )}
            </div>
          )}
        </div>
      ))}

      {/* ── Manage modal (full-screen) ── */}
      {selected && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-6" dir="rtl">
          <div className="bg-white w-full h-full rounded-[20px] flex flex-col overflow-hidden shadow-2xl">

            {/* ── Header bar ── */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 bg-white flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-700 font-black text-lg flex-shrink-0">
                  {selected.full_name?.[0]}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-black text-neutral-900 truncate">{selected.full_name}</h2>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-neutral-500">{selected.program_name || '—'}</span>
                    {selected.candidate_code && <span className="text-xs text-emerald-700 font-black">{selected.candidate_code}</span>}
                    {(() => { const s = STATUS_LABELS[selected.status]; return s ? <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${s.color}`}>{s.label}</span> : null; })()}
                  </div>
                </div>
              </div>
              <button onClick={() => { (document.activeElement as HTMLElement)?.blur(); setSelected(null); setPendingStatus(''); setRejectionReason(''); }}
                className="p-2 rounded-xl hover:bg-neutral-100 transition flex-shrink-0">
                <XCircle size={22} className="text-neutral-400" />
              </button>
            </div>

            {/* Tab switcher */}
            <div className="flex border-b border-neutral-100 px-5 flex-shrink-0">
              {([['info', 'التفاصيل'], ['activity', 'سجل التغييرات']] as const).map(([t, lbl]) => (
                <button key={t} onClick={() => {
                  setDetailTab(t);
                  if (t === 'activity' && activityLogs.length === 0) {
                    setActivityLoading(true);
                    apiClient.get(`/api/students/${selected.id}/activity/`, auth())
                      .then(r => setActivityLogs(r.data)).catch(() => setActivityLogs([]))
                      .finally(() => setActivityLoading(false));
                  }
                }}
                  className={`px-4 py-3 text-sm font-black border-b-2 transition mr-2 ${detailTab === t ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-neutral-400 hover:text-neutral-600'}`}>
                  {t === 'activity' && <History size={13} className="inline ml-1" />}{lbl}
                </button>
              ))}
            </div>

            {/* ── Scrollable body ── */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">

              {/* Activity log */}
              {detailTab === 'activity' && (
                <div className="space-y-3">
                  {activityLoading ? (
                    <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-emerald-600" /></div>
                  ) : activityLogs.length === 0 ? (
                    <div className="text-center py-16 text-neutral-400">
                      <History size={32} className="mx-auto mb-2 text-neutral-300" />
                      <p className="text-sm font-bold">لا توجد تعديلات مسجّلة</p>
                    </div>
                  ) : activityLogs.map((log: any) => (
                    <div key={log.id} className="flex gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0 mt-0.5 ${log.changed_by_role === 'student' ? 'bg-indigo-100 text-indigo-600' : log.changed_by_role === 'admin' ? 'bg-purple/10 text-purple' : 'bg-emerald-100 text-emerald-600'}`}>
                        {log.changed_by_name?.[0] || '?'}
                      </div>
                      <div className="flex-1 bg-neutral-50 rounded-2xl border border-neutral-100 px-4 py-3">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className="text-sm font-black text-neutral-900">{log.changed_by_name}</span>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${log.changed_by_role === 'student' ? 'bg-indigo-100 text-indigo-600' : log.changed_by_role === 'admin' ? 'bg-purple/10 text-purple' : 'bg-emerald-100 text-emerald-600'}`}>
                            {log.changed_by_role === 'student' ? 'طالب' : log.changed_by_role === 'admin' ? 'مدير' : 'مسؤول'}
                          </span>
                          <span className="text-xs text-neutral-400 mr-auto">{new Date(log.timestamp).toLocaleString('ar', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className="space-y-1.5">
                          {log.changes.map((c: any, i: number) => (
                            <div key={i} className="text-xs flex flex-wrap items-center gap-1">
                              <span className="font-black text-neutral-600">{c.label}:</span>
                              <span className="bg-red-50 text-red-600 px-1.5 py-0.5 rounded line-through">{c.old || '—'}</span>
                              <span className="text-neutral-400">←</span>
                              <span className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-bold">{c.new || '—'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {detailTab === 'info' && (<>
              {/* Student info grid */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { icon: Mail,          label: 'البريد',             value: selected.email },
                  { icon: Phone,         label: 'الهاتف',             value: selected.phone },
                  { icon: User,          label: 'الجنس',              value: selected.gender },
                  { icon: Calendar,      label: 'تاريخ الميلاد',      value: selected.birth_date },
                  { icon: MapPin,        label: 'مكان الميلاد',       value: selected.birth_place },
                  { icon: MapPin,        label: 'العنوان',             value: selected.current_address },
                  { icon: User,          label: 'الحالة الاجتماعية',  value: selected.social_status },
                  { icon: BookMarked,    label: 'الوضع المهني',       value: selected.professional_status },
                  { icon: BookMarked,    label: 'تفاصيل المهنة',      value: selected.profession_detail },
                  { icon: GraduationCap, label: 'المستوى الدراسي',    value: selected.education_level },
                  { icon: GraduationCap, label: 'التخصص',             value: selected.university_major },
                  { icon: BookMarked,    label: 'أحزاب القرآن',      value: selected.quran_hizbs != null ? `${selected.quran_hizbs} حزب` : null },
                  { icon: BookOpen,      label: 'مشارك في برامج المركز', value: selected.center_programs },
                  { icon: Hash,          label: 'دورات سابقة',       value: selected.previous_batches },
                  { icon: User,          label: 'عضو ناشط في مؤسسة',  value: selected.active_member },
                  { icon: BookMarked,    label: 'يحفظ شيئاً من المتون', value: selected.memorized_texts },
                  {
                    icon: FileDown,
                    label: 'الوثيقة المرفقة',
                    value: selected.document ? (
                      <a href={selected.document} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline font-bold flex items-center gap-1 mt-0.5">
                        تحميل / عرض الوثيقة
                      </a>
                    ) : null
                  },
                ].filter(f => f.value).map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-start gap-2 bg-neutral-50 rounded-xl px-3 py-2.5">
                    <Icon size={13} className="text-neutral-400 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-neutral-400 font-bold">{label}</p>
                      <p className="text-xs text-neutral-800 font-medium break-words">{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Interview date */}
              {selected.interview_date && (
                <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-200 rounded-2xl px-4 py-3">
                  <Calendar size={16} className="text-indigo-500 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-indigo-400 font-bold">موعد المقابلة</p>
                    <p className="text-sm text-indigo-700 font-black">
                      {new Date(selected.interview_date).toLocaleString('ar', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  {selected.status === 'interview' && (
                    <button onClick={() => handleApprove(selected.id, 'absent')} disabled={saving}
                      className="mr-auto px-3 py-1.5 bg-orange-100 text-orange-700 rounded-xl font-bold text-xs hover:bg-orange-200 disabled:opacity-60 transition">
                      تغيب عن المقابلة
                    </button>
                  )}
                </div>
              )}
              {selected.status === 'absent' && (
                <div className="bg-orange-50 border border-orange-200 rounded-2xl px-4 py-3 text-sm text-orange-700 font-bold">
                  ⚠ الطالب غائب عن المقابلة
                </div>
              )}

              {/* Quran exam result */}
              {selected.exam_score != null && (
                <div className={`border rounded-2xl px-4 py-3 ${selected.exam_passed ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                  <p className={`text-xs font-black mb-2 ${selected.exam_passed ? 'text-emerald-700' : 'text-red-600'}`}>
                    نتيجة الاختبار القرآني
                  </p>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-lg font-black ${selected.exam_passed ? 'text-emerald-700' : 'text-red-600'}`}>
                      {selected.exam_score}/20 — {selected.exam_passed ? 'ناجح ✓' : 'راسب ✗'}
                    </span>
                  </div>
                  {selected.exam_notes && <p className="text-xs text-neutral-600 mt-1">{selected.exam_notes}</p>}
                  <p className="text-xs text-neutral-400 mt-1">
                    الفاحص: {selected.exam_examiner_name || '—'}
                    {selected.exam_date && ` · ${new Date(selected.exam_date).toLocaleDateString('ar')}`}
                  </p>
                </div>
              )}

              {/* Notes / rejection reason */}
              {selected.notes && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
                  <p className="text-xs text-amber-600 font-black mb-1">ملاحظات</p>
                  <p className="text-sm text-amber-800">{selected.notes}</p>
                </div>
              )}
              {selected.rejection_reason && selected.status === 'rejected' && (
                <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
                  <p className="text-xs text-red-500 font-black mb-1">سبب الرفض</p>
                  <p className="text-sm text-red-700">{selected.rejection_reason}</p>
                </div>
              )}

              {/* Notes section */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
                <p className="text-xs font-black text-amber-700">ملاحظة (مرئية للإدارة فقط)</p>
                {selected.notes && !noteText && (
                  <p className="text-sm text-amber-800 font-bold">{selected.notes}</p>
                )}
                <textarea value={noteText} onChange={e => setNoteText(e.target.value)} rows={2}
                  placeholder="أضف ملاحظة حول الطالب..."
                  className="w-full border border-amber-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-300 resize-none" />
                <button onClick={handleSaveNote} disabled={noteSaving}
                  className="px-4 py-1.5 bg-amber-500 text-white rounded-xl font-bold text-xs hover:bg-amber-600 disabled:opacity-60 transition flex items-center gap-1">
                  {noteSaving ? <Loader2 size={12} className="animate-spin" /> : null}
                  حفظ الملاحظة
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                {/* ── Status change ── */}
                <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
                  <p className="text-sm font-black text-neutral-700">تغيير الحالة</p>
                  <div className="flex flex-wrap gap-2">
                    {([
                      ['review',    'قيد المعالجة', 'bg-purple/10 text-purple hover:bg-purple hover:text-white'],
                      ['absent',    'غياب',          'bg-orange-100 text-orange-700 hover:bg-orange-500 hover:text-white'],
                      ['waiting',   'انتظار',        'bg-amber-100 text-amber-700 hover:bg-amber-500 hover:text-white'],
                    ] as [string,string,string][]).map(([st, l, cls]) => (
                      <button key={st} onClick={() => handleApprove(selected.id, st)} disabled={saving}
                        className={`px-3 py-2 rounded-xl font-bold text-sm transition disabled:opacity-60 ${cls}`}>{l}</button>
                    ))}
                  </div>

                  <div className="border-t border-neutral-100 pt-3 space-y-2">
                    <p className="text-xs font-black text-neutral-500">قرار اللجنة</p>
                    <div className="flex gap-2">
                      <button onClick={() => setPendingStatus(pendingStatus === 'accepted' ? '' : 'accepted')}
                        className={`flex-1 py-2 rounded-xl font-bold text-sm transition ${pendingStatus === 'accepted' ? 'bg-emerald-500 text-white' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}>
                        قبول
                      </button>
                      <button onClick={() => setPendingStatus(pendingStatus === 'rejected' ? '' : 'rejected')}
                        className={`flex-1 py-2 rounded-xl font-bold text-sm transition ${pendingStatus === 'rejected' ? 'bg-red-500 text-white' : 'bg-red-50 text-red-600 hover:bg-red-100'}`}>
                        رفض
                      </button>
                    </div>
                    {pendingStatus === 'rejected' && (
                      <textarea value={rejectionReason} onChange={e => setRejectionReason(e.target.value)}
                        placeholder="سبب الرفض (اختياري)..."
                        rows={2}
                        className="w-full border border-red-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-200 resize-none" />
                    )}
                    {pendingStatus && (
                      <button onClick={() => handleApprove(selected.id, pendingStatus, rejectionReason)} disabled={saving}
                        className="w-full flex items-center justify-center gap-2 bg-neutral-800 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-neutral-900 disabled:opacity-60 transition">
                        {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                        تأكيد القرار ({pendingStatus === 'accepted' ? 'مقبول' : 'مرفوض'})
                      </button>
                    )}
                    {(selected.status === 'accepted' || selected.status === 'rejected') && !selected.result_notified && (
                      <button onClick={() => handleNotifyOne(selected.id)} disabled={saving}
                        className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 transition">
                        {saving ? null : <Bell size={14} />}
                        إشعار الطالب بالنتيجة
                      </button>
                    )}
                    {selected.result_notified && (
                      <p className="text-[10px] text-emerald-600 font-bold">✓ تم إشعار الطالب بالنتيجة</p>
                    )}
                    {!selected.result_notified && selected.status !== 'accepted' && selected.status !== 'rejected' && (
                      <p className="text-[10px] text-neutral-400">النتيجة مخفية عن الطالب حتى الإشعار</p>
                    )}
                  </div>
                </div>

                {/* ── Interview date ── */}
                <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
                  <p className="text-sm font-black text-neutral-700">تحديد / تعديل موعد المقابلة</p>
                  <input type="datetime-local" value={interviewDate} onChange={e => setInterviewDate(e.target.value)}
                    min={toInputDT(selected.program_interview_start || selected.program_registration_start || '')}
                    max={toInputDT(selected.program_interview_end || selected.program_registration_end || '')}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
                  {(selected.program_interview_start || selected.program_registration_start) && (
                    <p className="text-xs text-neutral-400">
                      فترة المقابلات: {toInputDT(selected.program_interview_start || selected.program_registration_start)} ← {toInputDT(selected.program_interview_end || selected.program_registration_end)}
                    </p>
                  )}
                  <button onClick={handleSetInterview} disabled={saving || !interviewDate}
                    className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 transition">
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Calendar size={14} />}
                    تأكيد الموعد وإرسال الإشعار
                  </button>

                  {/* Reset password */}
                  <div className="border-t border-neutral-100 pt-3">
                    <p className="text-xs font-black text-neutral-500 mb-2">إعادة تعيين كلمة المرور</p>
                    <div className="flex gap-2">
                      <input type="password" autoComplete="new-password" value={newPwd} onChange={e => setNewPwd(e.target.value)}
                        placeholder="كلمة مرور جديدة (6+)"
                        className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-300" />
                      <button onClick={handleResetPassword} disabled={pwdSaving || newPwd.length < 6}
                        className="px-3 py-2 bg-neutral-800 text-white rounded-xl font-bold text-sm disabled:opacity-50 hover:bg-neutral-900 transition">
                        {pwdSaving ? <Loader2 size={13} className="animate-spin" /> : 'تعيين'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              </>)}
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

export default function MasoulStudentsPageWrapper() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <MasoulStudentsPage />
    </Suspense>
  );
}
