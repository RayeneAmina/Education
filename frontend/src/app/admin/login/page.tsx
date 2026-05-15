"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Lock, User, Loader2 } from "lucide-react";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.post("http://localhost:8000/api/auth/token/", {
        username,
        password
      });
      localStorage.setItem("admin_token", response.data.access);
      router.push("/admin/dashboard");
    } catch (err: any) {
      setError("اسم المستخدم أو كلمة المرور غير صحيحة.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-purple-dark flex items-center justify-center p-6 islamic-pattern">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[40px] shadow-2xl p-10"
      >
        <div className="text-center mb-10">
            <div className="w-20 h-20 bg-purple/10 rounded-3xl flex items-center justify-center mx-auto mb-6 text-purple">
                <Lock size={40} />
            </div>
            <h1 className="text-3xl font-black text-neutral-900 mb-2">لوحة التحكم</h1>
            <p className="text-neutral-500 font-medium">تسجيل الدخول للإدارة</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
            {error && (
                <div className="p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold border border-red-100">
                    {error}
                </div>
            )}

            <div className="space-y-2">
                <label className="text-sm font-bold text-neutral-600">اسم المستخدم</label>
                <div className="relative">
                    <User className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                    <input 
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                        placeholder="admin"
                        required
                    />
                </div>
            </div>

            <div className="space-y-2">
                <label className="text-sm font-bold text-neutral-600">كلمة المرور</label>
                <div className="relative">
                    <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                    <input 
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                        placeholder="••••••••"
                        required
                    />
                </div>
            </div>

            <button 
                type="submit"
                disabled={loading}
                className="w-full bg-purple text-white py-5 rounded-[24px] font-black text-xl hover:bg-purple-dark transition-all flex items-center justify-center gap-3 shadow-xl shadow-purple/20"
            >
                {loading ? <Loader2 className="animate-spin" /> : "دخول"}
            </button>
        </form>
      </motion.div>
    </div>
  );
}
