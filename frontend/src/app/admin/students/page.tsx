"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Calendar, CheckCircle, XCircle, Clock, Loader2, Pencil, Trash2 } from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

function toInputDT(iso: string) { return iso ? iso.slice(0, 16) : ''; }

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: 'قيد التحقق', color: 'bg-neutral-100 text-neutral-500' },
  verified:  { label: 'مفعّل',      color: 'bg-blue-100 text-blue-700' },
  waiting:   { label: 'انتظار',     color: 'bg-amber-100 text-amber-700' },
  review:    { label: 'مراجعة',     color: 'bg-purple/10 text-purple' },
  interview: { label: 'مقابلة',     color: 'bg-indigo-100 text-indigo-700' },
  accepted:  { label: 'مقبول',      color: 'bg-emerald-100 text-emerald-700' },
  rejected:  { label: 'مرفوض',      color: 'bg-red-100 text-red-700' },
};

const EDUCATION_LEVELS = ['الثالثة ثانوي', 'تعليم جامعي'];
const SOCIAL_STATUSES  = ['أعزب', 'متزوج', 'مطلق', 'أرمل'];
const PROF_STATUSES    = ['طالب', 'موظف', 'عامل حر', 'بدون عمل', 'متقاعد'];

const EMPTY_EDIT = {
  full_name: '', email: '', phone: '', gender: '',
  birth_date: '', birth_place: '', current_address: '',
  education_level: '', university_major: '', social_status: '',
  professional_status: '', quran_hizbs: 0,
  center_programs: '', previous_batches: '',
  status: '', notes: '', program: '',
};

// ─── Field helpers defined OUTSIDE component to avoid focus loss ───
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
function S(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />;
}

