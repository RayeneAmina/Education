"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, XCircle, Loader2, Home } from "lucide-react";
import Link from "next/link";
import { apiClient } from "@/lib/api";

type State = "loading" | "success" | "already_verified" | "error";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [state, setState] = useState<State>("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [candidateCode, setCandidateCode] = useState<string>("");
  const hasRun = useRef(false);

  // Extract the token outside the effect so we can safely track it
  const token = searchParams.get("token");

  useEffect(() => {
    // If no token is detected yet, wait for Next.js to complete client hydration
    if (!token) return;

    // Guard to ensure the backend endpoint is only called exactly once
    if (hasRun.current) return;
    hasRun.current = true;

    const verify = async () => {
      try {
        console.log("Sending verification token to backend...", token);
        const response = await apiClient.post("/api/auth/verify-email", { token });
        const data = response.data;

        if (data.candidate_code) {
          localStorage.setItem("candidate_code", data.candidate_code);
          setCandidateCode(data.candidate_code);
        }
        if (data.pdf_url) {
          localStorage.setItem("pdf_url", data.pdf_url);
        }

        setState(data.already_verified ? "already_verified" : "success");

        setTimeout(() => {
          router.push("/register/success");
        }, 2800);
      } catch (err: any) {
        console.error("Backend verification error:", err);
        const msg =
          err?.response?.data?.error ||
          "حدث خطأ غير متوقع. يرجى المحاولة لاحقاً.";
        setErrorMessage(msg);
        setState("error");
      }
    };

    verify();
  }, [token, router]); // Bind explicitly to token availability

  // Fallback state inside the inner component if the user arrives completely without a token
  useEffect(() => {
    // If hydration has finalized and absolutely no token exists in the URL structure
    if (!token && typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (!urlParams.get("token")) {
        setErrorMessage("لم يتم العثور على رمز التحقق في الرابط.");
        setState("error");
      }
    }
  }, [token]);

  return (
    <div
      className="min-h-screen bg-neutral-50 flex items-center justify-center p-4 islamic-pattern"
      dir="rtl"
    >
      <AnimatePresence mode="wait">
        {/* ── Loading ── */}
        {state === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-neutral-100 p-10 text-center"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
              className="w-16 h-16 bg-purple/10 rounded-2xl flex items-center justify-center mx-auto mb-6"
            >
              <Loader2 className="w-8 h-8 text-purple" />
            </motion.div>
            <h2 className="text-xl font-black text-neutral-800 mb-2">
              جاري التحقق من هويتكم...
            </h2>
            <p className="text-neutral-500 text-sm font-medium">
              يرجى الانتظار لحظة، نقوم بتأكيد تسجيلكم.
            </p>
          </motion.div>
        )}

        {/* ── Success ── */}
        {(state === "success" || state === "already_verified") && (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-neutral-100 overflow-hidden text-center"
          >
            <div className="bg-gradient-to-br from-emerald-500 to-teal-500 p-10 text-white">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.1 }}
                className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4"
              >
                <CheckCircle className="w-10 h-10 text-white" />
              </motion.div>
              <h1 className="text-2xl font-black mb-1">تم التحقق بنجاح! 🎉</h1>
              <p className="text-emerald-100 text-sm font-medium">
                {state === "already_verified"
                  ? "تم تأكيد تسجيلكم مسبقاً."
                  : "تم تأكيد تسجيلكم في برنامج اليوم الواحد."}
              </p>
            </div>

            <div className="p-8 space-y-5">
              {candidateCode && (
                <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5">
                  <p className="text-emerald-600 text-xs font-bold mb-2 uppercase tracking-wider">
                    رقم مترشحكم
                  </p>
                  <div className="text-3xl font-black text-emerald-700 font-mono tracking-widest">
                    {candidateCode}
                  </div>
                </div>
              )}

              <p className="text-neutral-500 text-sm leading-relaxed">
                سيتم توجيهكم تلقائياً إلى صفحة التسجيل...
                <br />
                كما تم إرسال استمارة التسجيل PDF إلى بريدكم الإلكتروني.
              </p>

              <div className="w-full bg-neutral-100 rounded-full h-1.5 overflow-hidden">
                <motion.div
                  className="h-full bg-emerald-500 rounded-full"
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 2.6, ease: "linear" }}
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Error ── */}
        {state === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-neutral-100 overflow-hidden text-center"
          >
            <div className="bg-gradient-to-br from-red-500 to-rose-600 p-10 text-white">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 180, damping: 18 }}
                className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4"
              >
                <XCircle className="w-10 h-10 text-white" />
              </motion.div>
              <h1 className="text-2xl font-black mb-1">فشل التحقق</h1>
              <p className="text-red-100 text-sm font-medium">يرجى مراجعة الخطأ أدناه</p>
            </div>

            <div className="p-8 space-y-5">
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
                <p className="text-red-700 text-sm font-bold">{errorMessage}</p>
              </div>

              <div className="space-y-3">
                <p className="text-neutral-500 text-sm leading-relaxed">
                  إذا انتهت صلاحية الرابط، يمكنكم إعادة التسجيل مجدداً.
                </p>
                <Link
                  href="/register/form"
                  className="w-full flex items-center justify-center gap-2 bg-purple text-white font-black py-3 px-6 rounded-2xl hover:bg-purple-dark transition-all shadow-lg shadow-purple/20"
                >
                  إعادة التسجيل
                </Link>
                <Link
                  href="/"
                  className="flex items-center justify-center gap-2 text-neutral-400 font-bold hover:text-purple transition-colors text-sm"
                >
                  <Home size={16} />
                  العودة إلى الرئيسية
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full bg-white rounded-3xl p-10 text-center border border-neutral-100 shadow-2xl">
          <Loader2 className="w-8 h-8 text-purple animate-spin mx-auto mb-4" />
          <p className="text-neutral-500 font-medium text-sm">جاري تهيئة الصفحة...</p>
        </div>
      </div>
    }>
      <VerifyEmailInner />
    </Suspense>
  );
}