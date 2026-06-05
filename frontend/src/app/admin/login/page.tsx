"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Lock, User, AlertCircle } from "lucide-react";
import { AnimatedInput, AnimatedButton } from "@/components/AnimatedFormControls";
import { useToast } from "@/components/Toast";
import { apiClient, translateErrorMessage } from "@/lib/api";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const router = useRouter();
  const toast = useToast();

  // Create dummy register properties to satisfy AnimatedInput structure without heavy react-hook-form integration for a basic 2-field form
  const registerProps = (name: string, value: string, setValue: (val: string) => void) => ({
    name,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value),
    onBlur: () => {},
    ref: () => {},
  } as any);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      toast.warning("يرجى إدخال اسم المستخدم وكلمة المرور.");
      setShakeCount(prev => prev + 1);
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.post("/api/auth/token/", {
        username,
        password
      });
      const { access, role } = response.data;
      if (role !== 'admin') {
        setError('هذا الحساب ليس حساب مدير.');
        toast.error('هذا الحساب ليس حساب مدير.');
        setShakeCount(prev => prev + 1);
        return;
      }
      localStorage.setItem("admin_token", access);
      toast.success("تم تسجيل الدخول بنجاح! مرحباً بك في لوحة التحكم.");
      router.push("/admin/dashboard");
    } catch (err: any) {
      const friendlyMsg = err.response?.status === 401
        ? "اسم المستخدم أو كلمة المرور غير صحيحة."
        : translateErrorMessage(err);
      setError(friendlyMsg);
      toast.error(friendlyMsg);
      setShakeCount(prev => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-purple-dark flex items-center justify-center p-6 islamic-pattern">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[40px] shadow-2xl p-10 border border-neutral-100 relative"
      >
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-purple/10 rounded-3xl flex items-center justify-center mx-auto mb-6 text-purple">
            <Lock size={40} />
          </div>
          <h1 className="text-3xl font-black text-neutral-900 mb-2 animate-fade-in">لوحة التحكم</h1>
          <p className="text-neutral-500 font-bold">تسجيل الدخول للإدارة</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold border border-red-100 flex gap-2 items-center"
            >
              <AlertCircle size={18} />
              <span>{error}</span>
            </motion.div>
          )}

          <AnimatedInput 
            label="اسم المستخدم"
            register={registerProps("username", username, setUsername)}
            error={error ? { type: "required", message: "" } : undefined}
            icon={<User size={20} />}
            shakeTrigger={shakeCount}
            placeholder="admin"
            required
          />

          <AnimatedInput 
            label="كلمة المرور"
            type="password"
            register={registerProps("password", password, setPassword)}
            error={error ? { type: "required", message: "" } : undefined}
            icon={<Lock size={20} />}
            shakeTrigger={shakeCount}
            placeholder="••••••••"
            required
          />

          <AnimatedButton 
            type="submit"
            loading={loading}
            className="w-full bg-purple hover:bg-purple-dark text-white font-black"
          >
            دخول
          </AnimatedButton>
        </form>
      </motion.div>
    </div>
  );
}
