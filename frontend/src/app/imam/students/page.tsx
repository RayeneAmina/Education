"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search, Calendar, XCircle, Loader2, BookOpen,
  CheckSquare, Square, Bell, LayoutGrid, Table2,
  ChevronDown, Filter,
} from "lucide-react";
import { ImamSidebar } from "@/components/ImamSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

function toInputDT(iso: string) { return iso ? iso.slice(0, 16) : ''; }

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: 'قيد التحقق', color: 'bg-neutral-100 text-neutral-500' },
  verified:  { label: 'مفعّل',      color: 'bg-blue-100 text-blue-700'       },
  waiting:   { label: 'انتظار',     color: 'bg-amber-100 text-amber-700'     },
  review:    { label: 'مراجعة',     color: 'bg-purple/10 text-purple'        },
  interview: { label: 'مقابلة',     color: 'bg-indigo-100 text-indigo-700'   },
  accepted:  { label: 'مقبول',      color: 'bg-emerald-100 text-emerald-700' },
  rejected:  { label: 'مرفوض',      color: 'bg-red-100 text-red-700'        },
};

const GROUP_OPTIONS = [
  { value: '',          label: 'بدون تجميع'   },
  { value: 'status',   label: 'حسب الحالة'    },
  { value: 'program',  label: 'حسب البرنامج'  },
];

// ── Student Card (card view) ──────────────────────────────────────────────────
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
          <Calendar size={11} />{new Date(s.interview_date).toLocaleString('ar', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </p>
      )}
      <button onClick={onManage}
        className="w-full text-center text-xs font-black text-emerald-700 bg-emerald-50 hover:bg-emerald-100 py-2 rounded-xl transition">
        إدارة
      </button>
    </div>
  );
}

