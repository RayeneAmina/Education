"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search, Calendar, XCircle, Loader2, Pencil, Trash2,
  BookOpen, Mail, CheckSquare, Square, Bell, MailWarning, SendHorizonal, History, StickyNote,
} from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

function toInputDT(iso: string) { return iso ? iso.slice(0, 16) : ''; }

const GROUP_OPTIONS = [
  { value: '',       label: 'بدون تجميع'        },
  { value: 'status', label: 'حسب الحالة'         },
  { value: 'program',label: 'حسب البرنامج'       },
  { value: 'name',   label: 'حسب الاسم (مكررات)' },
];

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'قيد التحقق', color: 'bg-neutral-100 text-neutral-500' },
  verified: { label: 'مفعّل', color: 'bg-blue-100 text-blue-700' },
  waiting: { label: 'انتظار', color: 'bg-amber-100 text-amber-700' },
  review: { label: 'معالجة', color: 'bg-purple/10 text-purple' },
  interview: { label: 'مقابلة', color: 'bg-indigo-100 text-indigo-700' },
  absent:    { label: 'غائب',   color: 'bg-orange-100 text-orange-700' },
  accepted: { label: 'مقبول', color: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'مرفوض', color: 'bg-red-100 text-red-700' },
};

const EDUCATION_LEVELS = ['الثالثة ثانوي', 'تعليم جامعي'];
const SOCIAL_STATUSES = ['متزوج', 'غير متزوج'];

const PROF_STATUSES = ['طالب', 'موظف', 'عامل حر', 'بدون عمل', 'متقاعد'];

