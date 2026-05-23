"use client";
import { useState } from "react";
import Link from "next/link";
import { Loader2, Mail, ArrowRight, CheckCircle2 } from "lucide-react";
import { apiClient } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail]     = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent]       = useState(false);
  const [error, setError]     = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await apiClient.post("/api/auth/student/forgot-password/", { email });
      setSent(true);
    } catch { setError('حدث خطأ. يرجى المحاولة لاحقاً.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-[28px] shadow-xl w-full max-w-sm p-8 space-y-6">
        <div className="text-center">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4">
            <Mail size={26} />
          </div>
          <h1 className="text-2xl font-black text-neutral-900">نسيت كلمة المرور؟</h1>
          <p className="text-neutral-500 text-sm mt-1">أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين</p>
        </div>

        {sent ? (
          <div className="text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto">
              <CheckCircle2 size={32} className="text-emerald-600" />
            </div>
            <p className="font-black text-neutral-900">تم الإرسال!</p>
            <p className="text-sm text-neutral-500">إذا كان البريد مسجّلاً، ستصل إليك رسالة خلال دقائق. تحقق من مجلد الرسائل غير المرغوب فيها.</p>
            <Link href="/student/login" className="block text-indigo-600 font-bold text-sm hover:underline">
              العودة لتسجيل الدخول
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">البريد الإلكتروني</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-500 transition"
                placeholder="example@mail.com" required />
            </div>
            {error && <p className="text-red-500 text-sm font-bold bg-red-50 px-4 py-2.5 rounded-xl">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-xl font-black text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
              إرسال رابط إعادة التعيين
            </button>
            <Link href="/student/login" className="flex items-center justify-center gap-1 text-sm text-neutral-400 hover:text-neutral-600 font-bold">
              <ArrowRight size={14} /> العودة لتسجيل الدخول
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
