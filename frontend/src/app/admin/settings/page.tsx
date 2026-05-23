"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Save, Send, Eye, EyeOff, CheckCircle, XCircle, Loader2,
  Plus, Trash2, Shield, Mail,
} from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

const EMPTY_ADMIN = { username: '', first_name: '', last_name: '', email: '', password: '' };

export default function SettingsPage() {
  const router = useRouter();
  const [tab, setTab]             = useState<'smtp' | 'admins'>('smtp');
  const [config, setConfig]       = useState({ host: '', port: 587, username: '', password: '', use_tls: true, from_email: '', updated_at: '' });
  const [testEmail, setTestEmail] = useState('');
  const [showPwd, setShowPwd]     = useState(false);
  const [saving, setSaving]       = useState(false);
  const [testing, setTesting]     = useState(false);

  // Admin users
  const [admins, setAdmins]       = useState<any[]>([]);
  const [adminForm, setAdminForm] = useState({ ...EMPTY_ADMIN });
  const [adminPwd, setAdminPwd]   = useState(false);
  const [adminModal, setAdminModal] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);

  const [toast, setToast] = useState<any>(null);
  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message }); setTimeout(() => setToast(null), 4000);
  };

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) { router.push("/admin/login"); return; }
    apiClient.get("/api/settings/smtp/", auth()).then(r => { setConfig(r.data); setTestEmail(r.data.username || ''); }).catch(() => router.push("/admin/login"));
    loadAdmins();
  }, []);

  const loadAdmins = () =>
    apiClient.get("/api/users/admins/", auth()).then(r => setAdmins(r.data)).catch(() => {});

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.patch("/api/settings/smtp/", config, auth());
      showToast("success", "تم حفظ إعدادات البريد.");
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل الحفظ."); }
    finally { setSaving(false); }
  };

  const handleTest = async () => {
    if (!testEmail) { showToast("error", "أدخل بريدًا للاختبار."); return; }
    setTesting(true);
    try {
      const res = await apiClient.post("/api/settings/smtp/test/", { to_email: testEmail }, auth());
      showToast("success", res.data.message || "تم الإرسال!");
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل الإرسال."); }
    finally { setTesting(false); }
  };

  const handleCreateAdmin = async () => {
    setAdminSaving(true);
    try {
      await apiClient.post("/api/users/admins/", adminForm, auth());
      showToast("success", "تم إنشاء حساب المدير.");
      setAdminModal(false); setAdminForm({ ...EMPTY_ADMIN }); loadAdmins();
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت العملية."); }
    finally { setAdminSaving(false); }
  };

  const handleDeleteAdmin = async (id: number) => {
    if (!confirm("حذف هذا المدير؟")) return;
    try {
      await apiClient.delete(`/api/users/admins/${id}/`, auth());
      showToast("success", "تم الحذف."); loadAdmins();
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل الحذف."); }
  };

  const af = (f: string) => (e: any) => setAdminForm(p => ({ ...p, [f]: e.target.value }));

  return (
    <PageShell sidebar={<AdminSidebar />} title="الإعدادات">
      <Toast toast={toast} />
      <div className="mb-6">
        <h1 className="text-2xl font-black text-neutral-900">الإعدادات</h1>
        <p className="text-neutral-500 text-sm">إعدادات النظام وإدارة المديرين</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-neutral-100 rounded-2xl p-1 w-fit mb-6">
        {[
          { key: 'smtp',   label: 'إعدادات البريد', icon: Mail   },
          { key: 'admins', label: 'المديرون',        icon: Shield },
        ].map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key as any)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition ${
              tab === key ? 'bg-white text-purple shadow-sm' : 'text-neutral-500 hover:text-neutral-700'
            }`}>
            <Icon size={15} />{label}
          </button>
        ))}
      </div>

      {/* ── SMTP tab ── */}
      {tab === 'smtp' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-[24px] border border-neutral-200 p-6 space-y-5">
            <h2 className="text-base font-black text-neutral-900">إعدادات الخادم</h2>
            {[
              { label: 'خادم SMTP', key: 'host', placeholder: 'smtp.gmail.com' },
              { label: 'اسم المستخدم', key: 'username', placeholder: 'you@gmail.com' },
              { label: 'عنوان المُرسِل', key: 'from_email', placeholder: 'Institut <you@gmail.com>' },
            ].map(({ label, key, placeholder }) => (
              <div key={key}>
                <label className="block text-sm font-bold text-neutral-600 mb-1.5">{label}</label>
                <input value={(config as any)[key]} onChange={e => setConfig({ ...config, [key]: e.target.value })}
                  placeholder={placeholder}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-neutral-600 mb-1.5">المنفذ</label>
                <input type="number" value={config.port} onChange={e => setConfig({ ...config, port: +e.target.value })}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <div onClick={() => setConfig({ ...config, use_tls: !config.use_tls })}
                    className={`w-10 h-5 rounded-full transition-colors ${config.use_tls ? 'bg-purple' : 'bg-neutral-300'} relative`}>
                    <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${config.use_tls ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </div>
                  <span className="text-sm font-bold text-neutral-600">TLS</span>
                </label>
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">كلمة المرور / App Password</label>
              <div className="relative">
                <input type={showPwd ? 'text' : 'password'} value={config.password}
                  onChange={e => setConfig({ ...config, password: e.target.value })}
                  placeholder="كلمة المرور أو App Password"
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 pl-10" />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600">
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {config.updated_at && <p className="text-xs text-neutral-400">آخر تحديث: {new Date(config.updated_at).toLocaleString('ar')}</p>}
            <button onClick={handleSave} disabled={saving}
              className="w-full flex items-center justify-center gap-2 bg-purple text-white py-3 rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
            </button>
          </div>

          <div className="bg-white rounded-[24px] border border-neutral-200 p-6 space-y-5 self-start">
            <h2 className="text-base font-black text-neutral-900">اختبار الإعدادات</h2>
            <p className="text-sm text-neutral-500">أرسل رسالة اختبارية للتأكد من صحة إعدادات SMTP.</p>
            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">إرسال اختبار إلى</label>
              <input type="email" value={testEmail} onChange={e => setTestEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
            </div>
            <button onClick={handleTest} disabled={testing}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-white py-3 rounded-xl font-bold text-sm hover:bg-emerald-600 disabled:opacity-60 transition">
              {testing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {testing ? 'جارٍ الإرسال...' : 'إرسال رسالة اختبار'}
            </button>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700 font-medium" dir="rtl">
              <p className="font-bold mb-1">ملاحظة Gmail:</p>
              <p>استخدم <strong>App Password</strong> وليس كلمة المرور العادية.</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Admins tab ── */}
      {tab === 'admins' && (
        <div>
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm text-neutral-500">حسابات المديرين تملك صلاحيات كاملة على النظام</p>
            <button onClick={() => { setAdminForm({ ...EMPTY_ADMIN }); setAdminModal(true); }}
              className="flex items-center gap-2 bg-purple text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-purple/90 transition">
              <Plus size={16} />مدير جديد
            </button>
          </div>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {admins.map(a => (
              <div key={a.id} className="bg-white rounded-[20px] border border-neutral-200 p-5 flex items-center gap-4">
                <div className="w-12 h-12 bg-purple/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <Shield size={20} className="text-purple" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-neutral-900 truncate">{a.first_name} {a.last_name} {!a.first_name && a.username}</p>
                  <p className="text-xs text-neutral-500 truncate">{a.email || a.username}</p>
                  <p className="text-xs text-purple font-bold">مدير النظام</p>
                </div>
                <button onClick={() => handleDeleteAdmin(a.id)}
                  className="p-2 text-neutral-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition flex-shrink-0">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {admins.length === 0 && (
              <div className="col-span-3 text-center py-12 text-neutral-400 font-bold">لا يوجد مديرون.</div>
            )}
          </div>
        </div>
      )}

      {/* ── New admin modal ── */}
      {adminModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-black text-neutral-900">مدير جديد</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-neutral-500 mb-1">الاسم الأول</label>
                <input value={adminForm.first_name} onChange={af('first_name')}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
              <div>
                <label className="block text-xs font-black text-neutral-500 mb-1">اللقب</label>
                <input value={adminForm.last_name} onChange={af('last_name')}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
            </div>
            {[
              { label: 'اسم المستخدم', key: 'username', type: 'text' },
              { label: 'البريد الإلكتروني', key: 'email', type: 'email' },
            ].map(({ label, key, type }) => (
              <div key={key}>
                <label className="block text-xs font-black text-neutral-500 mb-1">{label}</label>
                <input type={type} value={(adminForm as any)[key]} onChange={af(key)}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
            ))}
            <div>
              <label className="block text-xs font-black text-neutral-500 mb-1">كلمة المرور (6 أحرف+)</label>
              <div className="relative">
                <input type={adminPwd ? 'text' : 'password'} value={adminForm.password} onChange={af('password')}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 pl-9" />
                <button type="button" onClick={() => setAdminPwd(!adminPwd)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400">
                  {adminPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 font-bold">
              تحذير: حسابات المديرين تملك صلاحيات كاملة. شارك بيانات الدخول بحذر.
            </div>
            <div className="flex gap-3 pt-1">
              <button onClick={handleCreateAdmin} disabled={adminSaving || !adminForm.username || adminForm.password.length < 6}
                className="flex-1 bg-purple text-white py-3 rounded-xl font-bold text-sm disabled:opacity-60 hover:bg-purple/90 transition">
                {adminSaving ? 'جارٍ الإنشاء...' : 'إنشاء الحساب'}
              </button>
              <button onClick={() => setAdminModal(false)}
                className="flex-1 bg-neutral-100 text-neutral-700 py-3 rounded-xl font-bold text-sm hover:bg-neutral-200 transition">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