const EMPTY_EDIT = {
  full_name: '', email: '', phone: '', gender: '',
  birth_date: '', birth_place: '', current_address: '',
  education_level: '', university_major: '', social_status: '',
  professional_status: '', profession_detail: '', quran_hizbs: 0,
  center_programs: 'لا', previous_batches: 'لا',
  active_member: 'لا', memorized_texts: 'لا',
  status: '', notes: '',
};

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-black text-neutral-500 mb-1">{label}</label>
      {children}
    </div>
  );
}
function I(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 ${props.className ?? ''}`} />;
}
function Sel(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />;
}

function AdminStudentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [programFilter, setProgramFilter] = useState<string>(searchParams.get('program') || '');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [groupBy, setGroupBy] = useState('');
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);
  const [interviewDate, setIDate] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editData, setEditData] = useState({ ...EMPTY_EDIT });
  const [saving, setSaving] = useState(false);
  const [newPwd, setNewPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pendingStatus, setPendingStatus] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [toast, setToast] = useState<any>(null);
  const [notesFilter, setNotesFilter] = useState('');
  const [detailTab, setDetailTab] = useState<'info' | 'activity'>('info');
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });
  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) { router.push("/admin/login"); return; }
    load();
    apiClient.get("/api/programs/", auth()).then(r => setPrograms(r.data)).catch(() => { });
  }, []);

  const load = () =>
    apiClient.get("/api/students/", auth())
      .then(r => { setAllStudents(r.data); setCheckedIds(new Set()); })
      .catch(() => router.push("/admin/login"));

  // Derived filtered list
  const filtered = allStudents.filter(s => {
    if (programFilter && String(s.program) !== String(programFilter)) return false;
    if (statusFilter && s.status !== statusFilter) return false;
    if (genderFilter && s.gender !== genderFilter) return false;
    if (notesFilter && !(s.notes || '').includes(notesFilter)) return false;
    if (search && !s.full_name.includes(search) && !s.email.includes(search) && !(s.candidate_code || '').includes(search)) return false;
    return true;
  });

  const grouped: { key: string; label: string; isDuplicate: boolean; items: any[] }[] = (() => {
    if (!groupBy) return [{ key: 'all', label: '', isDuplicate: false, items: filtered }];
    if (groupBy === 'status') {
      return Object.entries(STATUS_LABELS)
        .map(([k, v]) => ({ key: k, label: v.label, isDuplicate: false, items: filtered.filter(s => s.status === k) }))
        .filter(g => g.items.length > 0);
    }
    if (groupBy === 'program') {
      const byProg: Record<string, any[]> = {};
      filtered.forEach(s => {
        const key = s.program_name || 'بدون برنامج';
        if (!byProg[key]) byProg[key] = [];
        byProg[key].push(s);
      });
      return Object.entries(byProg).map(([k, v]) => ({ key: k, label: k, isDuplicate: false, items: v }));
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
        .map(([k, v]) => ({ key: k, label: k, isDuplicate: v.length > 1, items: v }));
    }
    return [{ key: 'all', label: '', isDuplicate: false, items: filtered }];
  })();

  const selectedProgram = programs.find(p => String(p.id) === String(programFilter));
  const allChecked = filtered.length > 0 && filtered.every(s => checkedIds.has(s.id));
  const someChecked = checkedIds.size > 0;
  const notifiableChecked = filtered.filter(s => checkedIds.has(s.id) && (s.status === 'accepted' || s.status === 'rejected') && !s.result_notified).length;
  const unverifiedChecked = filtered.filter(s => checkedIds.has(s.id) && !s.email_verified).length;

  const toggleCheck = (id: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };
  const toggleAll = () => {
    if (allChecked) setCheckedIds(new Set());
    else setCheckedIds(new Set(filtered.map(s => s.id)));
  };

  // ── Bulk status change ──
  const handleBulkStatus = async () => {
    if (!bulkStatus || checkedIds.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post('/api/students/bulk-status/', { ids: [...checkedIds], status: bulkStatus }, auth());
      showToast('success', `تم تحديث حالة ${res.data.updated} طالب.`);
      load(); setBulkStatus('');
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
    finally { setBulkLoading(false); }
  };

  // ── Bulk notify accepted ──
  const handleBulkNotify = async () => {
    if (checkedIds.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post('/api/students/bulk-notify/', { ids: [...checkedIds] }, auth());
      showToast('success', `تم إشعار ${res.data.notified} طالب بالنتيجة.`);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل الإرسال.'); }
    finally { setBulkLoading(false); }
  };

  const handleResendVerification = async () => {
    const ids = filtered.filter(s => checkedIds.has(s.id) && !s.email_verified).map(s => s.id);
    if (ids.length === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post('/api/students/resend-verification/', { ids }, auth());
      showToast('success', `تم إرسال بريد التفعيل لـ ${res.data.sent} طالب.`);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل الإرسال.'); }
    finally { setBulkLoading(false); }
  };

  // ── Notify single student ──
  const handleNotifyOne = async (id: string) => {
    setSaving(true);
    try {
      const res = await apiClient.post('/api/students/bulk-notify/', { ids: [id] }, auth());
      showToast('success', 'تم إشعار الطالب بالنتيجة.');
      load();
      setSelected(prev => prev ? { ...prev, result_notified: true } : prev);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل الإرسال.'); }
    finally { setSaving(false); }
  };

  // ── Save note ──
  const handleSaveNote = async () => {
    if (!selected) return;
    setNoteSaving(true);
    try {
      const res = await apiClient.patch(`/api/students/${selected.id}/approve/`, { status: selected.status, notes: noteText }, auth());
      showToast('success', 'تم حفظ الملاحظة.');
      setSelected((prev: any) => prev ? { ...prev, notes: res.data.notes } : prev);
      load();
    } catch (e: any) { showToast('error', 'فشل الحفظ.'); }
    finally { setNoteSaving(false); }
  };

  // ── Single approve ──
  const handleApprove = async (id: string, newStatus: string, reason = '') => {
    setSaving(true);
    try {
      const res = await apiClient.patch(`/api/students/${id}/approve/`, { status: newStatus, rejection_reason: reason }, auth());
      showToast('success', 'تم تحديث الحالة.');
      setSelected((prev: any) => prev ? { ...prev, ...res.data } : prev);
      setPendingStatus(''); setRejectionReason('');
      load();
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
    finally { setSaving(false); }
  };

  // ── Set interview ──
  const handleSetInterview = async () => {
    if (!selected || !interviewDate) return;
    setSaving(true);
    try {
      const res = await apiClient.patch(`/api/students/${selected.id}/set-interview/`, { interview_date: interviewDate }, auth());
      showToast('success', 'تم تحديد موعد المقابلة وإرسال الإشعار.');
      setSelected((prev: any) => prev ? { ...prev, ...res.data } : prev);
      load();
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
    finally { setSaving(false); }
  };

  // ── Reset password ──
  const handleResetPassword = async () => {
    if (!selected || newPwd.length < 6) return;
    setPwdSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/reset-password/`, { password: newPwd }, auth());
      showToast('success', 'تم تغيير كلمة المرور بنجاح.');
      setNewPwd('');
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل تغيير كلمة المرور.'); }
    finally { setPwdSaving(false); }
  };

  // ── Edit ──
  const openEdit = (s: any) => {
    setEditData({
      full_name: s.full_name || '', email: s.email || '', phone: s.phone || '',
      gender: s.gender || '', birth_date: s.birth_date || '', birth_place: s.birth_place || '',
      current_address: s.current_address || '', education_level: s.education_level || '',
      university_major: s.university_major || '', social_status: s.social_status || '',
      professional_status: s.professional_status || '',
      profession_detail: s.profession_detail || '',
      quran_hizbs: s.quran_hizbs || 0,
      center_programs: s.center_programs || 'لا', previous_batches: s.previous_batches || 'لا',
      active_member: s.active_member || 'لا', memorized_texts: s.memorized_texts || 'لا',
      status: s.status || '', notes: s.notes || '',
    });
    setSelected(s); setEditOpen(true);
  };

  const handleEdit = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/`, editData, auth());
      showToast('success', 'تم تحديث بيانات الطالب.');
      load(); setEditOpen(false); setSelected(null);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل التحديث.'); }
    finally { setSaving(false); }
  };

  // ── Delete ──
  const handleDelete = async (s: any) => {
    if (!confirm(`هل أنت متأكد من حذف تسجيل "${s.full_name}" من هذا البرنامج؟`)) return;
    setSaving(true);
    try {
      await apiClient.delete(`/api/students/${s.id}/`, auth());
      showToast('success', 'تم حذف التسجيل.');
      load();
    } catch { showToast('error', 'فشل الحذف.'); }
    finally { setSaving(false); }
  };

  const ed = (field: string) => (e: any) => setEditData(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <PageShell sidebar={<AdminSidebar />} title="الطلاب">
      <Toast toast={toast} />

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black text-neutral-900">الطلاب</h1>
        <p className="text-neutral-500 text-sm">
          {selectedProgram ? `برنامج: ${selectedProgram.name}` : 'جميع البرامج'} — {filtered.length} طالب
        </p>
      </div>

      {/* Program tabs */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
        <button
          onClick={() => { setProgramFilter(''); setCheckedIds(new Set()); }}
          className={`flex-shrink-0 px-4 py-2 rounded-xl font-bold text-sm transition ${!programFilter ? 'bg-purple text-white' : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'
            }`}>
          الكل ({allStudents.length})
        </button>
        {programs.map(p => {
          const count = allStudents.filter(s => String(s.program) === String(p.id)).length;
          return (
            <button key={p.id}
              onClick={() => { setProgramFilter(String(p.id)); setCheckedIds(new Set()); }}
              className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-sm transition ${String(programFilter) === String(p.id)
                ? 'bg-purple text-white'
                : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'
                }`}>
              <BookOpen size={13} />{p.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Program stats banner */}
      {selectedProgram && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
          {[
            { v: selectedProgram.registered_count, l: 'مسجّل', c: 'text-blue-600', b: 'bg-blue-50' },
            { v: selectedProgram.waiting_count, l: 'انتظار', c: 'text-amber-600', b: 'bg-amber-50' },
            { v: selectedProgram.review_count, l: 'معالجة', c: 'text-purple', b: 'bg-purple/10' },
            { v: selectedProgram.interview_count, l: 'مقابلة', c: 'text-indigo-600', b: 'bg-indigo-50' },
            { v: selectedProgram.accepted_count, l: 'مقبول', c: 'text-emerald-600', b: 'bg-emerald-50' },
            { v: selectedProgram.rejected_count, l: 'غير مقبول', c: 'text-red-500', b: 'bg-red-50' },
          ].map(({ v, l, c, b }) => (
            <div key={l} className={`${b} rounded-xl p-2.5 text-center`}>
              <p className={`text-xl font-black ${c}`}>{v ?? 0}</p>
              <p className="text-xs text-neutral-400 font-bold">{l}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search + status filter */}
      <div className="bg-white rounded-[20px] border border-neutral-200 mb-3 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            type="search" placeholder="ابحث بالاسم أو البريد أو الرمز..."
            className="w-full pr-9 pl-4 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30">
          <option value="">كل الحالات</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={genderFilter} onChange={e => setGenderFilter(e.target.value)}
          className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30">
          <option value="">كل الجنسين</option>
          <option value="ذكر">ذكر</option>
          <option value="أنثى">أنثى</option>
        </select>
        <div className="relative">
          <StickyNote size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none" />
          <input value={notesFilter} onChange={e => setNotesFilter(e.target.value)}
            placeholder="بحث في الملاحظات..."
            className="pr-8 pl-4 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-300/50 focus:border-amber-400 w-44" />
        </div>
        <select value={groupBy} onChange={e => setGroupBy(e.target.value)}
          className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30">
          {GROUP_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Bulk action bar */}
      {someChecked && (
        <div className="bg-purple/5 border border-purple/20 rounded-[16px] p-3 mb-3 flex flex-wrap items-center gap-3" dir="rtl">
          <span className="text-sm font-black text-purple">{checkedIds.size} محدد</span>
          <div className="flex items-center gap-2 flex-1 flex-wrap">
            <select value={bulkStatus} onChange={e => setBulkStatus(e.target.value)}
              className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none flex-1 min-w-[140px]">
              <option value="">تغيير الحالة إلى...</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <button onClick={handleBulkStatus} disabled={!bulkStatus || bulkLoading}
              className="flex items-center gap-1.5 px-4 py-2 bg-purple text-white rounded-xl font-bold text-sm disabled:opacity-60 transition hover:bg-purple/90">
              {bulkLoading ? <Loader2 size={14} className="animate-spin" /> : <CheckSquare size={14} />}
              تطبيق
            </button>
            {notifiableChecked > 0 && (
              <button onClick={handleBulkNotify} disabled={bulkLoading}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-sm disabled:opacity-60 transition hover:bg-emerald-700">
                {bulkLoading ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
                إشعار بالنتائج ({notifiableChecked})
              </button>
            )}
            {unverifiedChecked > 0 && (
              <button onClick={handleResendVerification} disabled={bulkLoading}
                className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 text-white rounded-xl font-bold text-sm disabled:opacity-60 transition hover:bg-amber-600">
                {bulkLoading ? <Loader2 size={14} className="animate-spin" /> : <SendHorizonal size={14} />}
                إرسال بريد التفعيل ({unverifiedChecked})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm" dir="rtl">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr>
                <th className="px-3 py-3 w-10">
                  <button onClick={toggleAll} className="text-neutral-400 hover:text-purple transition">
                    {allChecked ? <CheckSquare size={16} className="text-purple" /> : <Square size={16} />}
                  </button>
                </th>
                {['الاسم', 'البريد الإلكتروني', 'البرنامج', 'الحالة', 'الرمز', 'تاريخ التسجيل', 'إجراءات'].map(h =>
                  <th key={h} className="px-4 py-3 text-right text-xs font-black text-neutral-500">{h}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {grouped.map(group => (<>
                {groupBy && group.label && (
                  <tr key={`hdr-${group.key}`}>
                    <td colSpan={8} className="px-4 py-2 bg-neutral-50 border-b border-neutral-200">
                      <span className={`text-xs font-black px-3 py-1 rounded-full inline-flex items-center gap-1 ${
                        groupBy === 'status' ? (STATUS_LABELS[group.key]?.color || 'bg-neutral-100 text-neutral-500') :
                        group.isDuplicate ? 'bg-red-100 text-red-700' :
                        'bg-neutral-100 text-neutral-600'
                      }`}>
                        {group.label} ({group.items.length})
                        {group.isDuplicate && <span>⚠ مكرر</span>}
                      </span>
                    </td>
                  </tr>
                )}
                {group.items.map(s => (
                <tr key={s.id} className={`hover:bg-neutral-50 transition-colors ${checkedIds.has(s.id) ? 'bg-purple/5' : ''}`}>
                  <td className="px-3 py-3">
                    <button onClick={() => toggleCheck(s.id)} className="text-neutral-400 hover:text-purple transition">
                      {checkedIds.has(s.id) ? <CheckSquare size={16} className="text-purple" /> : <Square size={16} />}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-bold text-neutral-900">
                    <div className="flex items-center gap-1.5">
                      {s.full_name}
                      {!s.email_verified && (
                        <span title="البريد غير مفعّل" className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-100 text-amber-600 rounded-full text-[10px] font-bold flex-shrink-0">
                          <MailWarning size={10} />غ.مفعّل
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">{s.email}</td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">{s.program_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-bold ${STATUS_LABELS[s.status]?.color || ''}`}>
                      {STATUS_LABELS[s.status]?.label || s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-500 font-mono text-xs">{s.candidate_code || '—'}</td>
                  <td className="px-4 py-3 text-neutral-400 text-xs">{new Date(s.student_created_at || s.created_at).toLocaleDateString('ar')}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setSelected(s); setIDate(s.interview_date ? s.interview_date.slice(0, 16) : ''); setEditOpen(false); setNoteText(s.notes || ''); setPendingStatus(''); setRejectionReason(''); setDetailTab('info'); setActivityLogs([]); }}
                        className="p-1.5 text-neutral-400 hover:text-purple hover:bg-purple/10 rounded-lg transition text-xs font-bold">
                        إدارة
                      </button>
                      <button onClick={() => openEdit(s)}
                        className="p-1.5 text-neutral-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => handleDelete(s)}
                        className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              </>))}
            </tbody>
          </table>
          {filtered.length === 0 && <div className="text-center py-12 text-neutral-400 font-bold">لا توجد نتائج</div>}
        </div>
      </div>

      {/* ── Manage modal (full-screen) ── */}
      {selected && !editOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-6" dir="rtl">
          <div className="bg-white w-full h-full rounded-[20px] flex flex-col overflow-hidden shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-purple/10 rounded-2xl flex items-center justify-center text-purple font-black text-lg flex-shrink-0">
                  {selected.full_name?.[0]}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-black text-neutral-900 truncate">{selected.full_name}</h2>
                  <div className="flex items-center gap-2 text-xs text-neutral-400 flex-wrap">
                    <span>{selected.email}</span>
                    <span>·</span>
                    <span>{selected.program_name || '—'}</span>
                    {selected.candidate_code && <span className="text-purple font-black">{selected.candidate_code}</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button onClick={() => { (document.activeElement as HTMLElement)?.blur(); setSelected(null); setEditOpen(false); setPendingStatus(''); setRejectionReason(''); }}
                  className="p-2 rounded-xl hover:bg-neutral-100 transition">
                  <XCircle size={20} className="text-neutral-400" />
                </button>
              </div>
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
                  className={`px-4 py-3 text-sm font-black border-b-2 transition mr-2 ${detailTab === t ? 'border-purple text-purple' : 'border-transparent text-neutral-400 hover:text-neutral-600'}`}>
                  {t === 'activity' && <History size={13} className="inline ml-1" />}{lbl}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">

              {/* Activity log tab */}
              {detailTab === 'activity' && (
                <div className="space-y-3">
                  {activityLoading ? (
                    <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-purple" /></div>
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

              {/* Info grid tab */}
              {detailTab === 'info' && (<>

              {/* Info grid */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { label: 'البريد',            value: selected.email },
                  { label: 'الهاتف',            value: selected.phone },
                  { label: 'الجنس',             value: selected.gender },
                  { label: 'تاريخ الميلاد',     value: selected.birth_date },
                  { label: 'مكان الميلاد',      value: selected.birth_place },
                  { label: 'العنوان',            value: selected.current_address },
                  { label: 'الحالة الاجتماعية', value: selected.social_status },
                  { label: 'الوضع المهني',      value: selected.professional_status },
                  { label: 'تفاصيل المهنة',      value: selected.profession_detail },
                  { label: 'المستوى الدراسي',   value: selected.education_level },
                  { label: 'التخصص',            value: selected.university_major },
                  { label: 'أحزاب القرآن',     value: selected.quran_hizbs != null ? `${selected.quran_hizbs} حزب` : null },
                  { label: 'مشارك في برامج المركز', value: selected.center_programs },
                  { label: 'دورات سابقة',      value: selected.previous_batches },
                  { label: 'عضو ناشط في مؤسسة',  value: selected.active_member },
                  { label: 'يحفظ شيئاً من المتون', value: selected.memorized_texts },
                  {
                    label: 'الوثيقة المرفقة',
                    value: selected.document ? (
                      <a href={selected.document} target="_blank" rel="noopener noreferrer" className="text-purple hover:underline font-bold flex items-center gap-1 mt-0.5">
                        تحميل / عرض الوثيقة
                      </a>
                    ) : null
                  },
                ].filter(f => f.value).map(({ label, value }) => (
                  <div key={label} className="bg-neutral-50 rounded-xl px-3 py-2.5">
                    <p className="text-[10px] text-neutral-400 font-bold">{label}</p>
                    <p className="text-xs text-neutral-800 font-medium break-words">{value}</p>
                  </div>
                ))}
              </div>

              {/* Interview date */}
              {selected.interview_date && (
                <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-200 rounded-2xl px-4 py-3">
                  <Calendar size={16} className="text-indigo-500 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs text-indigo-400 font-bold">موعد المقابلة</p>
                    <p className="text-sm text-indigo-700 font-black">
                      {new Date(selected.interview_date).toLocaleString('ar', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  {selected.status === 'interview' && (
                    <button onClick={() => handleApprove(selected.id, 'absent')} disabled={saving}
                      className="px-3 py-1.5 bg-orange-100 text-orange-700 rounded-xl font-bold text-xs hover:bg-orange-200 disabled:opacity-60 transition">
                      تغيب
                    </button>
                  )}
                </div>
              )}
              {selected.status === 'absent' && (
                <div className="bg-orange-50 border border-orange-200 rounded-2xl px-4 py-3 text-sm text-orange-700 font-bold">
                  ⚠ الطالب غائب عن المقابلة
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
                {/* Status change */}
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
                        placeholder="سبب الرفض (اختياري)..." rows={2}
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

                {/* Interview + password */}
                <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
                  <p className="text-sm font-black text-neutral-700">موعد المقابلة</p>
                  <input type="datetime-local" value={interviewDate} onChange={e => setIDate(e.target.value)}
                    min={toInputDT(selected.program_interview_start || selected.program_registration_start || '')}
                    max={toInputDT(selected.program_interview_end || selected.program_registration_end || '')}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                  {(selected.program_interview_start || selected.program_registration_start) && (
                    <p className="text-xs text-neutral-400">
                      فترة المقابلات: {toInputDT(selected.program_interview_start || selected.program_registration_start)} ← {toInputDT(selected.program_interview_end || selected.program_registration_end)}
                    </p>
                  )}
                  <button onClick={handleSetInterview} disabled={saving || !interviewDate}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Calendar size={14} />}
                    تحديد الموعد وإرسال الإشعار
                  </button>
                  <div className="border-t border-neutral-100 pt-3">
                    <p className="text-xs font-black text-neutral-500 mb-2">إعادة تعيين كلمة المرور</p>
                    <div className="flex gap-2">
                      <input type="password" autoComplete="new-password" value={newPwd} onChange={e => setNewPwd(e.target.value)}
                        placeholder="كلمة مرور جديدة (6+)"
                        className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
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

      {/* ── Edit modal ── */}
      {editOpen && selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-black text-neutral-900">تعديل بيانات الطالب</h2>
              <button onClick={() => { (document.activeElement as HTMLElement)?.blur(); setEditOpen(false); setSelected(null); }}>
                <XCircle size={20} className="text-neutral-400" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <F label="الاسم الكامل"><I value={editData.full_name} onChange={ed('full_name')} /></F>
              <F label="البريد الإلكتروني"><I type="email" value={editData.email} onChange={ed('email')} /></F>
              <F label="رقم الهاتف"><I value={editData.phone} onChange={ed('phone')} /></F>
              <F label="الجنس">
                <Sel value={editData.gender} onChange={ed('gender')}>
                  <option value="">—</option>
                  <option value="ذكر">ذكر</option>
                  <option value="أنثى">أنثى</option>
                </Sel>
              </F>
              <F label="تاريخ الازدياد"><I type="date" value={editData.birth_date} onChange={ed('birth_date')} /></F>
              <F label="مكان الازدياد"><I value={editData.birth_place} onChange={ed('birth_place')} /></F>
              <F label="عنوان الإقامة"><I value={editData.current_address} onChange={ed('current_address')} /></F>
              <F label="المستوى الدراسي">
                <Sel value={editData.education_level} onChange={ed('education_level')}>
                  <option value="">—</option>
                  {EDUCATION_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
                </Sel>
              </F>
              <F label="التخصص الجامعي"><I value={editData.university_major} onChange={ed('university_major')} /></F>
              <F label="الحالة الاجتماعية">
                <Sel value={editData.social_status} onChange={ed('social_status')}>
                  <option value="">—</option>
                  {SOCIAL_STATUSES.map(l => <option key={l} value={l}>{l}</option>)}
                </Sel>
              </F>
              <F label="الحالة المهنية">
                <Sel value={editData.professional_status} onChange={ed('professional_status')}>
                  {['موظف', 'موظفة', 'طالب', 'طالبة', 'متقاعد', 'متقاعدة', 'عامل حر', 'عاملة حرة', 'دون عمل'].map(v => <option key={v} value={v}>{v}</option>)}
                </Sel>
              </F>

              {['موظف', 'موظفة', 'متقاعد', 'متقاعدة', 'عامل حر', 'عاملة حرة'].includes(editData.professional_status) && (
                <F label="تفاصيل المهنة">
                  <I value={editData.profession_detail} onChange={ed('profession_detail')} placeholder="معلم، مهندس، تجارة..." />
                </F>
              )}
              <F label="عدد الأحزاب المحفوظة">
                <I type="number" min={0} max={60} value={editData.quran_hizbs} onChange={ed('quran_hizbs')} />
              </F>

              <F label="مشارك في برامج المركز">
                <Sel value={editData.center_programs} onChange={ed('center_programs')}>
                  <option value="نعم">نعم</option>
                  <option value="لا">لا</option>
                </Sel>
              </F>

              <F label="مشارك في الدفعات السابقة">
                <Sel value={editData.previous_batches} onChange={ed('previous_batches')}>
                  <option value="نعم">نعم</option>
                  <option value="لا">لا</option>
                </Sel>
              </F>

              <F label="عضو ناشط في مؤسسة">
                <Sel value={editData.active_member} onChange={ed('active_member')}>
                  <option value="نعم">نعم</option>
                  <option value="لا">لا</option>
                </Sel>
              </F>

              <F label="يحفظ شيئاً من المتون">
                <Sel value={editData.memorized_texts} onChange={ed('memorized_texts')}>
                  <option value="نعم">نعم</option>
                  <option value="لا">لا</option>
                </Sel>
              </F>

              <F label="الحالة">
                <Sel value={editData.status} onChange={ed('status')}>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </Sel>
              </F>
              <div className="sm:col-span-2">
                <F label="ملاحظات الإدارة">
                  <textarea value={editData.notes} onChange={e => setEditData(p => ({ ...p, notes: e.target.value }))}
                    rows={3}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 resize-none" />
                </F>
              </div>
            </div>
            <div className="flex gap-3 mt-6 pt-4 border-t border-neutral-100">
              <button onClick={handleEdit} disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 bg-purple text-white py-3 rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
                {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                حفظ التعديلات
              </button>
              <button onClick={() => { (document.activeElement as HTMLElement)?.blur(); setEditOpen(false); setSelected(null); }}
                className="px-6 py-3 rounded-xl font-bold text-sm text-neutral-500 hover:bg-neutral-100 transition">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

export default function AdminStudentsPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-purple border-t-transparent rounded-full animate-spin" /></div>}>
      <AdminStudentsPage />
    </Suspense>
  );
}
