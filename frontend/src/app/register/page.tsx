"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function RegisterLanding() {
  const [accepted, setAccepted] = useState(false);
  const router = useRouter();

  // Clear stale registration data when landing on the register page
  useEffect(() => {
    localStorage.removeItem("student_email");
    localStorage.removeItem("candidate_code");
    localStorage.removeItem("registration_step");
  }, []);

  const handleContinue = () => {
    if (accepted) {
      router.push("/register/form");
    }
  };

  const terms = [
    "الالتزام بالحضور الشخصي في جميع فقرات البرنامج.",
    "صحة جميع المعلومات والوثائق المقدمة في ملف التسجيل.",
    "احترام القوانين والأنظمة الداخلية المعمول بها في البرنامج.",
    "المشاركة في جميع الاختبارات والأنشطة المقررة.",
    "الموافقة على مراجعة الإدارة المختصة لملف المترشح.",
    "مقعد المشاركة مخصص للمسجل فقط وغير قابل للتحويل.",
  ];

  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-6 islamic-pattern">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl w-full bg-white rounded-3xl shadow-xl border border-neutral-100 overflow-hidden"
      >
        <div className="bg-purple p-8 text-white text-center">
            <h1 className="text-3xl font-black mb-2">شروط التسجيل</h1>
            <p className="text-purple-light font-medium">يرجى قراءة الشروط والموافقة عليها للمتابعة</p>
        </div>

        <div className="p-8 lg:p-12">
            <div className="space-y-6 mb-12">
                {terms.map((term, index) => (
                    <div key={index} className="flex gap-4 items-start bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
                        <CheckCircle2 className="text-purple shrink-0 mt-1" size={20} />
                        <span className="text-neutral-700 font-medium leading-relaxed">{term}</span>
                    </div>
                ))}
            </div>

            <div className="flex items-start gap-3 p-6 bg-purple/5 rounded-2xl border border-purple/10 mb-8">
                <input 
                    type="checkbox" 
                    id="accept"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                    className="mt-1.5 w-5 h-5 accent-purple rounded-md cursor-pointer"
                />
                <label htmlFor="accept" className="text-neutral-900 font-bold cursor-pointer select-none">
                    أقر بأنني قرأت كافة الشروط المذكورة أعلاه وأوافق على الالتزام بها طوال فترة البرنامج.
                </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
                <Link 
                    href="/"
                    className="flex-1 px-5 py-3 sm:px-8 sm:py-4 rounded-2xl font-bold text-neutral-500 hover:bg-neutral-100 transition-all text-center text-sm sm:text-base"
                >
                    إلغاء
                </Link>
                <button 
                    disabled={!accepted}
                    onClick={handleContinue}
                    className={`flex-[2] px-5 py-3 sm:px-8 sm:py-4 rounded-2xl font-black text-base sm:text-xl transition-all shadow-lg flex items-center justify-center gap-3 ${
                        accepted 
                        ? "bg-purple text-white hover:bg-purple-dark shadow-purple/20" 
                        : "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                    }`}
                >
                    المتابعة للتسجيل
                    <ArrowLeft size={20} />
                </button>
            </div>
        </div>
      </motion.div>
    </div>
  );
}
