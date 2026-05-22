"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Home, Mail, RefreshCw } from "lucide-react";

export default function CheckEmailPage() {
  return (
    <div
      className="min-h-screen bg-neutral-50 flex items-center justify-center p-4 sm:p-6 islamic-pattern"
      dir="rtl"
    >
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="max-w-lg w-full bg-white rounded-[28px] shadow-2xl border border-neutral-100 overflow-hidden text-center"
      >
        {/* ── Header ── */}
        <div className="bg-gradient-to-br from-purple to-violet-500 p-10 text-white">
          <motion.div
            initial={{ scale: 0, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 18, delay: 0.15 }}
            className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-5 border border-white/30"
          >
            <Mail className="w-10 h-10 text-white" />
          </motion.div>
          <h1 className="text-2xl font-black mb-2">تم استلام طلبكم بنجاح ✅</h1>
          <p className="text-purple-100 text-sm font-medium leading-relaxed">
            برنامج اليوم الواحد · المركز الثقافي الإسلامي لولاية سطيف
          </p>
        </div>

        {/* ── Body ── */}
        <div className="p-8 space-y-6">
          {/* Main message */}
          <div className="space-y-3">
            <p className="text-neutral-700 text-base leading-relaxed font-medium">
              لقد أرسلنا إليكم{" "}
              <span className="font-black text-purple">رابط تأكيد التسجيل</span>{" "}
              على بريدكم الإلكتروني.
            </p>
            <p className="text-neutral-600 text-sm leading-relaxed">
              يرجى فتح بريدكم الإلكتروني والضغط على الرابط الموجود في الرسالة لإتمام عملية التسجيل.
            </p>
          </div>

          {/* Steps card */}
          <div className="bg-neutral-50 rounded-2xl p-5 border border-neutral-100 space-y-3 text-right">
            {[
              { num: "١", text: "افتح بريدكم الإلكتروني" },
              { num: "٢", text: 'ابحثوا عن رسالة من "برنامج اليوم الواحد"' },
              { num: "٣", text: "اضغطوا على رابط تأكيد التسجيل" },
              { num: "٤", text: "ستُستكمل عملية التسجيل تلقائياً" },
            ].map((step) => (
              <div key={step.num} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-purple/10 text-purple font-black text-sm flex items-center justify-center shrink-0">
                  {step.num}
                </div>
                <p className="text-sm text-neutral-600 font-medium">{step.text}</p>
              </div>
            ))}
          </div>

          {/* Expiry notice */}
          <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            <RefreshCw className="text-amber-500 shrink-0" size={16} />
            <p className="text-amber-700 text-xs font-bold">
              الرابط صالح لمدة <span className="font-black">24 ساعة</span> من وقت الإرسال.
            </p>
          </div>

          {/* Spam note */}
          <p className="text-neutral-400 text-xs leading-relaxed">
            إذا لم تجدوا الرسالة في صندوق الوارد، يرجى مراجعة مجلد{" "}
            <span className="font-bold text-neutral-500">البريد غير المرغوب فيه (Spam)</span>.
          </p>

          {/* Back home */}
          <Link
            href="/"
            className="flex items-center justify-center gap-2 text-neutral-500 font-bold hover:text-purple transition-colors text-sm pt-2"
          >
            <Home size={16} />
            العودة إلى الصفحة الرئيسية
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
