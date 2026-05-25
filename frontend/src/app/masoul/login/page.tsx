"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { apiClient } from "@/lib/api";

export default function MasoulLoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const res = await apiClient.post("/api/auth/token/", form);
      const { access, role, full_name } = res.data;
      if (role !== 'imam' && role !== 'admin') { setError('هذا الحساب ليس حساب المسؤول.'); return; }
      localStorage.setItem("masoul_token", access);
      localStorage.setItem("masoul_info", JSON.stringify({ full_name, role }));
      router.push("/masoul/dashboard");
    } catch { setError('اسم المستخدم أو كلمة المرور غير صحيحة.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-[28px] shadow-xl w-full max-w-sm p-8 space-y-6">
        <div className="text-center">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white font-black text-2xl mx-auto mb-4">م</div>
          <h1 className="text-2xl font-black text-neutral-900">دخول المسؤول</h1>
          <p className="text-neutral-500 text-sm mt-1">لوحة إدارة الطلاب</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">اسم المستخدم</label>
            <input value={form.username} onChange={e=>setForm({...form,username:e.target.value})} className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30 focus:border-emerald-500 transition" required />
          </div>
          <div><label className="block text-sm font-bold text-neutral-600 mb-1.5">كلمة المرور</label>
            <div className="relative">
              <input type={showPwd?'text':'password'} value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="w-full border border-neutral-200 rounded-xl px-4 py-3 pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30 focus:border-emerald-500 transition" required />
              <button type="button" onClick={()=>setShowPwd(!showPwd)} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">{showPwd?<EyeOff size={16}/>:<Eye size={16}/>}</button>
            </div>
          </div>
          {error && <p className="text-red-500 text-sm font-bold bg-red-50 px-4 py-2.5 rounded-xl">{error}</p>}
          <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-3 rounded-xl font-black text-sm hover:bg-emerald-700 disabled:opacity-60 transition">
            {loading ? <><Loader2 size={16} className="animate-spin" />جارٍ الدخول...</> : 'دخول'}
          </button>
        </form>
      </div>
    </div>
  );
}