export default function AdminStudentsPage() {
  const router = useRouter();
  const [students, setStudents]     = useState<any[]>([]);
  const [filtered, setFiltered]     = useState<any[]>([]);
  const [programs, setPrograms]     = useState<any[]>([]);
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatus]   = useState('');
  const [selected, setSelected]     = useState<any | null>(null);
  const [interviewDate, setIDate]   = useState('');
  const [editOpen, setEditOpen]     = useState(false);
  const [editData, setEditData]     = useState({ ...EMPTY_EDIT });
  const [saving, setSaving]         = useState(false);
  const [newPwd, setNewPwd]         = useState('');
  const [pwdSaving, setPwdSaving]   = useState(false);
  const [toast, setToast]           = useState<any>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });
  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) { router.push("/admin/login"); return; }
    load();
    apiClient.get("/api/programs/", auth()).then(r => setPrograms(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    let f = students;
    if (search) f = f.filter(s =>
      s.full_name.includes(search) || s.email.includes(search) || (s.candidate_code || '').includes(search)
    );
    if (statusFilter) f = f.filter(s => s.status === statusFilter);
    setFiltered(f);
  }, [students, search, statusFilter]);

  const load = () =>
    apiClient.get("/api/students/", auth())
      .then(r => { setStudents(r.data); setFiltered(r.data); })
      .catch(() => router.push("/admin/login"));

  // ─── Approve / interview ───
  const handleApprove = async (studentId: string, newStatus: string) => {
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${studentId}/approve/`, { status: newStatus }, auth());
      showToast("success", "تم تحديث الحالة.");
      load(); setSelected(null);
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت العملية."); }
    finally { setSaving(false); }
  };

  const handleSetInterview = async () => {
    if (!selected || !interviewDate) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/set-interview/`, { interview_date: interviewDate }, auth());
      showToast("success", "تم تحديد موعد المقابلة وإرسال الإشعار.");
      load(); setSelected(null);
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت العملية."); }
    finally { setSaving(false); }
  };

  // ─── Reset password ───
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

  // ─── Edit ───
  const openEdit = (s: any) => {
    setEditData({
      full_name: s.full_name || '', email: s.email || '', phone: s.phone || '',
      gender: s.gender || '', birth_date: s.birth_date || '', birth_place: s.birth_place || '',
      current_address: s.current_address || '', education_level: s.education_level || '',
      university_major: s.university_major || '', social_status: s.social_status || '',
      professional_status: s.professional_status || '', quran_hizbs: s.quran_hizbs || 0,
      center_programs: s.center_programs || '', previous_batches: s.previous_batches || '',
      status: s.status || '', notes: s.notes || '',
      program: s.program || '',
    });
    setSelected(s);
    setEditOpen(true);
  };

  const handleEdit = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/`, editData, auth());
      showToast("success", "تم تحديث بيانات الطالب.");
      load(); setEditOpen(false); setSelected(null);
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل التحديث."); }
    finally { setSaving(false); }
  };

  // ─── Delete ───
  const handleDelete = async (s: any) => {
    if (!confirm(`هل أنت متأكد من حذف الطالب "${s.full_name}"؟ لا يمكن التراجع عن هذا الإجراء.`)) return;
    setSaving(true);
    try {
      await apiClient.delete(`/api/students/${s.id}/`, auth());
      showToast("success", "تم حذف الطالب.");
      load();
    } catch (e: any) { showToast("error", "فشل الحذف."); }
    finally { setSaving(false); }
  };

  const ed = (field: string) => (e: any) => setEditData(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <PageShell sidebar={<AdminSidebar />} title="الطلاب">
      <Toast toast={toast} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-neutral-900">الطلاب</h1>
          <p className="text-neutral-500 text-sm">إجمالي: {students.length} طالب</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-[20px] border border-neutral-200 mb-4 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو البريد أو الرمز..."
            className="w-full pr-9 pl-4 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
        </div>
        <select value={statusFilter} onChange={e => setStatus(e.target.value)}
          className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30">
          <option value="">كل الحالات</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm" dir="rtl">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr>
                {['الاسم', 'البريد الإلكتروني', 'البرنامج', 'الحالة', 'الرمز', 'تاريخ التسجيل', 'إجراءات'].map(h =>
                  <th key={h} className="px-4 py-3 text-right text-xs font-black text-neutral-500">{h}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.map(s => (
                <tr key={s.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-4 py-3 font-bold text-neutral-900">{s.full_name}</td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">{s.email}</td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">{s.program_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-bold ${STATUS_LABELS[s.status]?.color || ''}`}>
                      {STATUS_LABELS[s.status]?.label || s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-500 font-mono text-xs">{s.candidate_code || '—'}</td>
                  <td className="px-4 py-3 text-neutral-400 text-xs">{new Date(s.created_at).toLocaleDateString('ar')}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setSelected(s); setIDate(s.interview_date ? s.interview_date.slice(0, 16) : ''); setEditOpen(false); }}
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
            </tbody>
          </table>
          {filtered.length === 0 && <div className="text-center py-12 text-neutral-400 font-bold">لا توجد نتائج</div>}
        </div>
      </div>

      {/* ── Manage modal (approve + interview) ── */}
      {selected && !editOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-black text-neutral-900">{selected.full_name}</h2>
                <p className="text-sm text-neutral-500">{selected.email}</p>
              </div>
              <button onClick={() => setSelected(null)}><XCircle size={20} className="text-neutral-400" /></button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[['review', 'مراجعة'], ['accepted', 'قبول'], ['rejected', 'رفض'], ['waiting', 'انتظار']].map(([s, l]) => (
                <button key={s} onClick={() => handleApprove(selected.id, s)} disabled={saving}
                  className={`px-4 py-2 rounded-xl font-bold text-sm transition disabled:opacity-60 ${
                    s === 'accepted' ? 'bg-emerald-500 text-white hover:bg-emerald-600' :
                    s === 'rejected' ? 'bg-red-500 text-white hover:bg-red-600' :
                    s === 'review'   ? 'bg-purple text-white hover:bg-purple/90' :
                    'bg-amber-100 text-amber-700 hover:bg-amber-200'
                  }`}>{l}</button>
              ))}
            </div>
            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-bold text-neutral-600 mb-2">تحديد موعد المقابلة</p>
              <input type="datetime-local" value={interviewDate} onChange={e => setIDate(e.target.value)}
                min={selected.program_registration_start ? toInputDT(selected.program_registration_start) : undefined}
                max={selected.program_registration_end ? toInputDT(selected.program_registration_end) : undefined}
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 mb-1" />
              {selected.program_registration_start && (
                <p className="text-xs text-neutral-400 mb-3">
                  ضمن فترة البرنامج: {toInputDT(selected.program_registration_start)} ← {toInputDT(selected.program_registration_end)}
                </p>
              )}
              <button onClick={handleSetInterview} disabled={saving || !interviewDate}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Calendar size={15} />}
                تحديد الموعد وإرسال الإشعار
              </button>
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
              <button onClick={() => { setEditOpen(false); setSelected(null); }}>
                <XCircle size={20} className="text-neutral-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <F label="الاسم الكامل"><I value={editData.full_name} onChange={ed('full_name')} /></F>
              <F label="البريد الإلكتروني"><I type="email" value={editData.email} onChange={ed('email')} /></F>
              <F label="رقم الهاتف"><I value={editData.phone} onChange={ed('phone')} /></F>
              <F label="الجنس">
                <S value={editData.gender} onChange={ed('gender')}>
                  <option value="">—</option>
                  <option value="ذكر">ذكر</option>
                  <option value="أنثى">أنثى</option>
                </S>
              </F>
              <F label="تاريخ الازدياد"><I type="date" value={editData.birth_date} onChange={ed('birth_date')} /></F>
              <F label="مكان الازدياد"><I value={editData.birth_place} onChange={ed('birth_place')} /></F>
              <F label="عنوان الإقامة" ><I value={editData.current_address} onChange={ed('current_address')} /></F>
              <F label="المستوى الدراسي">
                <S value={editData.education_level} onChange={ed('education_level')}>
                  <option value="">—</option>
                  {EDUCATION_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
                </S>
              </F>
              <F label="التخصص الجامعي"><I value={editData.university_major} onChange={ed('university_major')} /></F>
              <F label="الحالة الاجتماعية">
                <S value={editData.social_status} onChange={ed('social_status')}>
                  <option value="">—</option>
                  {SOCIAL_STATUSES.map(l => <option key={l} value={l}>{l}</option>)}
                </S>
              </F>
              <F label="الحالة المهنية">
                <S value={editData.professional_status} onChange={ed('professional_status')}>
                  <option value="">—</option>
                  {PROF_STATUSES.map(l => <option key={l} value={l}>{l}</option>)}
                </S>
              </F>
              <F label="عدد الأحزاب المحفوظة">
                <I type="number" min={0} max={60} value={editData.quran_hizbs} onChange={ed('quran_hizbs')} />
              </F>
              <F label="البرنامج">
                <S value={editData.program} onChange={ed('program')}>
                  <option value="">— بدون برنامج —</option>
                  {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </S>
              </F>
              <F label="الحالة">
                <S value={editData.status} onChange={ed('status')}>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </S>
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
              <button onClick={() => { setEditOpen(false); setSelected(null); }}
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
