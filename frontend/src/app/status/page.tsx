"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, UserCircle, Calendar, Clock, BadgeCheck, Download, Mail, FileText, AlertCircle } from "lucide-react";
import { AnimatedInput, AnimatedButton } from "@/components/AnimatedFormControls";
import { useToast } from "@/components/Toast";
import { apiClient, translateErrorMessage } from "@/lib/api";

export default function StatusPage() {
  const [email, setEmail] = useState("");
  const [candidateCode, setCandidateCode] = useState("");
  const [status_info, setStatusInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const toast = useToast();

  const registerProps = (name: string, value: string, setValue: (val: string) => void) => ({
    name,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value),
    onBlur: () => {},
    ref: () => {},
  } as any);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !candidateCode.trim()) {
      toast.warning("يرجى ملء جميع الحقول المطلوبة للبحث.");
      setShakeCount(prev => prev + 1);
      return;
    }

    setLoading(true);
    setError(null);
    setStatusInfo(null);
    
    try {
      const response = await apiClient.post("/api/students/check-status/", {
        email,
        candidate_code: candidateCode
      });
      setStatusInfo(response.data);
      toast.success("تم العثور على معلومات ملفك بنجاح!");
    } catch (err: any) {
      const friendlyMsg = err.response?.status === 400 || err.response?.status === 404
        ? "المعلومات المقدمة غير صحيحة. يرجى التأكد من البريد الإلكتروني ورمز المترشح."
        : translateErrorMessage(err);
      setError(friendlyMsg);
      toast.error(friendlyMsg);
      setShakeCount(prev => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'bg-emerald-500';
      case 'rejected': return 'bg-red-500';
      case 'interview': return 'bg-purple';
      default: return 'bg-amber-500';
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 px-4 sm:px-6 lg:px-20 py-10 sm:py-20 islamic-pattern">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10 sm:mb-16">
          <h1 className="text-3xl sm:text-5xl font-black text-neutral-900 mb-4 sm:mb-6">متابعة حالة الطلب</h1>
          <p className="text-base sm:text-xl text-neutral-500 font-medium max-w-xl mx-auto">
            أدخل بريدك الإلكتروني ورمز المترشح الخاص بك للاطلاع على موعد المقابلة وحالة قبولك.
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-8 lg:gap-12">
          {/* Search Form */}
          <div className="lg:col-span-2">
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white p-5 sm:p-8 rounded-[28px] sm:rounded-[40px] shadow-xl border border-neutral-100"
            >
              <form onSubmit={handleCheck} className="space-y-6">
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
                  label="البريد الإلكتروني"
                  type="email"
                  register={registerProps("email", email, setEmail)}
                  error={error ? { type: "required", message: "" } : undefined}
                  icon={<Mail size={20} />}
                  shakeTrigger={shakeCount}
                  placeholder="example@mail.com"
                  required
                />

                <AnimatedInput 
                  label="رمز المترشح"
                  register={registerProps("candidateCode", candidateCode, setCandidateCode)}
                  error={error ? { type: "required", message: "" } : undefined}
                  icon={<FileText size={20} />}
                  shakeTrigger={shakeCount}
                  placeholder="ST2026-000000"
                  required
                />

                <AnimatedButton 
                  type="submit"
                  loading={loading}
                  className="w-full bg-purple hover:bg-purple-dark text-white font-black flex items-center justify-center gap-3"
                >
                  <Search size={22} />
                  <span>بحث</span>
                </AnimatedButton>
              </form>
            </motion.div>
          </div>

          {/* Results Display */}
          <div className="lg:col-span-3">
            <AnimatePresence mode="wait">
              {status_info ? (
                <motion.div 
                  key="results"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 350, damping: 25 }}
                  className="bg-white rounded-[28px] sm:rounded-[40px] shadow-2xl border border-neutral-100 overflow-hidden"
                >
                  <div className={`p-5 sm:p-8 text-white ${getStatusColor(status_info.status)} relative`}>
                    <div className="absolute inset-0 z-0 islamic-pattern opacity-10" />
                    <div className="relative z-10 flex items-center justify-between mb-4">
                      <BadgeCheck className="h-8 w-8 sm:h-10 sm:w-10" />
                      <span className="bg-white/20 px-3 py-1 rounded-full text-xs sm:text-sm font-bold backdrop-blur-sm">
                        الحالة: {status_info.status_display}
                      </span>
                    </div>
                    <h3 className="relative z-10 text-xl sm:text-3xl font-black leading-normal">{status_info.full_name}</h3>
                  </div>

                  <div className="p-5 sm:p-10 space-y-6 sm:space-y-8">
                    <div className="grid grid-cols-2 gap-4 sm:gap-8">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-neutral-400 font-bold text-xs sm:text-sm">
                          <UserCircle size={16} />
                          رمز المترشح
                        </div>
                        <div className="text-base sm:text-2xl font-black text-neutral-800 tracking-wider">
                          {status_info.candidate_code}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-neutral-400 font-bold text-xs sm:text-sm">
                          <Calendar size={16} />
                          موعد المقابلة
                        </div>
                        <div className="text-base sm:text-2xl font-black text-neutral-800">
                          {status_info.interview_date ? new Date(status_info.interview_date).toLocaleDateString('ar-DZ') : 'لم يحدد بعد'}
                        </div>
                      </div>
                      {status_info.interview_date && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-neutral-400 font-bold text-xs sm:text-sm">
                            <Clock size={16} />
                            التوقيت
                          </div>
                          <div className="text-base sm:text-2xl font-black text-neutral-800">
                            {new Date(status_info.interview_date).toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-6 bg-neutral-50 rounded-2xl sm:rounded-3xl border border-neutral-100 space-y-4">
                      <p className="text-xs sm:text-base text-neutral-600 font-medium leading-relaxed">
                        يرجى الحضور قبل الموعد بـ 15 دقيقة مصحوباً ببطاقة التعريف الوطنية ووصل التسجيل المطبوع.
                      </p>
                      {status_info.pdf_url && (
                        <button 
                          onClick={() => window.open(status_info.pdf_url, '_blank')}
                          className="w-full flex items-center justify-center gap-2 bg-white border-2 border-purple text-purple py-2.5 sm:py-3 rounded-xl sm:rounded-2xl text-sm sm:text-base font-bold hover:bg-purple hover:text-white transition-all shadow-md active:scale-95"
                        >
                          <Download size={18} />
                          تحميل وصل التسجيل (PDF)
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="h-full border-4 border-dashed border-neutral-200 rounded-[28px] sm:rounded-[40px] flex items-center justify-center text-neutral-300 font-black text-lg sm:text-2xl p-6 sm:p-12 text-center min-h-[300px]">
                  المعلومات ستظهر هنا عند البحث
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
