"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard, Users, Settings, LogOut, Menu, X,
  Save, Send, Eye, EyeOff, CheckCircle, XCircle, Loader2,
} from "lucide-react";
import { apiClient } from "@/lib/api";

interface SMTPConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  use_tls: boolean;
  from_email: string;
  updated_at?: string;
}

export default function SMTPSettingsPage() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [config, setConfig] = useState<SMTPConfig>({
    host: "", port: 587, username: "", password: "", use_tls: true, from_email: "",
  });
  const [testEmail, setTestEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) { router.push("/admin/login"); return; }
    apiClient
      .get("/api/settings/smtp/", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => {
        setConfig(r.data);
        setTestEmail(r.data.username || "");
      })
      .catch(() => { router.push("/admin/login"); });
  }, [router]);

  const handleSave = async () => {
    const token = localStorage.getItem("admin_token");
    setSaving(true);
    try {
      await apiClient.patch("/api/settings/smtp/", config, {
        headers: { Authorization: `Bearer ${token}` },
      });
      showToast("success", "تم حفظ إعدادات البريد بنجاح.");
    } catch (e: any) {
      showToast("error", e?.response?.data?.error || "فشل الحفظ.");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    const token = localStorage.getItem("admin_token");
    if (!testEmail) { showToast("error", "أدخل بريدًا إلكترونيًا للاختبار."); return; }
    setTesting(true);
    try {
      const res = await apiClient.post(
        "/api/settings/smtp/test/",
        { to_email: testEmail },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast("success", res.data.message || "تم الإرسال!");
    } catch (e: any) {
      showToast("error", e?.response?.data?.error || "فشل الإرسال.");
    } finally {
      setTesting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("admin_token");
    router.push("/admin/login");
  };

  const Sidebar = ({ mobile = false }: { mobile?: boolean }) => (
    <aside
      className={`${mobile ? "fixed inset-y-0 right-0 z-50 w-80" : "w-72"} bg-white border-l border-neutral-200 p-8 flex flex-col`}
      dir="rtl"
    >
      <div className="flex items-center justify-between mb-12">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-purple rounded-lg flex items-center justify-center text-white font-bold text-xl">إ</div>
          <span className="font-bold text-xl text-purple">لوحة التحكم</span>
        </div>
        {mobile && (
          <button onClick={() => setSidebarOpen(false)} className="p-2 text-neutral-400 hover:text-red-500 rounded-xl transition-all">
            <X size={20} />
          </button>
        )}
      </div>
      <nav className="space-y-4 flex-1">
        {[
          { href: "/admin/dashboard", label: "نظرة عامة", icon: LayoutDashboard },
          { href: "/admin/students", label: "قائمة الطلاب", icon: Users },
          { href: "/admin/settings", label: "إعدادات البريد", icon: Settings, active: true },
        ].map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all ${
              active ? "bg-purple/10 text-purple" : "text-neutral-500 hover:bg-neutral-50"
            }`}
          >
            <Icon size={20} />
            {label}
          </Link>
        ))}
      </nav>
      <button
        onClick={handleLogout}
        className="flex items-center gap-3 p-4 text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all mt-auto"
      >
        <LogOut size={20} />
        تسجيل الخروج
      </button>
    </aside>
  );

  return (
    <div className="min-h-screen bg-neutral-100 flex flex-col lg:flex-row">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-6 py-3 rounded-2xl shadow-lg font-bold text-sm ${
          toast.type === "success" ? "bg-emerald-500 text-white" : "bg-red-500 text-white"
        }`} dir="rtl">
          {toast.type === "success" ? <CheckCircle size={18} /> : <XCircle size={18} />}
          {toast.message}
        </div>
      )}

      {/* Mobile header */}
      <header className="lg:hidden bg-white border-b border-neutral-200 px-6 py-4 flex items-center justify-between sticky top-0 z-30 shadow-sm" dir="rtl">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-purple rounded-lg flex items-center justify-center text-white font-bold">إ</div>
          <span className="font-bold text-lg text-purple">إعدادات البريد</span>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 text-neutral-500 hover:text-purple bg-neutral-50 rounded-xl border border-neutral-200/80 transition-all">
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {sidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 bg-black/40 z-40 lg:hidden" />}
      {sidebarOpen && <Sidebar mobile />}

      {/* Desktop sidebar */}
      <div className="hidden lg:flex">
        <Sidebar />
      </div>

      {/* Main */}
      <main className="flex-1 p-6 lg:p-12 overflow-y-auto" dir="rtl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 mb-2">إعدادات البريد الإلكتروني</h1>
          <p className="text-neutral-500 font-medium text-sm">تكوين خادم SMTP المستخدم لإرسال رسائل التفعيل والتأكيد</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* SMTP Config Card */}
          <div className="bg-white rounded-[28px] border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-5">
            <h2 className="text-lg font-black text-neutral-900 mb-2">إعدادات الخادم</h2>

            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">خادم SMTP</label>
              <input
                value={config.host}
                onChange={(e) => setConfig({ ...config, host: e.target.value })}
                placeholder="smtp.gmail.com"
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-neutral-600 mb-1.5">المنفذ</label>
                <input
                  type="number"
                  value={config.port}
                  onChange={(e) => setConfig({ ...config, port: parseInt(e.target.value) })}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition"
                />
              </div>
              <div className="flex items-end pb-0.5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <div
                    onClick={() => setConfig({ ...config, use_tls: !config.use_tls })}
                    className={`w-10 h-5 rounded-full transition-colors ${config.use_tls ? "bg-purple" : "bg-neutral-300"} relative`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${config.use_tls ? "translate-x-5" : "translate-x-0.5"}`} />
                  </div>
                  <span className="text-sm font-bold text-neutral-600">TLS</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">اسم المستخدم (البريد)</label>
              <input
                value={config.username}
                onChange={(e) => setConfig({ ...config, username: e.target.value })}
                placeholder="you@gmail.com"
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">كلمة المرور / App Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={config.password}
                  onChange={(e) => setConfig({ ...config, password: e.target.value })}
                  placeholder="كلمة المرور أو App Password"
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition pl-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">عنوان المُرسِل (From)</label>
              <input
                value={config.from_email}
                onChange={(e) => setConfig({ ...config, from_email: e.target.value })}
                placeholder="Institut <you@gmail.com>"
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition"
              />
            </div>

            {config.updated_at && (
              <p className="text-xs text-neutral-400 font-medium">
                آخر تحديث: {new Date(config.updated_at).toLocaleString("ar")}
              </p>
            )}

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 bg-purple text-white py-3 rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition-all"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
            </button>
          </div>

          {/* Test Card */}
          <div className="bg-white rounded-[28px] border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-5 self-start">
            <h2 className="text-lg font-black text-neutral-900 mb-2">اختبار الإعدادات</h2>
            <p className="text-sm text-neutral-500 font-medium">
              أرسل رسالة اختبارية للتأكد من صحة إعدادات SMTP قبل الحفظ.
            </p>

            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">إرسال اختبار إلى</label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple/30 focus:border-purple transition"
              />
            </div>

            <button
              onClick={handleTest}
              disabled={testing}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-white py-3 rounded-xl font-bold text-sm hover:bg-emerald-600 disabled:opacity-60 transition-all"
            >
              {testing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {testing ? "جارٍ الإرسال..." : "إرسال رسالة اختبار"}
            </button>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700 font-medium space-y-1" dir="rtl">
              <p className="font-bold">ملاحظة Gmail:</p>
              <p>استخدم <strong>App Password</strong> وليس كلمة المرور العادية.</p>
              <p>المُرسِل الفعلي دائمًا هو عنوان Gmail المصادق عليه.</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
