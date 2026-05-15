"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { Search, UserCircle, Calendar, Clock, BadgeCheck, Loader2, Download } from "lucide-react";

export default function StatusPage() {
  const [email, setEmail] = useState("");
  const [candidateCode, setCandidateCode] = useState("");
  const [status_info, setStatusInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusInfo(null);
    
    try {
      const response = await axios.post("http://localhost:8000/api/students/check-status/", {
        email,
        candidate_code: candidateCode
      });
      setStatusInfo(response.data);
    } catch (err: any) {
      setError("المعلومات المقدمة غير صحيحة. يرجى التأكد من البريد الإلكتروني ورمز المترشح.");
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
    <div className="min-h-screen bg-neutral-50 px-6 lg:px-20 py-20 islamic-pattern">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-16">
            <h1 className="text-5xl font-black text-neutral-900 mb-6">متابعة حالة الطلب</h1>
            <p className="text-xl text-neutral-500 font-medium max-w-xl mx-auto">
                أدخل بريدك الإلكتروني ورمز المترشح الخاص بك للاطلاع على موعد المقابلة وحالة قبولك.
            </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-12">
            {/* Search Form */}
            <div className="lg:col-span-2">
                <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="bg-white p-8 rounded-[40px] shadow-xl border border-neutral-100"
                >
                    <form onSubmit={handleCheck} className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-neutral-600">البريد الإلكتروني</label>
                            <input 
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                                placeholder="example@mail.com"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-neutral-600">رمز المترشح</label>
                            <input 
                                type="text"
                                value={candidateCode}
                                onChange={(e) => setCandidateCode(e.target.value)}
                                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                                placeholder="ST2026-000000"
                                required
                            />
                        </div>
                        <button 
                            type="submit"
                            disabled={loading}
                            className="w-full bg-purple text-white py-5 rounded-[24px] font-black text-xl hover:bg-purple-dark transition-all flex items-center justify-center gap-3 shadow-xl shadow-purple/20"
                        >
                            {loading ? <Loader2 className="animate-spin" /> : (
                                <>
                                    <Search size={24} />
                                    بحث
                                </>
                            )}
                        </button>
                    </form>

                    {error && (
                        <div className="mt-8 p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold border border-red-100">
                            {error}
                        </div>
                    )}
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
                            className="bg-white rounded-[40px] shadow-2xl border border-neutral-100 overflow-hidden"
                        >
                            <div className={`p-8 text-white ${getStatusColor(status_info.status)}`}>
                                <div className="flex items-center justify-between mb-4">
                                    <BadgeCheck size={40} />
                                    <span className="bg-white/20 px-4 py-1 rounded-full text-sm font-bold">
                                        الحالة: {status_info.status_display}
                                    </span>
                                </div>
                                <h3 className="text-3xl font-black">{status_info.full_name}</h3>
                            </div>

                            <div className="p-10 space-y-8">
                                <div className="grid sm:grid-cols-2 gap-8">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 text-neutral-400 font-bold text-sm">
                                            <UserCircle size={18} />
                                            رمز المترشح
                                        </div>
                                        <div className="text-2xl font-black text-neutral-800 tracking-wider">
                                            {status_info.candidate_code}
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 text-neutral-400 font-bold text-sm">
                                            <Calendar size={18} />
                                            موعد المقابلة
                                        </div>
                                        <div className="text-2xl font-black text-neutral-800">
                                            {status_info.interview_date ? new Date(status_info.interview_date).toLocaleDateString('ar-DZ') : 'لم يحدد بعد'}
                                        </div>
                                    </div>
                                    {status_info.interview_date && (
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 text-neutral-400 font-bold text-sm">
                                                <Clock size={18} />
                                                التوقيت
                                            </div>
                                            <div className="text-2xl font-black text-neutral-800">
                                                {new Date(status_info.interview_date).toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="p-6 bg-neutral-50 rounded-3xl border border-neutral-100 space-y-4">
                                    <p className="text-neutral-600 font-medium leading-relaxed">
                                        يرجى الحضور قبل الموعد بـ 15 دقيقة مصحوباً ببطاقة التعريف الوطنية ووصل التسجيل المطبوع.
                                    </p>
                                    {status_info.pdf_url && (
                                        <button 
                                            onClick={() => window.open(status_info.pdf_url, '_blank')}
                                            className="w-full flex items-center justify-center gap-2 bg-white border-2 border-purple text-purple py-3 rounded-2xl font-bold hover:bg-purple hover:text-white transition-all"
                                        >
                                            <Download size={20} />
                                            تحميل وصل التسجيل (PDF)
                                        </button>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    ) : (
                        <div className="h-full border-4 border-dashed border-neutral-200 rounded-[40px] flex items-center justify-center text-neutral-300 font-black text-2xl p-12 text-center">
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
