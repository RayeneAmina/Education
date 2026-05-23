"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, CheckCircle, Clock, UserPlus, X } from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

interface Program {
  id: number; name: string; description: string;
  registration_start: string; registration_end: string;
  max_registrations: number; max_waiting_list: number; max_interviews_per_day: number;
  is_active: boolean; is_registration_open: boolean;
  registered_count: number; waiting_count: number; accepted_count: number;
  imams_info: { id: number; name: string; email: string }[];
}

const EMPTY = {
  name: '', description: '', registration_start: '', registration_end: '',
  max_registrations: 100, max_waiting_list: 50, max_interviews_per_day: 10, is_active: true,
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">{label}</label>{children}</div>
);
const Input = (props: any) => (
  <input {...props} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition" />
);

export default function ProgramsPage() {
  const router = useRouter();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [imamsList, setImamsList] = useState<{ id: number; first_name: string; last_name: string; email: string }[]>([]);
  const [modal, setModal] = useState<null | 'new' | Program>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [assignedImams, setAssignedImams] = useState<{ id: number; name: string; email: string }[]>([]);
  const [selectedImamId, setSelectedImamId] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });
  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message }); setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!localStorage.getItem("admin_token")) { router.push("/admin/login"); return; }
    load();
    apiClient.get("/api/users/imams/", auth()).then(r => setImamsList(r.data)).catch(() => {});
  }, []);

  const load = () =>
    apiClient.get("/api/programs/", auth()).then(r => setPrograms(r.data)).catch(() => router.push("/admin/login"));

  const openNew = () => { setForm({ ...EMPTY }); setAssignedImams([]); setSelectedImamId(''); setModal('new'); };
  const openEdit = (p: Program) => {
    setForm({
      name: p.name, description: p.description,
      registration_start: p.registration_start.slice(0, 16),
      registration_end: p.registration_end.slice(0, 16),
      max_registrations: p.max_registrations, max_waiting_list: p.max_waiting_list,
      max_interviews_per_day: p.max_interviews_per_day, is_active: p.is_active,
    });
    setAssignedImams(p.imams_info || []);
    setSelectedImamId('');
    setModal(p);
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = { ...form, imam_ids: assignedImams.map(i => i.id) };
    try {
      if (modal === 'new') {
        await apiClient.post("/api/programs/", payload, auth());
        showToast("success", "تم إنشاء البرنامج.");
      } else {
        const prog = modal as Program;
        await apiClient.patch(`/api/programs/${prog.id}/`, payload, auth());
        showToast("success", "تم التحديث.");
      }
      setModal(null); load();
    } catch (e: any) { showToast("error", e?.response?.data?.detail || "فشلت العملية."); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('هل تريد حذف هذا البرنامج؟')) return;
    try { await apiClient.delete(`/api/programs/${id}/`, auth()); showToast("success", "تم الحذف."); load(); }
    catch { showToast("error", "فشل الحذف."); }
  };

  const addImam = () => {
    if (!selectedImamId) return;
    const imam = imamsList.find(i => i.id === +selectedImamId);
    if (!imam || assignedImams.find(a => a.id === imam.id)) return;
    setAssignedImams(prev => [...prev, { id: imam.id, name: `${imam.first_name} ${imam.last_name}`.trim() || imam.email, email: imam.email }]);
    setSelectedImamId('');
  };

  const removeImam = (id: number) => setAssignedImams(prev => prev.filter(i => i.id !== id));

  const availableImams = imamsList.filter(i => !assignedImams.find(a => a.id === i.id));

  return (
    <PageShell sidebar={<AdminSidebar />} title="البرامج">
      <Toast toast={toast} />
      <div className="flex items-center justify-between mb-8">
        <div><h1 className="text-2xl font-black text-neutral-900">إدارة البرامج</h1><p className="text-neutral-500 text-sm mt-1">أنشئ وعدّل برامج التسجيل وعيّن الأئمة</p></div>
        <button onClick={openNew} className="flex items-center gap-2 bg-purple text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-purple/90 transition"><Plus size={16} />برنامج جديد</button>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {programs.map(p => (
          <div key={p.id} className="bg-white rounded-[20px] border border-neutral-200 p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-black text-neutral-900 text-base">{p.name}</h3>
                <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full mt-1 ${p.is_registration_open ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-500'}`}>
                  {p.is_registration_open ? <><CheckCircle size={10} />مفتوح</> : <><Clock size={10} />مغلق</>}
                </span>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => openEdit(p)} className="p-2 text-neutral-400 hover:text-purple hover:bg-purple/10 rounded-lg transition"><Pencil size={15} /></button>
                <button onClick={() => handleDelete(p.id)} className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[{ v: p.registered_count, l: 'مسجّل', c: 'text-blue-600' }, { v: p.waiting_count, l: 'انتظار', c: 'text-amber-600' }, { v: p.accepted_count, l: 'مقبول', c: 'text-emerald-600' }].map(({ v, l, c }) => (
                <div key={l} className="bg-neutral-50 rounded-xl p-2"><p className={`text-xl font-black ${c}`}>{v}</p><p className="text-xs text-neutral-400 font-bold">{l}</p></div>
              ))}
            </div>
            {(p.imams_info?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {p.imams_info.map(i => (
                  <span key={i.id} className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 bg-purple/10 text-purple rounded-full">
                    <UserPlus size={10} />{i.name}
                  </span>
                ))}
              </div>
            )}
            <div className="text-xs text-neutral-400 font-medium">
              <p>الحد الأقصى: {p.max_registrations} · انتظار: {p.max_waiting_list} · مقابلات/يوم: {p.max_interviews_per_day}</p>
              <p>من {new Date(p.registration_start).toLocaleDateString('ar')} إلى {new Date(p.registration_end).toLocaleDateString('ar')}</p>
            </div>
          </div>
        ))}
        {programs.length === 0 && <div className="col-span-3 text-center py-16 text-neutral-400 font-bold">لا توجد برامج بعد.</div>}
      </div>

      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-black text-neutral-900">{modal === 'new' ? 'برنامج جديد' : 'تعديل البرنامج'}</h2>

            <Field label="اسم البرنامج"><Input value={form.name} onChange={(e: any) => setForm({ ...form, name: e.target.value })} placeholder="مثال: برنامج اليوم الواحد - الدفعة 3" /></Field>
            <Field label="الوصف"><textarea value={form.description} onChange={(e: any) => setForm({ ...form, description: e.target.value })} rows={2} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple resize-none" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="بداية التسجيل"><Input type="datetime-local" value={form.registration_start} onChange={(e: any) => setForm({ ...form, registration_start: e.target.value })} /></Field>
              <Field label="نهاية التسجيل"><Input type="datetime-local" value={form.registration_end} onChange={(e: any) => setForm({ ...form, registration_end: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="الحد الأقصى"><Input type="number" value={form.max_registrations} onChange={(e: any) => setForm({ ...form, max_registrations: +e.target.value })} /></Field>
              <Field label="قائمة الانتظار"><Input type="number" value={form.max_waiting_list} onChange={(e: any) => setForm({ ...form, max_waiting_list: +e.target.value })} /></Field>
              <Field label="مقابلات/يوم"><Input type="number" value={form.max_interviews_per_day} onChange={(e: any) => setForm({ ...form, max_interviews_per_day: +e.target.value })} /></Field>
            </div>

            {/* Imam assignment */}
            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-black text-neutral-700 mb-3">الأئمة المسؤولون عن هذا البرنامج</p>
              {assignedImams.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {assignedImams.map(i => (
                    <span key={i.id} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 bg-purple/10 text-purple rounded-full">
                      {i.name}
                      <button onClick={() => removeImam(i.id)} className="text-purple/60 hover:text-red-500 transition"><X size={12} /></button>
                    </span>
                  ))}
                </div>
              )}
              {availableImams.length > 0 ? (
                <div className="flex gap-2">
                  <select value={selectedImamId} onChange={e => setSelectedImamId(e.target.value)}
                    className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30">
                    <option value="">-- اختر إمامًا --</option>
                    {availableImams.map(i => <option key={i.id} value={i.id}>{i.first_name} {i.last_name} ({i.email})</option>)}
                  </select>
                  <button onClick={addImam} className="flex items-center gap-1 px-4 py-2 bg-purple text-white rounded-xl text-sm font-bold hover:bg-purple/90 transition">
                    <UserPlus size={14} />إضافة
                  </button>
                </div>
              ) : imamsList.length === 0 ? (
                <p className="text-xs text-neutral-400 font-medium">لا يوجد أئمة. أنشئ حسابات الأئمة أولاً من صفحة الأئمة.</p>
              ) : (
                <p className="text-xs text-neutral-400 font-medium">تم تعيين جميع الأئمة.</p>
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
              <button onClick={() => setModal(null)} className="flex-1 bg-neutral-100 text-neutral-700 py-3 rounded-xl font-bold text-sm hover:bg-neutral-200 transition">إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
