"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Pencil, Trash2, CheckCircle, Clock, UserPlus, X,
  Users, Hourglass, ArrowUpCircle, Search, BookOpen, ChevronLeft,
  Calendar, Loader2, CheckSquare, Square, Bell, XCircle,
} from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Program {
  id: number; name: string; description: string;
  registration_start: string; registration_end: string;
  interview_start: string; interview_end: string;
  max_registrations: number; max_waiting_list: number; max_interviews_per_day: number;
  is_active: boolean; is_registration_open: boolean;
  registered_count: number; waiting_count: number; accepted_count: number;
  interview_count: number; review_count: number; rejected_count: number;
  imams_info: { id: number; name: string; email: string }[];
}

// ── Constants ─────────────────────────────────────────────────────────────────
const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: 'قيد التحقق', color: 'bg-neutral-100 text-neutral-500' },
  verified:  { label: 'مفعّل',      color: 'bg-blue-100 text-blue-700'       },
  waiting:   { label: 'انتظار',     color: 'bg-amber-100 text-amber-700'     },
  review:    { label: 'مراجعة',     color: 'bg-purple/10 text-purple'        },
  interview: { label: 'مقابلة',     color: 'bg-indigo-100 text-indigo-700'   },
  accepted:  { label: 'مقبول',      color: 'bg-emerald-100 text-emerald-700' },
  rejected:  { label: 'مرفوض',      color: 'bg-red-100 text-red-700'        },
};

const EDUCATION_LEVELS = ['الثالثة ثانوي', 'تعليم جامعي'];
const SOCIAL_STATUSES  = ['أعزب', 'متزوج', 'مطلق', 'أرمل'];
const PROF_STATUSES    = ['طالب', 'موظف', 'عامل حر', 'بدون عمل', 'متقاعد'];
const EMPTY_EDIT = {
  full_name: '', email: '', phone: '', gender: '', birth_date: '', birth_place: '',
  current_address: '', education_level: '', university_major: '', social_status: '',
  professional_status: '', quran_hizbs: 0, 
  status: '', notes: '', program: '',
};

const PROG_EMPTY = {
  name: '', description: '', registration_start: '', registration_end: '',
  interview_start: '', interview_end: '',
  max_registrations: 100, max_waiting_list: 50, max_interviews_per_day: 10, is_active: true,
};

function toInputDT(iso: string) { return iso ? iso.slice(0, 16) : ''; }

