"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import axios from "axios";
import { ShieldCheck, Loader2 } from "lucide-react";

export default function VerifyPage() {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    const email = localStorage.getItem("student_email");
    
    try {
      const response = await axios.post("http://localhost:8000/api/students/verify-email/", {
        email,
        otp_code: otp
      });
      localStorage.setItem("candidate_code", response.data.candidate_code);
      router.push("/register/success");
    } catch (err: any) {
      setError("رمز التحقق غير صحيح أو منتهي الصلاحية.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-6 islamic-pattern">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[40px] shadow-2xl border border-neutral-100 overflow-hidden"
      >
        <div className="bg-purple p-10 text-white text-center">
            <div className="w-20 h-20 bg-white/10 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <ShieldCheck size={40} />
            </div>
            <h1 className="text-3xl font-black mb-2">تفعيل الحساب</h1>
            <p className="text-purple-light font-medium">أدخل الرمز المرسل إلى بريدك الإلكتروني</p>
        </div>

        <form onSubmit={handleVerify} className="p-10 text-center">
            {error && (
                <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold border border-red-100">
                    {error}
                </div>
            )}

            <div className="space-y-6">
                <input 
                    type="text"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full text-center text-4xl font-black tracking-[0.5em] bg-neutral-50 border-2 border-neutral-200 rounded-3xl p-6 focus:outline-none focus:border-purple transition-all placeholder:text-neutral-200"
                    placeholder="000000"
                    required
                />
                
                <p className="text-sm text-neutral-400 font-medium">
                    لم يصلك الرمز؟ <button type="button" className="text-purple font-bold hover:underline">إعادة الإرسال</button>
                </p>

                <button 
                    type="submit"
                    disabled={loading || otp.length < 6}
                    className={`w-full py-5 rounded-3xl font-black text-xl transition-all shadow-xl ${
                        loading || otp.length < 6
                        ? "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                        : "bg-purple text-white hover:bg-purple-dark shadow-purple/20"
                    }`}
                >
                    {loading ? <Loader2 className="animate-spin mx-auto" /> : "تحقق وتفعيل"}
                </button>
            </div>
        </form>
      </motion.div>
    </div>
  );
}
