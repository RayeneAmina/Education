"use client";

import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import {
  MoveLeft, User, Play, ChevronRight, ChevronLeft,
  FileText, Upload, Send
} from "lucide-react";
import institutionLogo from "@/images/institution_logo.png";
import programLogo from "@/images/program_logo.png";
import { apiClient } from "@/lib/api";

// ── Registration steps ────────────────────────────────────────────────────────
const STEPS = [
  { icon: FileText, label: "قراءة الشروط والموافقة عليها" },
  { icon: Upload, label: "تعبئة استمارة التسجيل" },
  { icon: Send, label: "تأكيد إرسال الطلب" },
];

export default function Home() {
  const [studentHref, setStudentHref]       = useState("/student/login");
  const [carouselIdx, setCarouselIdx]       = useState(0);
  const [isRegistrationOpen, setIsOpen]     = useState<boolean | null>(null);
  const [videoPlaying, setVideoPlaying]     = useState(false);
  const [carouselImages, setCarouselImages] = useState<{src: string; alt: string}[]>([]);
  const [siteSettings, setSiteSettings]    = useState({ video_url: "", video_file_url: "", video_title: "كيفية التسجيل في الموقع", video_subtitle: "شاهد خطوات التسجيل بالتفصيل وإنشاء حسابك وإرسال طلب التسجيل بسهولة" });

  // ── Load student auth state
  useEffect(() => {
    const token = localStorage.getItem("student_token");
    if (token) setStudentHref("/student/dashboard");
  }, []);

  // ── Check if any program is currently open for registration
  useEffect(() => {
    apiClient.get("/api/programs/open/")
      .then(r => setIsOpen(r.data?.length > 0))
      .catch(() => setIsOpen(false));
  }, []);

  // ── Load dynamic carousel + site settings
  useEffect(() => {
    apiClient.get("/api/carousel/").then(r => {
      const slides = r.data.filter((s: any) => s.is_active);
      if (slides.length > 0) setCarouselImages(slides.map((s: any) => ({ src: s.image_url, alt: s.alt_text })));
    }).catch(() => {});
    apiClient.get("/api/settings/site/").then(r => setSiteSettings(r.data)).catch(() => {});
  }, []);

  // ── Carousel auto-play
  const carouselLen = carouselImages.length || 1;
  const next = useCallback(() => setCarouselIdx(i => (i + 1) % carouselLen), [carouselLen]);
  const prev = useCallback(() => setCarouselIdx(i => (i - 1 + carouselLen) % carouselLen), [carouselLen]);

  useEffect(() => {
    const t = setInterval(next, 4500);
    return () => clearInterval(t);
  }, [carouselIdx, next]);

  return (
    <div className="min-h-screen bg-neutral-50 relative overflow-hidden" dir="rtl">
      {/* Background pattern */}
      <div className="absolute inset-0 z-0 islamic-pattern" />

      {/* ── Navbar ─────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-nav h-16 sm:h-20 px-4 sm:px-8 lg:px-20 flex items-center justify-between">
        {/* Logo + name */}
        <div className="flex items-center gap-3">
          <img src={institutionLogo.src} alt="المركز الثقافي الإسلامي" className="h-9 sm:h-12 w-auto object-contain" />
          <span className="font-bold text-base sm:text-xl text-purple hidden lg:block border-r-2 border-neutral-200 pr-4">
            المركز الثقافي الإسلامي لولاية سطيف
          </span>
        </div>

        {/* Nav actions */}
        <div className="flex items-center gap-3">
          <Link
            href={studentHref}
            className="flex items-center gap-2 px-3 py-2 sm:px-4 rounded-full border-2 border-purple text-purple text-sm font-bold hover:bg-purple/5 transition"
          >
            <User size={15} />
            <span className="hidden sm:inline">فضاء الطالب</span>
          </Link>
          <Link
            href="/register/terms"
            className="bg-purple text-white px-3 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold hover:bg-purple-dark transition-all shadow-lg shadow-purple/20 whitespace-nowrap"
          >
            ابدأ التسجيل
          </Link>
        </div>
      </nav>

      {/* ── Dynamic registration badge strip ──────────────────────────── */}
      <div className="relative z-10 pt-16 sm:pt-20">
        {isRegistrationOpen === true && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-purple/10 border-b border-purple/20 px-4 py-2 flex items-center justify-center gap-2"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-purple" />
            </span>
            <span className="text-purple text-xs sm:text-sm font-bold">
              التسجيل مفتوح الآن لعام 2026
            </span>
          </motion.div>
        )}
        {isRegistrationOpen === false && (
          <div className="bg-neutral-100 border-b border-neutral-200 px-4 py-2 flex items-center justify-center gap-2">
            <span className="text-neutral-500 text-xs sm:text-sm font-bold">
              سيتم الإعلان عن فتح التسجيل قريباً
            </span>
          </div>
        )}
      </div>

      {/* ── Hero Section ────────────────────────────────────────────────── */}
      <main className="relative z-10 pt-8 sm:pt-12 pb-16 px-4 sm:px-8 lg:px-20">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">

          {/* ── Right: text + CTA ─────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7 }}
          >
            <div className="mb-5">
              <img
                src={programLogo.src}
                alt="برنامج اليوم الواحد"
                className="w-full max-w-[260px] sm:max-w-sm h-auto object-contain"
              />
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-black text-neutral-900 leading-[1.2] mb-5">
              التسجيل في{" "}
              <span className="text-purple">برنامج اليوم الواحد</span>
            </h1>

            <p className="text-base sm:text-lg text-neutral-600 mb-8 leading-relaxed font-medium max-w-lg">
              برنامجٌ يجمع بين أصالة المنهج واعتدال الطرح، يشرف عليه ثُلّةٌ من الدكاترة والأساتيذ،
              ليُقرّب العلم الشرعي إلى الراغبين فيه، ويمنحهم زادًا علميًّا راسخًا يرافقهم في مسيرتهم.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href="/register/terms"
                className="group bg-purple text-white px-5 py-3 sm:px-8 sm:py-4 rounded-2xl text-base sm:text-lg font-bold hover:bg-purple-dark transition-all shadow-xl shadow-purple/30 flex items-center justify-center gap-3"
              >
                سجل الآن
                <MoveLeft className="group-hover:-translate-x-1.5 transition-transform" size={20} />
              </Link>
              <Link
                href={studentHref}
                className="px-5 py-3 sm:px-8 sm:py-4 rounded-2xl text-base sm:text-lg font-bold text-purple border-2 border-purple hover:bg-purple/5 transition-all flex items-center justify-center gap-2"
              >
                <User size={18} />
                فضاء الطالب
              </Link>
            </div>
          </motion.div>

          {/* ── Left: Image Carousel ──────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="relative"
          >
            <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-purple/15 aspect-[4/3] bg-neutral-900 flex items-center justify-center">
              {/* Blurred background image for seamless fit */}
              <AnimatePresence mode="wait">
                <motion.img
                  key={`bg-${carouselIdx}`}
                  src={carouselImages[carouselIdx % carouselLen]?.src || "/images/carousel/slide1.jpg"}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover blur-lg opacity-40 pointer-events-none scale-105"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.4 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.55 }}
                />
              </AnimatePresence>

              {/* Crisp foreground image */}
              <AnimatePresence mode="wait">
                <motion.img
                  key={carouselIdx}
                  src={carouselImages[carouselIdx % carouselLen]?.src || "/images/carousel/slide1.jpg"}
                  alt={carouselImages[carouselIdx % carouselLen]?.alt || ""}
                  className="relative z-10 max-w-full max-h-full object-contain"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.55 }}
                />
              </AnimatePresence>

              {/* Gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent pointer-events-none" />

              {/* Prev / Next arrows */}
              <button
                onClick={prev}
                aria-label="السابق"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center shadow hover:bg-white transition"
              >
                <ChevronRight size={18} className="text-neutral-700" />
              </button>
              <button
                onClick={next}
                aria-label="التالي"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center shadow hover:bg-white transition"
              >
                <ChevronLeft size={18} className="text-neutral-700" />
              </button>

              {/* Dot navigation */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                {(carouselImages.length > 0 ? carouselImages : [{src:"",alt:""}]).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCarouselIdx(i)}
                    aria-label={`الصورة ${i + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      i === carouselIdx
                        ? "w-6 bg-white"
                        : "w-2 bg-white/50 hover:bg-white/80"
                    }`}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* ── Tutorial Video Section ────────────────────────────────────── */}
      <section className="relative z-10 bg-white border-t border-neutral-100 py-16 sm:py-20 px-4 sm:px-8 lg:px-20">
        <div className="max-w-5xl mx-auto">

          {/* Section header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-10"
          >
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-neutral-900 mb-3">
              {siteSettings.video_title || "كيفية التسجيل في الموقع"}
            </h2>
            <div className="w-12 h-1 bg-purple rounded-full mx-auto mb-4" />
            <p className="text-neutral-500 text-sm sm:text-base font-medium max-w-xl mx-auto leading-relaxed">
              {siteSettings.video_subtitle}
            </p>
          </motion.div>

          <div className="grid lg:grid-cols-5 gap-8 items-start">

            {/* Video placeholder */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="lg:col-span-3"
            >
              <div className="relative rounded-3xl overflow-hidden bg-neutral-900 shadow-2xl shadow-neutral-900/20 aspect-video">
                {/* Placeholder thumbnail */}
                {siteSettings.video_file_url ? (
                  <video src={siteSettings.video_file_url}
                    className="absolute inset-0 w-full h-full object-cover opacity-60" />
                ) : (
                  <img
                    src={(() => { const id = siteSettings.video_url?.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([-\w]{11})/)?.[1]; return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=900&q=80"; })()}
                    alt="فيديو تعليمي"
                    className="absolute inset-0 w-full h-full object-cover opacity-60"
                  />
                )}

                {/* Play button */}
                {!videoPlaying && (
                  <button
                    onClick={() => setVideoPlaying(true)}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-4 group"
                    aria-label="تشغيل الفيديو"
                  >
                    <motion.div
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.95 }}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-purple/90 backdrop-blur-sm flex items-center justify-center shadow-xl shadow-purple/40 group-hover:bg-purple transition"
                    >
                      <Play className="text-white mr-[-3px]" size={28} fill="white" />
                    </motion.div>
                    <span className="text-white font-bold text-sm sm:text-base drop-shadow">
                      شاهد كيف يتم التسجيل
                    </span>
                  </button>
                )}

                {/* Uploaded video file */}
                {videoPlaying && siteSettings.video_file_url && (
                  <video
                    className="absolute inset-0 w-full h-full object-contain bg-black"
                    src={siteSettings.video_file_url}
                    autoPlay controls
                  />
                )}
                {/* YouTube iframe */}
                {videoPlaying && !siteSettings.video_file_url && siteSettings.video_url && (
                  <iframe
                    className="absolute inset-0 w-full h-full"
                    src={`${siteSettings.video_url.includes("youtube") ? siteSettings.video_url.replace("watch?v=", "embed/").replace("youtu.be/", "youtube.com/embed/") : siteSettings.video_url}?autoplay=1`}
                    allow="autoplay; encrypted-media"
                    allowFullScreen
                  />
                )}
                {videoPlaying && !siteSettings.video_file_url && !siteSettings.video_url && (
                  <div className="absolute inset-0 flex items-center justify-center bg-neutral-900">
                    <p className="text-white/60 text-sm font-medium">لم يتم تحديد رابط الفيديو بعد</p>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Steps list */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="lg:col-span-2 space-y-3"
            >
              {STEPS.map((step, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 bg-neutral-50 border border-neutral-100 rounded-2xl px-4 py-3 hover:border-purple/30 hover:bg-purple/5 transition group"
                >
                  <div className="w-9 h-9 rounded-xl bg-purple/10 flex items-center justify-center shrink-0 group-hover:bg-purple group-hover:text-white transition">
                    <step.icon size={17} className="text-purple group-hover:text-white transition" />
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-black text-purple/60 shrink-0">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="text-sm font-bold text-neutral-700 leading-tight">
                      {step.label}
                    </span>
                  </div>
                </div>
              ))}

              <Link
                href="/register/terms"
                className="mt-2 w-full flex items-center justify-center gap-2 bg-purple text-white px-6 py-3 rounded-2xl font-bold text-sm hover:bg-purple-dark transition shadow-lg shadow-purple/20"
              >
                ابدأ التسجيل الآن
                <MoveLeft size={16} />
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Footer strip ─────────────────────────────────────────────── */}
      <footer className="relative z-10 bg-neutral-900 text-neutral-400 py-6 px-4 text-center text-xs font-medium">
        © {new Date().getFullYear()} المركز الثقافي الإسلامي لولاية سطيف — جميع الحقوق محفوظة
      </footer>
    </div>
  );
}