// ── Small helpers ─────────────────────────────────────────────────────────────
function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="block text-xs font-black text-neutral-500 mb-1">{label}</label>{children}</div>;
}
function I(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 ${props.className ?? ''}`} />;
}
function Sel(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />;
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ProgramsPage() {
  const router = useRouter();
  const [programs, setPrograms]           = useState<Program[]>([]);
  const [imamsList, setImamsList]         = useState<any[]>([]);
  const [allStudents, setAllStudents]     = useState<any[]>([]);

  // Program form modal
  const [editModal, setEditModal]         = useState<null | 'new' | Program>(null);
  const [form, setForm]                   = useState({ ...PROG_EMPTY });
  const [assignedImams, setAssignedImams] = useState<{ id: number; name: string; email: string }[]>([]);
  const [selectedImamId, setSelectedImamId] = useState('');

  // Detail panel
  const [detailProgram, setDetailProgram] = useState<Program | null>(null);
  const [detailTab, setDetailTab]         = useState<'students' | 'waiting' | 'imams'>('students');
  const [studentSearch, setStudentSearch] = useState('');
  const [statusFilter, setStatusFilter]   = useState('');

  // Student management inside panel
  const [checkedIds, setCheckedIds]       = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus]       = useState('');
  const [bulkLoading, setBulkLoading]     = useState(false);
  const [manageStudent, setManageStudent] = useState<any | null>(null);
  const [interviewDate, setIDate]         = useState('');
  const [newPwd, setNewPwd]               = useState('');
  const [pwdSaving, setPwdSaving]         = useState(false);
  const [editOpen, setEditOpen]           = useState(false);
  const [editData, setEditData]           = useState({ ...EMPTY_EDIT });

  const [saving, setSaving]               = useState(false);
  const [toast, setToast]                 = useState<any>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });
  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message }); setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!localStorage.getItem("admin_token")) { router.push("/admin/login"); return; }
    load();
    apiClient.get("/api/users/imams/", auth()).then(r => setImamsList(r.data)).catch(() => {});
    apiClient.get("/api/students/", auth()).then(r => setAllStudents(r.data)).catch(() => {});
  }, []);

  const load = (keepDetail = false) =>
    apiClient.get("/api/programs/", auth()).then(r => {
      setPrograms(r.data);
      if (keepDetail && detailProgram) {
        const updated = r.data.find((p: Program) => p.id === detailProgram.id);
        if (updated) setDetailProgram(updated);
      }
    }).catch(() => router.push("/admin/login"));

  const loadStudents = () =>
    apiClient.get("/api/students/", auth()).then(r => setAllStudents(r.data)).catch(() => {});

  // ── Derived lists ──
  const programStudents = detailProgram
    ? allStudents.filter(s => String(s.program) === String(detailProgram.id))
    : [];
  const activeStudents  = programStudents.filter(s => s.status !== 'waiting');
  const waitingStudents = programStudents.filter(s => s.status === 'waiting');

  const applyFilters = (list: any[]) => {
    let r = list;
    if (statusFilter) r = r.filter(s => s.status === statusFilter);
    if (studentSearch) r = r.filter(s =>
      s.full_name.includes(studentSearch) || s.email.includes(studentSearch) || (s.candidate_code || '').includes(studentSearch)
    );
    return r;
  };
  const filteredActive  = applyFilters(activeStudents);
  const filteredWaiting = applyFilters(waitingStudents);

  const allChecked = filteredActive.length > 0 && filteredActive.every(s => checkedIds.has(s.id));
  const acceptedChecked = filteredActive.filter(s => checkedIds.has(s.id) && s.status === 'accepted').length;

  const toggleCheck = (id: string) => setCheckedIds(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next;
  });
  const toggleAll = () => setCheckedIds(allChecked ? new Set() : new Set(filteredActive.map(s => s.id)));

  // ── Program CRUD ──
  const openNew = () => { setForm({ ...PROG_EMPTY }); setAssignedImams([]); setSelectedImamId(''); setEditModal('new'); };
  const openEdit = (p: Program, e: React.MouseEvent) => {
    e.stopPropagation();
    setForm({ name: p.name, description: p.description, registration_start: p.registration_start.slice(0,16), registration_end: p.registration_end.slice(0,16), interview_start: p.interview_start ? p.interview_start.slice(0,16) : '', interview_end: p.interview_end ? p.interview_end.slice(0,16) : '', max_registrations: p.max_registrations, max_waiting_list: p.max_waiting_list, max_interviews_per_day: p.max_interviews_per_day, is_active: p.is_active });
    setAssignedImams(p.imams_info || []); setSelectedImamId(''); setEditModal(p);
  };
  const handleSave = async () => {
    setSaving(true);
    const payload = { ...form, imam_ids: assignedImams.map(i => i.id) };
    try {
      editModal === 'new'
        ? await apiClient.post("/api/programs/", payload, auth())
        : await apiClient.patch(`/api/programs/${(editModal as Program).id}/`, payload, auth());
      showToast("success", "تم الحفظ."); setEditModal(null); load(true);
    } catch (e: any) { showToast("error", e?.response?.data?.detail || "فشلت العملية."); }
    finally { setSaving(false); }
  };
  const handleDeleteProgram = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('هل تريد حذف هذا البرنامج؟')) return;
    try { await apiClient.delete(`/api/programs/${id}/`, auth()); showToast("success", "تم الحذف."); if (detailProgram?.id === id) setDetailProgram(null); load(); }
    catch { showToast("error", "فشل الحذف."); }
  };

  const addImam = () => {
    if (!selectedImamId) return;
    const imam = imamsList.find(i => i.id === +selectedImamId);
    if (!imam || assignedImams.find(a => a.id === imam.id)) return;
    setAssignedImams(prev => [...prev, { id: imam.id, name: `${imam.first_name} ${imam.last_name}`.trim() || imam.email, email: imam.email }]);
    setSelectedImamId('');
  };

  // ── Imam assignment from detail panel ──
  const handleAssignImam = async (imamId: number, action: 'add' | 'remove') => {
    if (!detailProgram) return;
    try {
      await apiClient.post(`/api/programs/${detailProgram.id}/assign-imam/`, { imam_id: imamId, action }, auth());
      showToast('success', action === 'add' ? 'تم التعيين.' : 'تم الإلغاء.'); load(true);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
  };

  // ── Student actions ──
  const handleApprove = async (id: string, status: string) => {
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${id}/approve/`, { status }, auth());
      showToast('success', 'تم تحديث الحالة.'); loadStudents(); setManageStudent(null);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
    finally { setSaving(false); }
  };

  const handleSetInterview = async () => {
    if (!manageStudent || !interviewDate) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${manageStudent.id}/set-interview/`, { interview_date: interviewDate }, auth());
      showToast('success', 'تم تحديد الموعد وإرسال الإشعار.'); loadStudents(); setManageStudent(null);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
    finally { setSaving(false); }
  };

  const handleResetPassword = async () => {
    if (!manageStudent || newPwd.length < 6) return;
    setPwdSaving(true);
    try {
      await apiClient.patch(`/api/students/${manageStudent.id}/reset-password/`, { password: newPwd }, auth());
      showToast('success', 'تم تغيير كلمة المرور.'); setNewPwd('');
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل.'); }
    finally { setPwdSaving(false); }
  };

  const openStudentEdit = (s: any) => {
    setEditData({ full_name: s.full_name||'', email: s.email||'', phone: s.phone||'', gender: s.gender||'', birth_date: s.birth_date||'', birth_place: s.birth_place||'', current_address: s.current_address||'', education_level: s.education_level||'', university_major: s.university_major||'', social_status: s.social_status||'', professional_status: s.professional_status||'', quran_hizbs: s.quran_hizbs||0, status: s.status||'', notes: s.notes||'' });
    setManageStudent(s); setEditOpen(true);
  };

  const handleStudentEdit = async () => {
    if (!manageStudent) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${manageStudent.id}/`, editData, auth());
      showToast('success', 'تم تحديث البيانات.'); loadStudents(); setEditOpen(false); setManageStudent(null);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل.'); }
    finally { setSaving(false); }
  };

  const handleDeleteStudent = async (s: any) => {
    if (!confirm(`حذف الطالب "${s.full_name}"؟`)) return;
    setSaving(true);
    try {
      await apiClient.delete(`/api/students/${s.id}/`, auth());
      showToast('success', 'تم الحذف.'); loadStudents();
    } catch { showToast('error', 'فشل الحذف.'); }
    finally { setSaving(false); }
  };

  const handlePromote = async (studentId: string) => {
    try {
      await apiClient.post(`/api/students/${studentId}/promote-from-waiting/`, {}, auth());
      showToast('success', 'تم نقل الطالب من قائمة الانتظار.'); loadStudents(); load(true);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
  };

  // ── Bulk actions ──
  const handleBulkStatus = async () => {
    if (!bulkStatus || checkedIds.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post('/api/students/bulk-status/', { ids: [...checkedIds], status: bulkStatus }, auth());
      showToast('success', `تم تحديث ${res.data.updated} طالب.`); loadStudents(); setBulkStatus(''); setCheckedIds(new Set());
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشلت العملية.'); }
    finally { setBulkLoading(false); }
  };

  const handleBulkNotify = async () => {
    if (checkedIds.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post('/api/students/bulk-notify/', { ids: [...checkedIds] }, auth());
      showToast('success', `تم إرسال الإشعار لـ ${res.data.queued} طالب.`);
    } catch (e: any) { showToast('error', e?.response?.data?.error || 'فشل.'); }
    finally { setBulkLoading(false); }
  };

  const ed = (f: string) => (e: any) => setEditData(prev => ({ ...prev, [f]: e.target.value }));
  const availableImams = imamsList.filter(i => !assignedImams.find(a => a.id === i.id));

  // ── Student row (shared between active & waiting tabs) ──
  const StudentRow = ({ s, isWaiting = false }: { s: any; isWaiting?: boolean }) => (
    <tr className={`hover:bg-neutral-50 transition-colors ${checkedIds.has(s.id) ? 'bg-purple/5' : ''}`}>
      {!isWaiting && (
        <td className="px-3 py-2.5">
          <button onClick={() => toggleCheck(s.id)} className="text-neutral-300 hover:text-purple transition">
            {checkedIds.has(s.id) ? <CheckSquare size={15} className="text-purple" /> : <Square size={15} />}
          </button>
        </td>
      )}
      <td className="px-3 py-2.5 font-bold text-neutral-900 text-sm">{s.full_name}</td>
      <td className="px-3 py-2.5 text-neutral-400 text-xs hidden sm:table-cell">{s.email}</td>
      <td className="px-3 py-2.5">
        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_LABELS[s.status]?.color || ''}`}>
          {STATUS_LABELS[s.status]?.label || s.status}
        </span>
      </td>
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-1">
          {isWaiting ? (
            <button onClick={() => handlePromote(s.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500 text-white rounded-lg font-bold text-xs hover:bg-emerald-600 transition">
              <ArrowUpCircle size={12} />ترقية
            </button>
          ) : (
            <button onClick={() => { setManageStudent(s); setIDate(s.interview_date ? s.interview_date.slice(0,16) : ''); setEditOpen(false); setNewPwd(''); }}
              className="px-2.5 py-1.5 text-neutral-400 hover:text-purple hover:bg-purple/10 rounded-lg transition text-xs font-bold">
              إدارة
            </button>
          )}
          <button onClick={() => openStudentEdit(s)}
            className="p-1.5 text-neutral-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition">
            <Pencil size={13} />
          </button>
          <button onClick={() => handleDeleteStudent(s)}
            className="p-1.5 text-neutral-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition">
            <Trash2 size={13} />
          </button>
        </div>
      </td>
    </tr>
  );

  return (
    <PageShell sidebar={<AdminSidebar />} title="البرامج">
      <Toast toast={toast} />

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-neutral-900">إدارة البرامج</h1>
          <p className="text-neutral-500 text-sm">أنشئ وعدّل برامج التسجيل، وعيّن الأئمة، وادر الطلاب</p>
        </div>
        <button onClick={openNew}
          className="flex items-center gap-2 bg-purple text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-purple/90 transition">
          <Plus size={16} />برنامج جديد
        </button>
      </div>

      {/* ── Program cards ── */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {programs.map(p => (
          <div key={p.id}
            className={`bg-white rounded-[20px] border-2 p-5 flex flex-col gap-4 cursor-pointer transition hover:shadow-md ${detailProgram?.id === p.id ? 'border-purple' : 'border-neutral-200'}`}
            onClick={() => { setDetailProgram(p); setDetailTab('students'); setStudentSearch(''); setStatusFilter(''); setCheckedIds(new Set()); }}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-black text-neutral-900 text-base">{p.name}</h3>
                <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full mt-1 ${p.is_registration_open ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-500'}`}>
                  {p.is_registration_open ? <><CheckCircle size={10} />مفتوح</> : <><Clock size={10} />مغلق</>}
                </span>
              </div>
              <div className="flex gap-1.5">
                <button onClick={e => openEdit(p, e)} className="p-2 text-neutral-400 hover:text-purple hover:bg-purple/10 rounded-lg transition"><Pencil size={15} /></button>
                <button onClick={e => handleDeleteProgram(p.id, e)} className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[{ v: p.registered_count, l: 'مسجّل', c: 'text-blue-600' }, { v: p.waiting_count, l: 'انتظار', c: 'text-amber-600' }, { v: p.accepted_count, l: 'مقبول', c: 'text-emerald-600' }].map(({ v, l, c }) => (
                <div key={l} className="bg-neutral-50 rounded-xl p-2"><p className={`text-xl font-black ${c}`}>{v ?? 0}</p><p className="text-xs text-neutral-400 font-bold">{l}</p></div>
              ))}
            </div>
            {(p.imams_info?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {p.imams_info.map(i => <span key={i.id} className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 bg-purple/10 text-purple rounded-full"><UserPlus size={10} />{i.name}</span>)}
              </div>
            )}
            <div className="flex items-center justify-between">
              <p className="text-xs text-neutral-400">{new Date(p.registration_start).toLocaleDateString('ar')} ← {new Date(p.registration_end).toLocaleDateString('ar')}</p>
              <span className="text-xs text-purple font-bold flex items-center gap-1">إدارة <ChevronLeft size={12} /></span>
            </div>
          </div>
        ))}
        {programs.length === 0 && <div className="col-span-3 text-center py-16 text-neutral-400 font-bold">لا توجد برامج بعد.</div>}
      </div>

      {/* ══════════ DETAIL PANEL ══════════ */}
      {detailProgram && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" dir="rtl">
          <div className="bg-white w-full sm:rounded-[24px] sm:max-w-6xl max-h-[95vh] flex flex-col overflow-hidden">

            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 flex-shrink-0">
              <div>
                <h2 className="text-lg font-black text-neutral-900">{detailProgram.name}</h2>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  {[
                    { v: detailProgram.registered_count, l: 'مسجّل',  c: 'text-blue-600'    },
                    { v: detailProgram.waiting_count,    l: 'انتظار', c: 'text-amber-600'   },
                    { v: detailProgram.review_count,     l: 'مراجعة', c: 'text-purple'      },
                    { v: detailProgram.interview_count,  l: 'مقابلة', c: 'text-indigo-600'  },
                    { v: detailProgram.accepted_count,   l: 'مقبول',  c: 'text-emerald-600' },
                    { v: detailProgram.rejected_count,   l: 'مرفوض',  c: 'text-red-500'     },
                  ].map(({ v, l, c }) => (
                    <span key={l} className="text-xs font-bold"><span className={c}>{v ?? 0}</span> <span className="text-neutral-400">{l}</span></span>
                  ))}
                </div>
              </div>
              <button onClick={() => { setDetailProgram(null); setManageStudent(null); setEditOpen(false); setCheckedIds(new Set()); }}
                className="p-2 text-neutral-400 hover:text-red-500 rounded-xl transition flex-shrink-0"><X size={20} /></button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-neutral-100 px-5 flex-shrink-0">
              {[
                { key: 'students', label: 'الطلاب',   icon: Users,    count: activeStudents.length       },
                { key: 'waiting',  label: 'الانتظار', icon: Hourglass, count: waitingStudents.length      },
                { key: 'imams',    label: 'الأئمة',   icon: BookOpen, count: detailProgram.imams_info?.length ?? 0 },
              ].map(({ key, label, icon: Icon, count }) => (
                <button key={key} onClick={() => { setDetailTab(key as any); setStudentSearch(''); setStatusFilter(''); setCheckedIds(new Set()); }}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-black border-b-2 transition ${detailTab === key ? 'border-purple text-purple' : 'border-transparent text-neutral-400 hover:text-neutral-600'}`}>
                  <Icon size={14} />{label}
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${detailTab === key ? 'bg-purple/10 text-purple' : 'bg-neutral-100 text-neutral-500'}`}>{count}</span>
                </button>
              ))}
            </div>

            {/* Tab body */}
            <div className="flex-1 overflow-y-auto p-5">

              {/* ─── Students / Waiting shared table UI ─── */}
              {(detailTab === 'students' || detailTab === 'waiting') && (() => {
                const list = detailTab === 'students' ? filteredActive : filteredWaiting;
                const isWaiting = detailTab === 'waiting';
                return (
                  <div>
                    {/* Search + status filter */}
                    <div className="flex gap-3 mb-3">
                      <div className="relative flex-1">
                        <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input value={studentSearch} onChange={e => setStudentSearch(e.target.value)}
                          placeholder="بحث بالاسم أو البريد أو الرمز..."
                          className="w-full pr-8 pl-3 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                      </div>
                      {!isWaiting && (
                        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                          className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none">
                          <option value="">كل الحالات</option>
                          {Object.entries(STATUS_LABELS).filter(([k]) => k !== 'waiting').map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      )}
                    </div>

                    {/* Bulk bar */}
                    {!isWaiting && checkedIds.size > 0 && (
                      <div className="bg-purple/5 border border-purple/20 rounded-[14px] p-3 mb-3 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-purple">{checkedIds.size} محدد</span>
                        <select value={bulkStatus} onChange={e => setBulkStatus(e.target.value)}
                          className="border border-neutral-200 rounded-xl px-3 py-1.5 text-sm focus:outline-none flex-1 min-w-[130px]">
                          <option value="">تغيير الحالة...</option>
                          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                        <button onClick={handleBulkStatus} disabled={!bulkStatus || bulkLoading}
                          className="flex items-center gap-1 px-3 py-1.5 bg-purple text-white rounded-xl font-bold text-xs disabled:opacity-60 hover:bg-purple/90 transition">
                          {bulkLoading ? <Loader2 size={13} className="animate-spin" /> : <CheckSquare size={13} />}تطبيق
                        </button>
                        {acceptedChecked > 0 && (
                          <button onClick={handleBulkNotify} disabled={bulkLoading}
                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-xl font-bold text-xs disabled:opacity-60 hover:bg-emerald-700 transition">
                            {bulkLoading ? <Loader2 size={13} className="animate-spin" /> : <Bell size={13} />}
                            إشعار المقبولين ({acceptedChecked})
                          </button>
                        )}
                      </div>
                    )}

                    {isWaiting && waitingStudents.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 text-sm text-amber-700 font-bold">
                        {waitingStudents.length} طالب في قائمة الانتظار — اضغط "ترقية" لنقلهم للقائمة الرئيسية
                      </div>
                    )}

                    {/* Table */}
                    <div className="bg-white rounded-[16px] border border-neutral-200 overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm" dir="rtl">
                          <thead className="bg-neutral-50 border-b border-neutral-200">
                            <tr>
                              {!isWaiting && (
                                <th className="px-3 py-2.5 w-8">
                                  <button onClick={toggleAll} className="text-neutral-400 hover:text-purple">
                                    {allChecked ? <CheckSquare size={15} className="text-purple" /> : <Square size={15} />}
                                  </button>
                                </th>
                              )}
                              {['الاسم', 'البريد', 'الحالة', 'إجراءات'].map(h =>
                                <th key={h} className="px-3 py-2.5 text-right text-xs font-black text-neutral-500">{h}</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100">
                            {list.map(s => <StudentRow key={s.id} s={s} isWaiting={isWaiting} />)}
                          </tbody>
                        </table>
                        {list.length === 0 && <div className="text-center py-10 text-neutral-400 font-bold text-sm">لا يوجد طلاب</div>}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ─── Imams tab ─── */}
              {detailTab === 'imams' && (
                <div>
                  <div className="space-y-2 mb-5">
                    {(detailProgram.imams_info || []).map(i => (
                      <div key={i.id} className="flex items-center justify-between p-3 bg-purple/5 border border-purple/10 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-purple/10 rounded-lg flex items-center justify-center text-purple font-black text-sm">{i.name[0]}</div>
                          <div><p className="font-bold text-neutral-900 text-sm">{i.name}</p><p className="text-xs text-neutral-400">{i.email}</p></div>
                        </div>
                        <button onClick={() => handleAssignImam(i.id, 'remove')}
                          className="text-xs text-red-500 font-bold px-2 py-1 hover:bg-red-50 rounded-lg transition">إلغاء</button>
                      </div>
                    ))}
                    {(detailProgram.imams_info?.length ?? 0) === 0 && <p className="text-neutral-400 font-bold text-sm text-center py-6">لا يوجد أئمة معيّنون</p>}
                  </div>
                  {imamsList.filter(i => !(detailProgram.imams_info || []).find(a => a.id === i.id)).length > 0 && (
                    <div className="border-t border-neutral-100 pt-4">
                      <p className="text-xs font-black text-neutral-500 mb-2">إضافة إمام</p>
                      <div className="flex gap-2">
                        <select value={selectedImamId} onChange={e => setSelectedImamId(e.target.value)}
                          className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30">
                          <option value="">-- اختر إمامًا --</option>
                          {imamsList.filter(i => !(detailProgram.imams_info || []).find(a => a.id === i.id)).map(i => (
                            <option key={i.id} value={i.id}>{i.first_name} {i.last_name} ({i.email})</option>
                          ))}
                        </select>
                        <button onClick={() => selectedImamId && handleAssignImam(+selectedImamId, 'add')} disabled={!selectedImamId}
                          className="flex items-center gap-1 px-4 py-2 bg-purple text-white rounded-xl text-sm font-bold hover:bg-purple/90 disabled:opacity-50 transition">
                          <UserPlus size={14} />تعيين
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════════ MANAGE STUDENT MODAL ══════════ */}
      {manageStudent && !editOpen && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-black text-neutral-900">{manageStudent.full_name}</h2>
                <p className="text-sm text-neutral-500">{manageStudent.email}</p>
              </div>
              <button onClick={() => setManageStudent(null)}><XCircle size={20} className="text-neutral-400" /></button>
            </div>

            {/* Status change */}
            <div>
              <p className="text-xs font-black text-neutral-400 mb-2">تغيير الحالة</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ['review',    'مراجعة',  'bg-purple text-white hover:bg-purple/90'],
                  ['accepted',  'قبول',    'bg-emerald-500 text-white hover:bg-emerald-600'],
                  ['rejected',  'رفض',     'bg-red-500 text-white hover:bg-red-600'],
                  ['waiting',   'انتظار',  'bg-amber-100 text-amber-700 hover:bg-amber-200'],
                  ['interview', 'مقابلة',  'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'],
                  ['verified',  'مفعّل',   'bg-blue-100 text-blue-700 hover:bg-blue-200'],
                ].map(([s, l, cls]) => (
                  <button key={s} onClick={() => handleApprove(manageStudent.id, s)} disabled={saving}
                    className={`px-3 py-1.5 rounded-xl font-bold text-xs transition disabled:opacity-60 ${cls}`}>{l}</button>
                ))}
              </div>
            </div>

            {/* Interview date */}
            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-bold text-neutral-600 mb-2">تحديد موعد المقابلة</p>
              {manageStudent.interview_date && (
                <p className="text-xs text-indigo-600 font-bold mb-2">📅 الحالي: {new Date(manageStudent.interview_date).toLocaleString('ar')}</p>
              )}
              <input type="datetime-local" value={interviewDate} onChange={e => setIDate(e.target.value)}
                min={toInputDT(manageStudent.program_interview_start || manageStudent.program_registration_start || '')}
                max={toInputDT(manageStudent.program_interview_end || manageStudent.program_registration_end || '')}
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 mb-2" />
              <button onClick={handleSetInterview} disabled={saving || !interviewDate}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Calendar size={14} />}
                تحديد الموعد وإرسال الإشعار
              </button>
            </div>

            {/* Reset password */}
            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-bold text-neutral-600 mb-2">إعادة تعيين كلمة المرور</p>
              <div className="flex gap-2">
                <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)}
                  placeholder="كلمة مرور جديدة (6+)"
                  className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                <button onClick={handleResetPassword} disabled={pwdSaving || newPwd.length < 6}
                  className="px-4 py-2 bg-neutral-800 text-white rounded-xl font-bold text-sm disabled:opacity-50 hover:bg-neutral-900 transition">
                  {pwdSaving ? <Loader2 size={14} className="animate-spin" /> : 'تعيين'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ EDIT STUDENT MODAL ══════════ */}
      {editOpen && manageStudent && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-black text-neutral-900">تعديل بيانات الطالب</h2>
              <button onClick={() => { setEditOpen(false); setManageStudent(null); }}><XCircle size={20} className="text-neutral-400" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <F label="الاسم الكامل"><I value={editData.full_name} onChange={ed('full_name')} /></F>
              <F label="البريد الإلكتروني"><I type="email" value={editData.email} onChange={ed('email')} /></F>
              <F label="رقم الهاتف"><I value={editData.phone} onChange={ed('phone')} /></F>
              <F label="الجنس"><Sel value={editData.gender} onChange={ed('gender')}><option value="">—</option><option value="ذكر">ذكر</option><option value="أنثى">أنثى</option></Sel></F>
              <F label="تاريخ الازدياد"><I type="date" value={editData.birth_date} onChange={ed('birth_date')} /></F>
              <F label="مكان الازدياد"><I value={editData.birth_place} onChange={ed('birth_place')} /></F>
              <F label="عنوان الإقامة"><I value={editData.current_address} onChange={ed('current_address')} /></F>
              <F label="المستوى الدراسي"><Sel value={editData.education_level} onChange={ed('education_level')}><option value="">—</option>{EDUCATION_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}</Sel></F>
              <F label="التخصص الجامعي"><I value={editData.university_major} onChange={ed('university_major')} /></F>
              <F label="الحالة الاجتماعية"><Sel value={editData.social_status} onChange={ed('social_status')}><option value="">—</option>{SOCIAL_STATUSES.map(l => <option key={l} value={l}>{l}</option>)}</Sel></F>
              <F label="الحالة المهنية"><Sel value={editData.professional_status} onChange={ed('professional_status')}><option value="">—</option>{PROF_STATUSES.map(l => <option key={l} value={l}>{l}</option>)}</Sel></F>
              <F label="عدد الأحزاب المحفوظة"><I type="number" min={0} max={60} value={editData.quran_hizbs} onChange={ed('quran_hizbs')} /></F>
              <F label="الحالة"><Sel value={editData.status} onChange={ed('status')}>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Sel></F>
              <div className="sm:col-span-2">
                <F label="ملاحظات الإدارة">
                  <textarea value={editData.notes} onChange={e => setEditData(p => ({ ...p, notes: e.target.value }))} rows={3}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 resize-none" />
                </F>
              </div>
            </div>
            <div className="flex gap-3 mt-5 pt-4 border-t border-neutral-100">
              <button onClick={handleStudentEdit} disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 bg-purple text-white py-3 rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
                {saving ? <Loader2 size={14} className="animate-spin" /> : null}حفظ التعديلات
              </button>
              <button onClick={() => { setEditOpen(false); setManageStudent(null); }}
                className="px-6 py-3 rounded-xl font-bold text-sm text-neutral-500 hover:bg-neutral-100 transition">إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ PROGRAM EDIT MODAL ══════════ */}
      {editModal !== null && (
        <div className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-black text-neutral-900">{editModal === 'new' ? 'برنامج جديد' : 'تعديل البرنامج'}</h2>
            <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">اسم البرنامج</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" /></div>
            <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">الوصف</label><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 resize-none" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">بداية التسجيل</label><input type="datetime-local" value={form.registration_start} onChange={e => setForm({ ...form, registration_start: e.target.value })} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" /></div>
              <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">نهاية التسجيل</label><input type="datetime-local" value={form.registration_end} onChange={e => setForm({ ...form, registration_end: e.target.value })} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" /></div>
              <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">بداية فترة المقابلات</label><input type="datetime-local" value={form.interview_start} onChange={e => setForm({ ...form, interview_start: e.target.value })} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" /></div>
              <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">نهاية فترة المقابلات</label><input type="datetime-local" value={form.interview_end} onChange={e => setForm({ ...form, interview_end: e.target.value })} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[['الحد الأقصى','max_registrations'],['قائمة الانتظار','max_waiting_list'],['مقابلات/يوم','max_interviews_per_day']].map(([l,k]) => (
                <div key={k}><label className="block text-sm font-bold text-neutral-600 mb-1.5">{l}</label><input type="number" value={(form as any)[k]} onChange={e => setForm({ ...form, [k]: +e.target.value })} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" /></div>
              ))}
            </div>
            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-black text-neutral-700 mb-3">الأئمة</p>
              {assignedImams.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {assignedImams.map(i => <span key={i.id} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 bg-purple/10 text-purple rounded-full">{i.name}<button onClick={() => setAssignedImams(p => p.filter(a => a.id !== i.id))}><X size={12} /></button></span>)}
                </div>
              )}
              {availableImams.length > 0 && (
                <div className="flex gap-2">
                  <select value={selectedImamId} onChange={e => setSelectedImamId(e.target.value)} className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30">
                    <option value="">-- اختر إمامًا --</option>
                    {availableImams.map(i => <option key={i.id} value={i.id}>{i.first_name} {i.last_name} ({i.email})</option>)}
                  </select>
                  <button onClick={addImam} className="flex items-center gap-1 px-4 py-2 bg-purple text-white rounded-xl text-sm font-bold hover:bg-purple/90 transition"><UserPlus size={14} />إضافة</button>
                </div>
              )}
            </div>
            <label className="flex items-center gap-3 cursor-pointer pt-1">
              <div onClick={() => setForm({ ...form, is_active: !form.is_active })} className={`w-10 h-5 rounded-full transition-colors ${form.is_active ? 'bg-purple' : 'bg-neutral-300'} relative`}>
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <span className="text-sm font-bold text-neutral-600">البرنامج نشط</span>
            </label>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSave} disabled={saving} className="flex-1 bg-purple text-white py-3 rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
              <button onClick={() => setEditModal(null)} className="flex-1 bg-neutral-100 text-neutral-700 py-3 rounded-xl font-bold text-sm hover:bg-neutral-200 transition">إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
