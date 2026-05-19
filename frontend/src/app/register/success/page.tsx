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

  useEffect(() => {
    setCandidateCode(localStorage.getItem("candidate_code") || "ST2026-000000");
    const storedPdf = localStorage.getItem("pdf_url") || "";
    // If it's a relative URL, prepend host
    if (storedPdf && !storedPdf.startsWith("http")) {
      setPdfUrl(`http://localhost:8000${storedPdf}`);
    } else {
      setPdfUrl(storedPdf);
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
      window.open(`http://localhost:8000/media/pdfs/${candidateCode}.pdf`, '_blank');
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
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-6 islamic-pattern">
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl w-full bg-white rounded-[40px] shadow-2xl border border-neutral-100 overflow-hidden text-center"
      >
        <div className="bg-emerald-500 p-12 text-white">
            <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-6"
            >
                <CheckCircle size={60} />
            </motion.div>
            <h1 className="text-4xl font-black mb-4">تم التسجيل بنجاح!</h1>
            <p className="text-emerald-100 text-xl font-medium">مبارك، لقد أصبحت الآن مترشحاً رسمياً في البرنامج</p>
        </div>

        <div className="p-12">
            <div className="bg-neutral-50 rounded-[32px] p-10 border-2 border-dashed border-neutral-200 mb-10">
                <p className="text-neutral-400 font-bold uppercase tracking-wider mb-2 text-sm">رمز المترشح الخاص بك</p>
                <div className="text-5xl font-black text-purple tracking-tighter sm:tracking-normal">
                    {candidateCode}
                </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mb-10">
                <button 
                    onClick={handleDownload}
                    className="flex items-center justify-center gap-3 bg-purple text-white px-8 py-5 rounded-3xl font-black text-lg hover:bg-purple-dark transition-all shadow-xl shadow-purple/20"
                >
                    <Download size={24} />
                    تحميل الوصل (PDF)
                </button>
                <button 
                    onClick={handlePrint}
                    className="flex items-center justify-center gap-3 bg-white text-purple border-2 border-purple px-8 py-5 rounded-3xl font-black text-lg hover:bg-neutral-50 transition-all"
                >
                    <Printer size={24} />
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
