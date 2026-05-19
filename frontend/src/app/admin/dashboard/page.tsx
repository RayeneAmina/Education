"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { Users, UserCheck, UserPlus, AlertTriangle, LogOut, LayoutDashboard, Database } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      router.push("/admin/login");
      return;
    }

    const fetchStats = async () => {
      try {
        const response = await axios.get("http://localhost:8000/api/students/stats/", {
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
    <div className="min-h-screen bg-neutral-100 flex">
      {/* Sidebar */}
      <aside className="w-80 bg-white border-left border-neutral-200 hidden lg:flex flex-col p-8">
        <div className="flex items-center gap-2 mb-12">
          <div className="w-10 h-10 bg-purple rounded-lg flex items-center justify-center text-white font-bold text-xl">
            إ
          </div>
          <span className="font-bold text-xl text-purple">لوحة التحكم</span>
        </div>

        <nav className="space-y-4 flex-1">
          <Link href="/admin/dashboard" className="flex items-center gap-3 p-4 bg-purple/10 text-purple rounded-2xl font-bold">
            <LayoutDashboard size={20} />
            نظرة عامة
          </Link>
          <Link href="/admin/students" className="flex items-center gap-3 p-4 text-neutral-500 hover:bg-neutral-50 rounded-2xl font-bold transition-all">
            <Users size={20} />
            قائمة الطلاب
          </Link>
          <Link href="#" className="flex items-center gap-3 p-4 text-neutral-500 hover:bg-neutral-50 rounded-2xl font-bold transition-all">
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
      <main className="flex-1 p-8 lg:p-12 overflow-y-auto">
        <header className="flex items-center justify-between mb-12">
            <div>
                <h1 className="text-3xl font-black text-neutral-900 mb-2">مرحباً بكل الإدارة</h1>
                <p className="text-neutral-500 font-medium">إليك آخر إحصائيات تسجيلات برنامج اليوم الواحد</p>
            </div>
            
            {(stats.accepted >= stats.limit) && (
                <div className="bg-amber-100 text-amber-700 px-6 py-3 rounded-2xl border border-amber-200 flex items-center gap-3 font-bold">
                    <AlertTriangle size={20} />
                    تم الوصول للحد الأقصى للمقبولين (100)
                </div>
            )}
        </header>

        {/* Stats Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
            <div className="bg-white p-8 rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-xl flex items-center justify-center mb-6">
                    <Users size={24} />
                </div>
                <div className="text-4xl font-black text-neutral-900 mb-1">{stats.total}</div>
                <div className="text-neutral-400 font-bold">إجمالي المسجلين</div>
            </div>

            <div className="bg-white p-8 rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center mb-6">
                    <UserCheck size={24} />
                </div>
                <div className="text-4xl font-black text-neutral-900 mb-1">{stats.accepted}</div>
                <div className="text-neutral-400 font-bold">المقبولون</div>
            </div>

            <div className="bg-white p-8 rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-purple/10 text-purple rounded-xl flex items-center justify-center mb-6">
                    <UserPlus size={24} />
                </div>
                <div className="text-4xl font-black text-neutral-900 mb-1">{stats.pending}</div>
                <div className="text-neutral-400 font-bold">قيد المراجعة</div>
            </div>

            <div className="bg-white p-8 rounded-[32px] shadow-sm border border-neutral-200">
                <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-6">
                    <LayoutDashboard size={24} />
                </div>
                <div className="text-4xl font-black text-neutral-900 mb-1">{stats.limit - stats.accepted}</div>
                <div className="text-neutral-400 font-bold">المقاعد المتبقية</div>
            </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
            <div className="bg-white p-10 rounded-[40px] shadow-sm border border-neutral-200">
                <h3 className="text-xl font-black text-neutral-900 mb-8">نشاط التسجيل الأخير</h3>
                <div className="space-y-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="flex items-center justify-between py-4 border-b border-neutral-50 last:border-0">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-neutral-100 rounded-full" />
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

            <div className="bg-purple p-10 rounded-[40px] shadow-2xl text-white relative overflow-hidden">
                <LayoutDashboard className="absolute -bottom-12 -right-12 text-white/10" size={240} />
                <h3 className="text-2xl font-black mb-6">إحصائيات سريعة</h3>
                <p className="text-purple-light font-medium mb-8">يمكنك البدء في مراجعة الملفات وتحديد مواعيد المقابلات من خلال قائمة الطلاب.</p>
                <Link 
                    href="/admin/students"
                    className="inline-flex items-center gap-2 bg-white text-purple px-8 py-4 rounded-2xl font-black hover:bg-neutral-50 transition-all"
                >
                    عرض جميع الطلاب
                </Link>
            </div>
        </div>
      </main>
    </div>
  );
}
