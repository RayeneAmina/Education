"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, UserCheck, UserPlus, AlertTriangle, LogOut, LayoutDashboard, Database, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api";

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      router.push("/admin/login");
      return;
    }

    const fetchStats = async () => {
      try {
        const response = await apiClient.get("/api/students/stats/", {
          headers: { Authorization: `Bearer ${token}` }
        });
        setStats(response.data);
      } catch (err) {
        localStorage.removeItem("admin_token");
        router.push("/admin/login");
      }
    };

    fetchStats();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("admin_token");
    router.push("/admin/login");
  };

  if (!stats) return <div className="min-h-screen flex items-center justify-center font-bold text-purple">تحميل...</div>;

  return (
    <div className="min-h-screen bg-neutral-100 flex flex-col lg:flex-row">
      {/* Mobile Top Navigation Header */}
      <header className="lg:hidden bg-white border-b border-neutral-200 px-6 py-4 flex items-center justify-between sticky top-0 z-30 shadow-sm" dir="rtl">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-purple rounded-lg flex items-center justify-center text-white font-bold text-lg">
            إ
          </div>
          <span className="font-bold text-lg text-purple">لوحة التحكم</span>
        </div>
        <button 
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 text-neutral-500 hover:text-purple bg-neutral-50 rounded-xl border border-neutral-200/80 transition-all active:scale-95 focus:outline-none"
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* Sidebar Overlay for Mobile */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)} 
          className="fixed inset-0 bg-black/40 z-40 lg:hidden animate-fade-in"
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`fixed inset-y-0 right-0 z-50 w-80 bg-white border-l border-neutral-200 p-8 flex flex-col transition-transform duration-300 transform lg:translate-x-0 lg:static ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        } lg:flex`}
        dir="rtl"
      >
        <div className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-purple rounded-lg flex items-center justify-center text-white font-bold text-xl">
              إ
            </div>
            <span className="font-bold text-xl text-purple">لوحة التحكم</span>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 text-neutral-400 hover:text-red-500 hover:bg-neutral-50 rounded-xl transition-all"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="space-y-4 flex-1">
          <Link 
            href="/admin/dashboard" 
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 p-4 bg-purple/10 text-purple rounded-2xl font-bold"
          >
            <LayoutDashboard size={20} />
            نظرة عامة
          </Link>
          <Link 
            href="/admin/students" 
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 p-4 text-neutral-500 hover:bg-neutral-50 rounded-2xl font-bold transition-all"
          >
            <Users size={20} />
            قائمة الطلاب
          </Link>
          <Link 
            href="#" 
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 p-4 text-neutral-500 hover:bg-neutral-50 rounded-2xl font-bold transition-all"
          >
            <Database size={20} />
            تصدير البيانات
          </Link>
        </nav>

        <button 
          onClick={handleLogout}
          className="flex items-center gap-3 p-4 text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all mt-auto"
        >
          <LogOut size={20} />
          تسجيل الخروج
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-12 overflow-y-auto" dir="rtl">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10 sm:mb-12">
            <div>
                <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 mb-2">مرحباً بكل الإدارة</h1>
                <p className="text-neutral-500 font-medium text-sm sm:text-base">إليك آخر إحصائيات تسجيلات برنامج اليوم الواحد</p>
            </div>
            
            {(stats.accepted >= stats.limit) && (
                <div className="bg-amber-100 text-amber-700 px-6 py-3 rounded-2xl border border-amber-200 flex items-center gap-3 font-bold text-sm">
                    <AlertTriangle size={18} />
                    تم الوصول للحد الأقصى للمقبولين (100)
                </div>
            )}
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 mb-10 sm:mb-12">
            <div className="bg-white p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                    <Users size={24} />
                </div>
                <div className="text-3xl sm:text-4xl font-black text-neutral-900 mb-1">{stats.total}</div>
                <div className="text-neutral-400 font-bold text-sm sm:text-base">إجمالي المسجلين</div>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                    <UserCheck size={24} />
                </div>
                <div className="text-3xl sm:text-4xl font-black text-neutral-900 mb-1">{stats.accepted}</div>
                <div className="text-neutral-400 font-bold text-sm sm:text-base">المقبولون</div>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-purple/10 text-purple rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                    <UserPlus size={24} />
                </div>
                <div className="text-3xl sm:text-4xl font-black text-neutral-900 mb-1">{stats.pending}</div>
                <div className="text-neutral-400 font-bold text-sm sm:text-base">قيد المراجعة</div>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                    <LayoutDashboard size={24} />
                </div>
                <div className="text-3xl sm:text-4xl font-black text-neutral-900 mb-1">{stats.limit - stats.accepted}</div>
                <div className="text-neutral-400 font-bold text-sm sm:text-base">المقاعد المتبقية</div>
            </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 sm:gap-8">
            <div className="bg-white p-6 sm:p-10 rounded-[28px] sm:rounded-[40px] shadow-sm border border-neutral-200">
                <h3 className="text-lg sm:text-xl font-black text-neutral-900 mb-6 sm:mb-8">نشاط التسجيل الأخير</h3>
                <div className="space-y-4 sm:space-y-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="flex items-center justify-between py-4 border-b border-neutral-50 last:border-0 text-sm sm:text-base">
                            <div className="flex items-center gap-3 sm:gap-4">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-neutral-100 rounded-full" />
                                <div>
                                    <div className="font-bold text-neutral-800">طالب جديد #{i}</div>
                                    <div className="text-xs text-neutral-400">منذ 5 دقائق</div>
                                </div>
                            </div>
                            <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-full text-xs font-bold">جديد</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-purple p-6 sm:p-10 rounded-[28px] sm:rounded-[40px] shadow-2xl text-white relative overflow-hidden flex flex-col justify-between min-h-[250px]">
                <LayoutDashboard className="absolute -bottom-12 -right-12 text-white/10 select-none pointer-events-none" size={240} />
                <div>
                    <h3 className="text-xl sm:text-2xl font-black mb-4 sm:mb-6">إحصائيات سريعة</h3>
                    <p className="text-purple-light font-medium text-sm sm:text-base mb-6 sm:mb-8">يمكنك البدء في مراجعة الملفات وتحديد مواعيد المقابلات من خلال قائمة الطلاب.</p>
                </div>
                <Link 
                    href="/admin/students"
                    className="inline-flex items-center justify-center gap-2 bg-white text-purple px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl font-black text-sm sm:text-base hover:bg-neutral-50 transition-all self-start"
                >
                    عرض جميع الطلاب
                </Link>
            </div>
        </div>
      </main>
    </div>
  );
}