// ── Main page (needs Suspense for useSearchParams) ────────────────────────────
function ImamStudentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [allStudents, setAllStudents]     = useState<any[]>([]);
  const [programs, setPrograms]           = useState<any[]>([]);
  const [programFilter, setProgramFilter] = useState<string>(searchParams.get('program') || '');
  const [search, setSearch]               = useState('');
  const [statusFilter, setStatusFilter]   = useState('');
  const [groupBy, setGroupBy]             = useState('');
  const [viewMode, setViewMode]           = useState<'table' | 'card'>('table');

  // Bulk
  const [checkedIds, setCheckedIds]   = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus]   = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);

  // Manage modal
  const [selected, setSelected]         = useState<any>(null);
  const [interviewDate, setInterviewDate] = useState('');
  const [saving, setSaving]             = useState(false);
  const [newPwd, setNewPwd]             = useState('');
  const [pwdSaving, setPwdSaving]       = useState(false);

  const [toast, setToast] = useState<any>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("imam_token")}` } });
  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, message: msg }); setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!localStorage.getItem("imam_token")) { router.push("/imam/login"); return; }
    Promise.all([
      apiClient.get("/api/students/", auth()),
      apiClient.get("/api/programs/", auth()),
    ]).then(([s, p]) => { setAllStudents(s.data); setPrograms(p.data); })
      .catch(() => router.push("/imam/login"));
  }, []);

  const load = () =>
    apiClient.get("/api/students/", auth()).then(r => setAllStudents(r.data)).catch(() => {});

  // ── Filtered list ──
  const filtered = allStudents.filter(s => {
    if (programFilter && String(s.program) !== String(programFilter)) return false;
    if (statusFilter && s.status !== statusFilter) return false;
    if (search && !s.full_name.includes(search) && !s.email.includes(search) && !(s.candidate_code || '').includes(search)) return false;
    return true;
  });

  // ── Grouping ──
  const grouped: { key: string; label: string; items: any[] }[] = (() => {
    if (!groupBy) return [{ key: 'all', label: '', items: filtered }];
    if (groupBy === 'status') {
      return Object.entries(STATUS_LABELS)
        .map(([k, v]) => ({ key: k, label: v.label, items: filtered.filter(s => s.status === k) }))
        .filter(g => g.items.length > 0);
    }
    if (groupBy === 'program') {
      const byProgram: Record<string, any[]> = {};
      filtered.forEach(s => {
        const key = s.program_name || 'بدون برنامج';
        if (!byProgram[key]) byProgram[key] = [];
        byProgram[key].push(s);
      });
      return Object.entries(byProgram).map(([k, v]) => ({ key: k, label: k, items: v }));
    }
    return [{ key: 'all', label: '', items: filtered }];
  })();

  const selectedProgram = programs.find(p => String(p.id) === String(programFilter));

  // ── Checks ──
  const allChecked = filtered.length > 0 && filtered.every(s => checkedIds.has(s.id));
  const acceptedChecked = filtered.filter(s => checkedIds.has(s.id) && s.status === 'accepted').length;
  const toggleCheck = (id: string) => setCheckedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setCheckedIds(allChecked ? new Set() : new Set(filtered.map(s => s.id)));

  // ── Bulk actions ──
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
      showToast('success', `تم إرسال الإشعار لـ ${res.data.queued} طالب مقبول.`);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل.'); }
    finally { setBulkLoading(false); }
  };

  // ── Single manage ──
  const handleApprove = async (id: string, status: string) => {
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${id}/approve/`, { status }, auth());
      showToast('success', 'تم تحديث الحالة.'); load(); setSelected(null);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت.'); }
    finally { setSaving(false); }
  };

  const handleSetInterview = async () => {
    if (!selected || !interviewDate) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/set-interview/`, { interview_date: interviewDate }, auth());
      showToast('success', 'تم تحديد الموعد وإرسال الإشعار.'); load(); setSelected(null);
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

  const openManage = (s: any) => { setSelected(s); setInterviewDate(s.interview_date ? s.interview_date.slice(0, 16) : ''); setNewPwd(''); };

  return (
    <PageShell sidebar={<ImamSidebar />} title="الطلاب">
      <Toast toast={toast} />

      {/* Header */}
      <div className="mb-5">
        <h1 className="text-2xl font-black text-neutral-900">الطلاب</h1>
        <p className="text-neutral-500 text-sm">
          {selectedProgram ? `برنامج: ${selectedProgram.name}` : 'جميع البرامج'} — {filtered.length} طالب
        </p>
      </div>

      {/* Program tabs */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
        <button onClick={() => { setProgramFilter(''); setCheckedIds(new Set()); }}
          className={`flex-shrink-0 px-4 py-2 rounded-xl font-bold text-sm transition ${!programFilter ? 'bg-emerald-600 text-white' : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'}`}>
          الكل ({allStudents.length})
        </button>
        {programs.map(p => {
          const count = allStudents.filter(s => String(s.program) === String(p.id)).length;
          return (
            <button key={p.id} onClick={() => { setProgramFilter(String(p.id)); setCheckedIds(new Set()); }}
              className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-sm transition ${String(programFilter) === String(p.id) ? 'bg-emerald-600 text-white' : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'}`}>
              <BookOpen size={13} />{p.name} ({count})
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
            { v: selectedProgram.review_count,     l: 'مراجعة', c: 'text-purple',      b: 'bg-purple/10'  },
            { v: selectedProgram.interview_count,  l: 'مقابلة', c: 'text-indigo-600',  b: 'bg-indigo-50'  },
            { v: selectedProgram.accepted_count,   l: 'مقبول',  c: 'text-emerald-600', b: 'bg-emerald-50' },
            { v: selectedProgram.rejected_count,   l: 'مرفوض',  c: 'text-red-500',     b: 'bg-red-50'     },
          ].map(({ v, l, c, b }) => (
            <div key={l} className={`${b} rounded-xl p-2.5 text-center`}>
              <p className={`text-xl font-black ${c}`}>{v ?? 0}</p>
              <p className="text-xs text-neutral-400 font-bold">{l}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search + filters + view toggle */}
      <div className="bg-white rounded-[20px] border border-neutral-200 mb-3 p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="بحث بالاسم أو البريد أو الرمز..."
              className="w-full pr-9 pl-3 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
          </div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none min-w-[120px]">
            <option value="">كل الحالات</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select value={groupBy} onChange={e => setGroupBy(e.target.value)}
            className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none min-w-[130px]">
            {GROUP_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {/* View toggle */}
          <div className="flex items-center gap-1 border border-neutral-200 rounded-xl p-1 bg-neutral-50">
            <button onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition ${viewMode === 'table' ? 'bg-white text-emerald-600 shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}>
              <Table2 size={16} />
            </button>
            <button onClick={() => setViewMode('card')}
              className={`p-1.5 rounded-lg transition ${viewMode === 'card' ? 'bg-white text-emerald-600 shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}>
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>
      </div>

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
          {acceptedChecked > 0 && (
            <button onClick={handleBulkNotify} disabled={bulkLoading}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm disabled:opacity-60 transition hover:bg-indigo-700">
              {bulkLoading ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
              إشعار المقبولين ({acceptedChecked})
            </button>
          )}
        </div>
      )}

      {/* Student list — grouped */}
      {grouped.map(group => (
        <div key={group.key} className="mb-5">
          {groupBy && group.label && (
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-xs font-black px-3 py-1 rounded-full ${groupBy === 'status' ? (STATUS_LABELS[group.key]?.color || 'bg-neutral-100 text-neutral-500') : 'bg-neutral-100 text-neutral-600'}`}>
                {group.label} ({group.items.length})
              </span>
            </div>
          )}

          {/* Table view */}
          {viewMode === 'table' && (
            <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm" dir="rtl">
                  <thead className="bg-neutral-50 border-b border-neutral-200">
                    <tr>
                      <th className="px-3 py-3 w-10">
                        {!groupBy && (
                          <button onClick={toggleAll} className="text-neutral-400 hover:text-emerald-600 transition">
                            {allChecked ? <CheckSquare size={16} className="text-emerald-600" /> : <Square size={16} />}
                          </button>
                        )}
                        {groupBy && (
                          <input type="checkbox"
                            checked={group.items.length > 0 && group.items.every(s => checkedIds.has(s.id))}
                            onChange={() => {
                              const allG = group.items.every(s => checkedIds.has(s.id));
                              setCheckedIds(prev => {
                                const n = new Set(prev);
                                group.items.forEach(s => allG ? n.delete(s.id) : n.add(s.id));
                                return n;
                              });
                            }}
                            className="rounded" />
                        )}
                      </th>
                      {['الاسم', 'البريد', 'البرنامج', 'الحالة', 'موعد المقابلة', 'إجراء'].map(h =>
                        <th key={h} className="px-4 py-3 text-right text-xs font-black text-neutral-500">{h}</th>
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
                        <td className="px-4 py-3 font-bold text-neutral-900">{s.full_name}</td>
                        <td className="px-4 py-3 text-neutral-500 text-xs">{s.email}</td>
                        <td className="px-4 py-3 text-neutral-500 text-xs">{s.program_name || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_LABELS[s.status]?.color || ''}`}>
                            {STATUS_LABELS[s.status]?.label || s.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-neutral-500 text-xs">
                          {s.interview_date ? new Date(s.interview_date).toLocaleString('ar', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <button onClick={() => openManage(s)}
                            className="text-emerald-600 font-bold text-xs hover:underline">إدارة</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {group.items.length === 0 && <div className="text-center py-10 text-neutral-400 font-bold text-sm">لا توجد نتائج</div>}
              </div>
            </div>
          )}

          {/* Card view */}
          {viewMode === 'card' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {group.items.map(s => (
                <StudentCard key={s.id} s={s}
                  checked={checkedIds.has(s.id)}
                  onCheck={() => toggleCheck(s.id)}
                  onManage={() => openManage(s)} />
              ))}
              {group.items.length === 0 && <div className="col-span-4 text-center py-10 text-neutral-400 font-bold text-sm">لا توجد نتائج</div>}
            </div>
          )}
        </div>
      ))}

      {/* ── Manage modal ── */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-black text-neutral-900">{selected.full_name}</h2>
                <p className="text-sm text-neutral-500">{selected.program_name || '—'}</p>
                {selected.interview_date && (
                  <p className="text-xs text-indigo-600 font-bold mt-1">
                    📅 موعد مقترح: {new Date(selected.interview_date).toLocaleString('ar')}
                  </p>
                )}
              </div>
              <button onClick={() => setSelected(null)}><XCircle size={20} className="text-neutral-400" /></button>
            </div>

            {/* Status buttons */}
            <div>
              <p className="text-xs font-black text-neutral-400 mb-2">تغيير الحالة</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ['review',    'قيد المراجعة', 'bg-purple text-white'],
                  ['accepted',  'قبول',          'bg-emerald-500 text-white'],
                  ['rejected',  'رفض',           'bg-red-500 text-white'],
                  ['interview', 'مقابلة',        'bg-indigo-100 text-indigo-700'],
                  ['waiting',   'انتظار',        'bg-amber-100 text-amber-700'],
                ].map(([s, l, cls]) => (
                  <button key={s} onClick={() => handleApprove(selected.id, s)} disabled={saving}
                    className={`px-3 py-2 rounded-xl font-bold text-sm transition disabled:opacity-60 ${cls}`}>{l}</button>
                ))}
              </div>
            </div>

            {/* Interview date */}
            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-bold text-neutral-600 mb-2">تأكيد موعد المقابلة</p>
              <input type="datetime-local" value={interviewDate} onChange={e => setInterviewDate(e.target.value)}
                min={selected.program_registration_start ? toInputDT(selected.program_registration_start) : undefined}
                max={selected.program_registration_end ? toInputDT(selected.program_registration_end) : undefined}
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30 mb-2" />
              {selected.program_registration_start && (
                <p className="text-xs text-neutral-400 mb-3">
                  ضمن فترة البرنامج: {toInputDT(selected.program_registration_start)} ← {toInputDT(selected.program_registration_end)}
                </p>
              )}
              <button onClick={handleSetInterview} disabled={saving || !interviewDate}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 transition">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Calendar size={15} />}
                تأكيد الموعد وإرسال الإشعار
              </button>
            </div>

            {/* Reset password */}
            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-bold text-neutral-600 mb-2">إعادة تعيين كلمة المرور</p>
              <div className="flex gap-2">
                <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)}
                  placeholder="كلمة مرور جديدة (6+)"
                  className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
                <button onClick={handleResetPassword} disabled={pwdSaving || newPwd.length < 6}
                  className="px-4 py-2 bg-neutral-800 text-white rounded-xl font-bold text-sm disabled:opacity-50 hover:bg-neutral-900 transition">
                  {pwdSaving ? <Loader2 size={14} className="animate-spin" /> : 'تعيين'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

export default function ImamStudentsPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" /></div>}>
      <ImamStudentsPage />
    </Suspense>
  );
}
