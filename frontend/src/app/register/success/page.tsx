"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { CheckCircle, Download, Printer, Home, Share2 } from "lucide-react";
import { useToast } from "@/components/Toast";

export default function SuccessPage() {
  const [candidateCode, setCandidateCode] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const toast = useToast();

  const getBackendUrl = (path: string) => {
    if (typeof window !== "undefined") {
      const apiEnv = process.env.NEXT_PUBLIC_API_URL;
      if (apiEnv && apiEnv.startsWith("http")) {
        try {
          const origin = new URL(apiEnv).origin;
          return `${origin}${path}`;
        } catch (e) {
          // ignore parsing error
        }
      }
      const isDevPort = window.location.port === "3000" || window.location.port === "3001";
      const backendPort = isDevPort ? ":8000" : "";
      return `${window.location.protocol}//${window.location.hostname}${backendPort}${path}`;
    }
    return path;
  };

  useEffect(() => {
    setCandidateCode(localStorage.getItem("candidate_code") || "ST2026-000000");
    const storedPdf = localStorage.getItem("pdf_url") || "";
    // Clean relative path if stored
    if (storedPdf) {
      const cleanPath = storedPdf.startsWith("http") 
        ? new URL(storedPdf).pathname 
        : storedPdf;
      setPdfUrl(getBackendUrl(cleanPath));
    }
  }, []);

  const handlePrint = () => {
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
    } else {
      window.print();
    }
  };

  const handleDownload = () => {
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
      toast.success("تم فتح تحميل وصل التسجيل بنجاح.");
    } else {
      // Fallback clean name mapping
      const safeName = "وصل التسجيل";
      const filename = `${safeName} - ${candidateCode}.pdf`;
      const fallbackUrl = getBackendUrl(`/media/pdfs/${filename}`);
      window.open(fallbackUrl, '_blank');
      toast.success("جاري تحميل وصل التسجيل...");
    }
  };

  const handleShare = async () => {
    const shareText = `تم تسجيلي بنجاح في برنامج اليوم الواحد! رمز المترشح الخاص بي هو: ${candidateCode}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'تسجيل برنامج اليوم الواحد',
          text: shareText,
          url: window.location.origin
        });
      } catch (err) {
        console.log("Error sharing", err);
      }
    } else {
      // Fallback: Copy to clipboard
      navigator.clipboard.writeText(shareText);
      toast.success("تم نسخ رمز المترشح والرسالة بنجاح إلى الحافظة!");
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4 sm:p-6 islamic-pattern">
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl w-full bg-white rounded-[28px] sm:rounded-[40px] shadow-2xl border border-neutral-100 overflow-hidden text-center"
      >
        <div className="bg-emerald-500 p-6 sm:p-12 text-white">
            <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                className="w-16 h-16 sm:w-24 sm:h-24 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6"
            >
                <CheckCircle className="h-10 w-10 sm:h-[60px] sm:w-[60px]" />
            </motion.div>
            <h1 className="text-2xl sm:text-4xl font-black mb-2 sm:mb-4">تم التسجيل بنجاح!</h1>
            <p className="text-emerald-100 text-sm sm:text-xl font-medium">مبارك، لقد أصبحت الآن مترشحاً رسمياً في البرنامج</p>
        </div>

        <div className="p-6 sm:p-12">
            <div className="bg-neutral-50 rounded-[20px] sm:rounded-[32px] p-6 sm:p-10 border-2 border-dashed border-neutral-200 mb-6 sm:mb-10">
                <p className="text-neutral-400 font-bold uppercase tracking-wider mb-2 text-xs sm:text-sm">رمز المترشح الخاص بك</p>
                <div className="text-3xl sm:text-5xl font-black text-purple tracking-tighter sm:tracking-normal">
                    {candidateCode}
                </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mb-6 sm:mb-10">
                <button 
                    onClick={handleDownload}
                    className="flex items-center justify-center gap-3 bg-purple text-white px-6 py-4 sm:px-8 sm:py-5 rounded-2xl sm:rounded-3xl font-black text-base sm:text-lg hover:bg-purple-dark transition-all shadow-xl shadow-purple/20"
                >
                    <Download className="h-5 w-5 sm:h-6 sm:w-6" />
                    تحميل الوصل (PDF)
                </button>
                <button 
                    onClick={handlePrint}
                    className="flex items-center justify-center gap-3 bg-white text-purple border-2 border-purple px-6 py-4 sm:px-8 sm:py-5 rounded-2xl sm:rounded-3xl font-black text-base sm:text-lg hover:bg-neutral-50 transition-all"
                >
                    <Printer className="h-5 w-5 sm:h-6 sm:w-6" />
                    طباعة الوصل
                </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between pt-10 border-t border-neutral-100">
                <Link 
                    href="/"
                    className="flex items-center gap-2 text-neutral-500 font-bold hover:text-purple transition-colors"
                >
                    <Home size={20} />
                    العودة للرئيسية
                </Link>
                
                <div className="flex gap-4">
                    <button 
                        onClick={handleShare}
                        className="p-4 bg-neutral-100 text-neutral-500 rounded-2xl hover:bg-neutral-200 transition-all flex items-center gap-2"
                    >
                        <Share2 size={20} />
                        <span className="text-xs font-bold">مشاركة</span>
                    </button>
                </div>
            </div>
        </div>
      </motion.div>
    </div>
  );
}
