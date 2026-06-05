"use client";
import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, KeyRound, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { apiClient } from "@/lib/api";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router       = useRouter();
  const token        = searchParams.get('token') || '';

  const [password, setPassword]   = useState('');
  const [confirm, setConfirm]     = useState('');
  const [showPwd, setShowPwd]     = useState(false);
  const [loading, setLoading]     = useState(false);
  const [done, setDone]           = useState(false);
  const [error, setError]         = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { setError('كلمتا المرور غير متطابقتين.'); return; }
    if (password.length < 6)  { setError('يجب أن تكون كلمة المرور 6 أحرف على الأقل.'); return; }
    setLoading(true); setError('');
    try {
      await apiClient.post("/api/auth/student/reset-password/", { token, password });
      setDone(true);
      setTimeout(() => router.push('/student/login'), 3000);
    } catch (e: any) { setError(e?.response?.data?.error || 'حدث خطأ. يرجى المحاولة لاحقاً.'); }
    finally { setLoading(false); }
  };

  if (!token) return (
    <div className="text-center space-y-3">
      <p className="text-red-500 font-bold">الرابط غير صالح أو منتهي الصلاحية.</p>
      <Link href="/student/forgot-password" className="text-indigo-600 font-bold text-sm hover:underline">طلب رابط جديد</Link>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4">
          <KeyRound size={26} />
        </div>
        <h1 className="text-2xl font-black text-neutral-900">تعيين كلمة مرور جديدة</h1>
        <p className="text-neutral-500 text-sm mt-1">أدخل كلمة المرور الجديدة لبوابة الطالب</p>
      </div>

      {done ? (
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto">
            <CheckCircle2 size={32} className="text-emerald-600" />
          </div>
          <p className="font-black text-neutral-900">تم تغيير كلمة المرور!</p>
          <p className="text-sm text-neutral-500">سيتم توجيهك لصفحة تسجيل الدخول...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-neutral-600 mb-1.5">كلمة المرور الجديدة</label>
            <div className="relative">
              <input type={showPwd ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                className="w-full border border-neutral-200 rounded-xl px-4 py-3 pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/30 transition"
                placeholder="6 أحرف على الأقل" required />
              <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
                {showPwd ? <EyeOff size={16}/> : <Eye size={16}/>}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-neutral-600 mb-1.5">تأكيد كلمة المرور</label>
            <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
              className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/30 transition"
              placeholder="أعد كتابة كلمة المرور" required />
          </div>
          {error && <p className="text-red-500 text-sm font-bold bg-red-50 px-4 py-2.5 rounded-xl">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-xl font-black text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
            {loading ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
            حفظ كلمة المرور الجديدة
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-[28px] shadow-xl w-full max-w-sm p-8">
        <Suspense fallback={<div className="flex justify-center py-8"><div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"/></div>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
