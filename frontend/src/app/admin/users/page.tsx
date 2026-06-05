"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Eye, EyeOff } from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

const EMPTY = { username: '', first_name: '', last_name: '', email: '', phone: '', password: '', is_active: true };

const F = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">{label}</label>{children}</div>
);
const I = (props: any) => <input {...props} className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition" />;

type Tab = 'imam' | 'examiner';

export default function UsersPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('imam');
  const [users, setUsers] = useState<any[]>([]);
  const [modal, setModal] = useState<null | 'new' | any>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<any>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });
  const showToast = (type: "success" | "error", msg: string) => { setToast({ type, message: msg }); setTimeout(() => setToast(null), 4000); };
  const endpoint = tab === 'imam' ? '/api/users/imams/' : '/api/users/examiners/';

  useEffect(() => {
    if (!localStorage.getItem("admin_token")) { router.push("/admin/login"); return; }
    load();
  }, [tab]);

  const load = () => apiClient.get(endpoint, auth()).then(r => setUsers(r.data)).catch(() => router.push("/admin/login"));

  const openNew = () => { setForm({ ...EMPTY }); setModal('new'); };
  const openEdit = (u: any) => { setForm({ username: u.username, first_name: u.first_name, last_name: u.last_name, email: u.email, phone: u.phone || '', password: '', is_active: u.is_active }); setModal(u); };

  const handleSave = async () => {
    setSaving(true);
    const payload: any = { ...form };
    if (!payload.password) delete payload.password;
    try {
      if (modal === 'new') { await apiClient.post(endpoint, payload, auth()); showToast("success", tab === 'imam' ? "تم إنشاء مسؤول." : "تم إنشاء فاحص."); }
      else { await apiClient.patch(`${endpoint}${modal.id}/`, payload, auth()); showToast("success", "تم التحديث."); }
      setModal(null); load();
    } catch (e: any) { showToast("error", e?.response?.data?.email?.[0] || e?.response?.data?.username?.[0] || "فشلت العملية."); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm(tab === 'imam' ? "حذف هذا المسؤول؟" : "حذف هذا الفاحص؟")) return;
    try { await apiClient.delete(`${endpoint}${id}/`, auth()); showToast("success", "تم الحذف."); load(); }
    catch { showToast("error", "فشل الحذف."); }
  };

  const tabColor = tab === 'imam' ? 'purple' : 'violet-600';
  const tabLabel = tab === 'imam' ? 'مسؤول' : 'فاحص';

  return (
    <PageShell sidebar={<AdminSidebar />} title="المستخدمون">
      <Toast toast={toast} />

      {/* Tab switcher */}
      <div className="flex items-center gap-2 mb-6 bg-neutral-100 p-1 rounded-2xl w-fit">
        <button
          onClick={() => setTab('imam')}
          className={`px-5 py-2 rounded-xl text-sm font-black transition ${tab === 'imam' ? 'bg-white text-purple shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}
        >
          المسؤولون (مسول)
        </button>
        <button
          onClick={() => setTab('examiner')}
          className={`px-5 py-2 rounded-xl text-sm font-black transition ${tab === 'examiner' ? 'bg-white text-violet-600 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}
        >
          الفاحصون
        </button>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-neutral-900">
            {tab === 'imam' ? 'إدارة المسؤولين' : 'إدارة الفاحصين'}
          </h1>
          <p className="text-neutral-500 text-sm">
            {tab === 'imam' ? 'إنشاء وإدارة حسابات المسؤولين' : 'إنشاء وإدارة حسابات الفاحصين القرآنيين'}
          </p>
        </div>
        <button
          onClick={openNew}
          className={`flex items-center gap-2 ${tab === 'imam' ? 'bg-purple hover:bg-purple/90' : 'bg-violet-600 hover:bg-violet-700'} text-white px-5 py-2.5 rounded-xl font-bold text-sm transition`}
        >
          <Plus size={16} />{tabLabel} جديد
        </button>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {users.map(u => (
          <div key={u.id} className="bg-white rounded-[20px] border border-neutral-200 p-5 flex items-center gap-4">
            <div className={`w-12 h-12 ${tab === 'imam' ? 'bg-purple/10' : 'bg-violet-100'} rounded-full flex items-center justify-center flex-shrink-0`}>
              <span className={`${tab === 'imam' ? 'text-purple' : 'text-violet-600'} font-black text-lg`}>
                {(u.first_name?.[0] || u.username[0]).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-neutral-900 truncate">{u.first_name} {u.last_name}</p>
              <p className="text-xs text-neutral-500 truncate">{u.email || u.username}</p>
              <span className={`text-xs font-bold ${u.is_active ? 'text-emerald-600' : 'text-red-500'}`}>{u.is_active ? 'نشط' : 'معطّل'}</span>
            </div>
            <div className="flex gap-1">
              <button onClick={() => openEdit(u)} className="p-2 text-neutral-400 hover:text-purple hover:bg-purple/10 rounded-lg transition"><Pencil size={15} /></button>
              <button onClick={() => handleDelete(u.id)} className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
        {users.length === 0 && (
          <div className="col-span-3 text-center py-16 text-neutral-400 font-bold">
            {tab === 'imam' ? 'لا يوجد مسؤولين.' : 'لا يوجد فاحصون. أنشئ أول حساب فاحص!'}
          </div>
        )}
      </div>

      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-black text-neutral-900">
              {modal === 'new' ? `${tabLabel} جديد` : `تعديل ${tabLabel}`}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <F label="الاسم الأول"><I value={form.first_name} onChange={(e:any)=>setForm({...form,first_name:e.target.value})} /></F>
              <F label="اللقب"><I value={form.last_name} onChange={(e:any)=>setForm({...form,last_name:e.target.value})} /></F>
            </div>
            <F label="اسم المستخدم"><I value={form.username} onChange={(e:any)=>setForm({...form,username:e.target.value})} /></F>
            <F label="البريد الإلكتروني"><I type="email" value={form.email} onChange={(e:any)=>setForm({...form,email:e.target.value})} /></F>
            <F label="رقم الهاتف"><I value={form.phone} onChange={(e:any)=>setForm({...form,phone:e.target.value})} /></F>
            <F label={modal === 'new' ? 'كلمة المرور' : 'كلمة المرور الجديدة (اتركها فارغة للإبقاء)'}>
              <div className="relative">
                <I type={showPwd ? 'text' : 'password'} value={form.password} onChange={(e:any)=>setForm({...form,password:e.target.value})} className="pl-10" />
                <button type="button" onClick={()=>setShowPwd(!showPwd)} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">{showPwd?<EyeOff size={15}/>:<Eye size={15}/>}</button>
              </div>
            </F>
            <label className="flex items-center gap-3 cursor-pointer">
              <div onClick={()=>setForm({...form,is_active:!form.is_active})} className={`w-10 h-5 rounded-full transition-colors ${form.is_active?'bg-purple':'bg-neutral-300'} relative`}>
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.is_active?'translate-x-5':'translate-x-0.5'}`} />
              </div>
              <span className="text-sm font-bold text-neutral-600">حساب نشط</span>
            </label>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSave} disabled={saving} className="flex-1 bg-purple text-white py-3 rounded-xl font-bold text-sm disabled:opacity-60 transition">{saving?'جارٍ الحفظ...':'حفظ'}</button>
              <button onClick={()=>setModal(null)} className="flex-1 bg-neutral-100 text-neutral-700 py-3 rounded-xl font-bold text-sm hover:bg-neutral-200 transition">إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
