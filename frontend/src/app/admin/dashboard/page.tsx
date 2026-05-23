"use client";
import { useEffect, useState } from "react";
import { Users, UserCheck, UserPlus, AlertTriangle, LayoutDashboard, Hourglass } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, StatCard } from "@/components/PageShell";

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) { router.push("/admin/login"); return; }
    apiClient.get("/api/students/stats/", { headers: { Authorization: `Bearer ${token}` } })
      .then(r => setStats(r.data))
      .catch(() => { localStorage.removeItem("admin_token"); router.push("/admin/login"); });
  }, [router]);

  if (!stats) return <div className="min-h-screen flex items-center justify-center font-bold text-purple">تحميل...</div>;

  return (
    <PageShell sidebar={<AdminSidebar />} title="لوحة الإدارة">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-neutral-900">مرحباً بالإدارة</h1>
          <p className="text-neutral-500 font-medium text-sm mt-1">إحصائيات التسجيلات الحالية</p>
        </div>
        {stats.accepted >= stats.limit && (
          <div className="bg-amber-100 text-amber-700 px-5 py-3 rounded-2xl border border-amber-200 flex items-center gap-2 font-bold text-sm">
            <AlertTriangle size={16} />تم الوصول للحد الأقصى للمقبولين
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <StatCard icon={<Users size={22}/>}      value={stats.total}              label="إجمالي المسجلين"  color="blue"   />
        <StatCard icon={<UserCheck size={22}/>}  value={stats.accepted}           label="المقبولون"        color="green"  />
        <StatCard icon={<UserPlus size={22}/>}   value={stats.pending}            label="قيد المراجعة"     color="purple" />
        <StatCard icon={<Hourglass size={22}/>}  value={stats.waiting ?? 0}       label="قائمة الانتظار"   color="amber"  />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 sm:p-8 rounded-[28px] shadow-sm border border-neutral-200">
          <h3 className="text-lg font-black text-neutral-900 mb-6">إحصائيات سريعة</h3>
          <div className="space-y-3">
            {[
              { label: 'المقاعد المتبقية',  value: Math.max(0, stats.limit - stats.accepted), color: 'text-emerald-600' },
              { label: 'نسبة الامتلاء',     value: `${Math.round((stats.accepted / stats.limit) * 100)}%`, color: 'text-blue-600' },
              { label: 'البريد غير مفعّل', value: stats.total - stats.verified, color: 'text-neutral-500' },
            ].map(({ label, value, color }) => (
              <div key={label} className="flex items-center justify-between py-3 border-b border-neutral-50 last:border-0">
                <span className="text-sm font-bold text-neutral-600">{label}</span>
                <span className={`text-lg font-black ${color}`}>{value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-purple p-6 sm:p-8 rounded-[28px] shadow-2xl text-white relative overflow-hidden flex flex-col justify-between min-h-[220px]">
          <LayoutDashboard className="absolute -bottom-10 -right-10 text-white/10 select-none pointer-events-none" size={200} />
          <div>
            <h3 className="text-xl font-black mb-3">إدارة الطلاب</h3>
            <p className="text-white/70 font-medium text-sm mb-6">راجع الملفات، حدد مواعيد المقابلات، وقبل أو ارفض الطلبات.</p>
          </div>
          <Link href="/admin/students" className="inline-flex items-center justify-center gap-2 bg-white text-purple px-6 py-3 rounded-xl font-black text-sm hover:bg-neutral-50 transition-all self-start">
            عرض جميع الطلاب
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
