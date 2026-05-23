"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { MoveLeft, GraduationCap, Users, Calendar, Trophy, ShieldCheck, BookOpenCheck, User } from "lucide-react";
import institutionLogo from "@/images/institution_logo.png";
import programLogo from "@/images/program_logo.png";


export default function Home() {
  return (
    <div className="min-h-screen bg-neutral-50 relative overflow-hidden">
      {/* Animated Background */}
      <div className="absolute inset-0 z-0 islamic-pattern" />
      
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-nav h-20 px-4 sm:px-6 lg:px-20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img 
            src={institutionLogo.src} 
            alt="المركز الثقافي الإسلامي" 
            className="h-10 sm:h-14 w-auto object-contain"
          />

          <span className="font-bold text-lg sm:text-xl text-purple hidden lg:block border-r-2 border-neutral-200 pr-4">
            المركز الثقافي الإسلامي لولاية سطيف
          </span>
        </div>
        
        <div className="hidden md:flex items-center gap-8 text-neutral-600 font-medium">
          <Link href="#" className="hover:text-purple transition-colors">الرئيسية</Link>
          <Link href="#" className="hover:text-purple transition-colors">عن البرنامج</Link>
          <Link href="/status" className="hover:text-purple transition-colors font-bold text-purple-dark">متابعة حالة الطلب</Link>
          <Link href="#" className="hover:text-purple transition-colors">اتصل بنا</Link>
        </div>

        <Link 
          href="/register/terms"
          className="bg-purple text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-full text-sm sm:text-base font-semibold hover:bg-purple-dark transition-all shadow-lg hover:shadow-purple/20"
        >
          ابدأ التسجيل
        </Link>
      </nav>

      {/* Hero Section */}
      <main className="relative z-10 pt-32 sm:pt-40 pb-20 px-4 sm:px-6 lg:px-20">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple/10 text-purple text-xs sm:text-sm font-bold mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-purple"></span>
              </span>
              التسجيل مفتوح الآن لعام 2026
            </div>
            
            <div className="mb-6">
              <img 
                src={programLogo.src} 
                alt="برنامج اليوم الواحد" 
                className="w-full max-w-xs sm:max-w-md h-auto object-contain"
              />
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-6xl font-black text-neutral-900 leading-[1.2] mb-6">
              التسجيل في <span className="text-purple">برنامج اليوم الواحد</span>
            </h1>
            
            <p className="text-lg sm:text-2xl text-neutral-600 mb-8 sm:mb-10 leading-relaxed font-medium">
              فرصة واحدة .. تصنع الفرق. انضم إلينا في تجربة تعليمية مكثفة مصممة لتغيير مسارك الأكاديمي والمهني.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Link 
                href="/register/terms"
                className="group bg-purple text-white px-8 sm:px-10 py-4 sm:py-5 rounded-2xl text-lg sm:text-xl font-bold hover:bg-purple-dark transition-all shadow-xl hover:shadow-purple/40 flex items-center justify-center gap-3"
              >
                سجل الآن
                <MoveLeft className="group-hover:-translate-x-2 transition-transform" />
              </Link>
              <Link 
                href="/status"
                className="px-8 sm:px-10 py-4 sm:py-5 rounded-2xl text-lg sm:text-xl font-bold text-purple border-2 border-purple hover:bg-purple/5 transition-all flex items-center justify-center gap-2"
              >
                متابعة حالة الطلب
              </Link>
            </div>

            {/* Countdown placeholder */}
            <div className="mt-10 p-4 sm:p-6 bg-white rounded-3xl shadow-sm border border-neutral-100 flex gap-4 sm:gap-8 items-center justify-between sm:justify-start">
                <div className="text-center min-w-[50px]">
                    <div className="text-2xl sm:text-3xl font-black text-purple">12</div>
                    <div className="text-[10px] sm:text-xs text-neutral-400 font-bold uppercase">يوم</div>
                </div>
                <div className="w-px h-10 bg-neutral-100" />
                <div className="text-center min-w-[50px]">
                    <div className="text-2xl sm:text-3xl font-black text-purple">08</div>
                    <div className="text-[10px] sm:text-xs text-neutral-400 font-bold uppercase">ساعة</div>
                </div>
                <div className="w-px h-10 bg-neutral-100" />
                <div className="text-center min-w-[50px]">
                    <div className="text-2xl sm:text-3xl font-black text-purple">45</div>
                    <div className="text-[10px] sm:text-xs text-neutral-400 font-bold uppercase">دقيقة</div>
                </div>
                <div className="mr-auto hidden md:block">
                    <span className="text-neutral-400 font-medium">المتبقي على انتهاء التسجيل</span>
                </div>
            </div>
          </motion.div>

          {/* Elegant Illustration / Stats Cards */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1 }}
            className="grid grid-cols-2 gap-4 sm:gap-6 relative"
          >
            {/* Background blur blobs */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-purple/20 blur-[100px] rounded-full" />
            
            <div className="space-y-4 sm:space-y-6 pt-6 sm:pt-12">
              <div className="bg-white p-4 sm:p-8 rounded-[24px] sm:rounded-[40px] shadow-2xl shadow-purple/5 border border-white relative mt-6 sm:mt-12">
                <div className="w-10 h-10 sm:w-14 sm:h-14 bg-purple/10 rounded-xl sm:rounded-2xl flex items-center justify-center text-purple mb-4 sm:mb-6">
                    <Users className="h-5 w-5 sm:h-8 sm:w-8" />
                </div>
                <div className="text-2xl sm:text-4xl font-black text-neutral-900 mb-1 sm:mb-2">500+</div>
                <div className="text-xs sm:text-base text-neutral-500 font-bold">خريج متفوق</div>
              </div>

              <div className="bg-purple p-4 sm:p-8 rounded-[24px] sm:rounded-[40px] shadow-2xl shadow-purple/20 border border-purple/50 text-white">
                <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white/10 rounded-xl sm:rounded-2xl flex items-center justify-center text-white mb-4 sm:mb-6">
                    <Trophy className="h-5 w-5 sm:h-8 sm:w-8" />
                </div>
                <div className="text-2xl sm:text-4xl font-black mb-1 sm:mb-2">98%</div>
                <div className="text-xs sm:text-base text-purple-light font-bold">نسبة النجاح</div>
              </div>
            </div>

            <div className="space-y-4 sm:space-y-6">
              <div className="bg-gold p-4 sm:p-8 rounded-[24px] sm:rounded-[40px] shadow-2xl shadow-gold/20 border border-gold/50 text-white">
                <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white/10 rounded-xl sm:rounded-2xl flex items-center justify-center text-white mb-4 sm:mb-6">
                    <Calendar className="h-5 w-5 sm:h-8 sm:w-8" />
                </div>
                <div className="text-2xl sm:text-4xl font-black mb-1 sm:mb-2">2026</div>
                <div className="text-xs sm:text-base text-gold-soft font-bold">دفعـــة الطمـوح</div>
              </div>

              <div className="bg-white p-4 sm:p-8 rounded-[24px] sm:rounded-[40px] shadow-2xl shadow-purple/5 border border-white">
                <div className="w-10 h-10 sm:w-14 sm:h-14 bg-purple-light/20 rounded-xl sm:rounded-2xl flex items-center justify-center text-purple mb-4 sm:mb-6">
                    <GraduationCap className="h-5 w-5 sm:h-8 sm:w-8" />
                </div>
                <div className="text-2xl sm:text-4xl font-black text-neutral-900 mb-1 sm:mb-2">24h</div>
                <div className="text-xs sm:text-base text-neutral-500 font-bold">تحدي المعرفة</div>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Quick Access Section */}
      <section className="relative z-10 pb-16 px-4 sm:px-6 lg:px-20">
        <div className="max-w-2xl mx-auto">
          <p className="text-center text-xs font-black text-neutral-400 uppercase tracking-widest mb-4">الدخول المباشر</p>
          <div className="grid grid-cols-3 gap-3">
            <Link href="/admin/login"
              className="group flex flex-col items-center gap-2 bg-white border border-neutral-200 hover:border-purple/40 hover:shadow-lg hover:shadow-purple/10 rounded-[20px] p-4 transition-all">
              <div className="w-10 h-10 bg-purple/10 rounded-xl flex items-center justify-center group-hover:bg-purple/20 transition">
                <ShieldCheck size={20} className="text-purple" />
              </div>
              <span className="text-xs font-black text-neutral-700">لوحة الإدارة</span>
            </Link>
            <Link href="/imam/login"
              className="group flex flex-col items-center gap-2 bg-white border border-neutral-200 hover:border-emerald-400/40 hover:shadow-lg hover:shadow-emerald-400/10 rounded-[20px] p-4 transition-all">
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center group-hover:bg-emerald-100 transition">
                <BookOpenCheck size={20} className="text-emerald-600" />
              </div>
              <span className="text-xs font-black text-neutral-700">لوحة الإمام</span>
            </Link>
            <Link href="/student/login"
              className="group flex flex-col items-center gap-2 bg-white border border-neutral-200 hover:border-indigo-400/40 hover:shadow-lg hover:shadow-indigo-400/10 rounded-[20px] p-4 transition-all">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center group-hover:bg-indigo-100 transition">
                <User size={20} className="text-indigo-600" />
              </div>
              <span className="text-xs font-black text-neutral-700">فضاء الطالب</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
