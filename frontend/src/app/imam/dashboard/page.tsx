"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, UserCheck, Clock, BookOpen, Calendar, ChevronLeft, TrendingUp } from "lucide-react";
import Link from "next/link";
import { ImamSidebar } from "@/components/ImamSidebar";
import { PageShell, StatCard } from "@/components/PageShell";
import { apiClient } from "@/lib/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const STATUS_META: Record<string, { label: string; color: string }> = {
  pending:   { label: 'قيد التحقق', color: '#94a3b8' },
  verified:  { label: 'مفعّل',      color: '#3b82f6' },
  waiting:   { label: 'انتظار',     color: '#f59e0b' },
  review:    { label: 'مراجعة',     color: '#8b5cf6' },
  interview: { label: 'مقابلة',     color: '#6366f1' },
  accepted:  { label: 'مقبول',      color: '#10b981' },
  rejected:  { label: 'مرفوض',      color: '#ef4444' },
};

function StatBadge({ value, label, bg, text }: { value: number; label: string; bg: string; text: string }) {
  return (
    <div className={`${bg} rounded-xl p-2.5 text-center`}>
      <p className={`text-lg font-black ${text}`}>{value}</p>
      <p className="text-[11px] text-neutral-400 font-bold">{label}</p>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-neutral-200 rounded-xl px-3 py-2 shadow-lg text-sm" dir="rtl">
      <p className="font-black text-neutral-700 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.fill || p.color }} className="font-bold">
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
};

export default function ImamDashboard() {
  const router = useRouter();
  const [stats, setStats]       = useState<any>(null);
  const [programs, setPrograms] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [info, setInfo]         = useState<any>({});

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("imam_token")}` } });

  useEffect(() => {
    const token = localStorage.getItem("imam_token");
    if (!token) { router.push("/imam/login"); return; }
    try { setInfo(JSON.parse(localStorage.getItem("imam_info") || '{}')); } catch {}
    Promise.all([
      apiClient.get("/api/students/stats/", auth()),
      apiClient.get("/api/programs/", auth()),
      apiClient.get("/api/students/", auth()),
    ]).then(([s, p, st]) => { setStats(s.data); setPrograms(p.data); setStudents(st.data); })
      .catch(() => router.push("/imam/login"));
  }, []);

  if (!stats) return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-50">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-emerald-700 font-bold text-sm">جارٍ التحميل...</p>
      </div>
    </div>
  );

  // ── Chart data ──
  // Bar chart: students per program
  const barData = programs.map(p => ({
    name: p.name,
    مسجّل:  p.registered_count ?? 0,
    مراجعة: p.review_count ?? 0,
    مقبول:  p.accepted_count ?? 0,
    مرفوض:  p.rejected_count ?? 0,
  }));

  // Pie chart: status distribution across all students
  const statusCounts: Record<string, number> = {};
  students.forEach(s => { statusCounts[s.status] = (statusCounts[s.status] || 0) + 1; });
  const pieData = Object.entries(statusCounts)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ name: STATUS_META[k]?.label || k, value: v, color: STATUS_META[k]?.color || '#94a3b8' }));

  // Line-style: registrations per program capacity %
  const capacityData = programs.map(p => ({
    name: p.name,
    نسبة: p.max_registrations > 0 ? Math.round((p.registered_count / p.max_registrations) * 100) : 0,
  }));

  return (
    <PageShell sidebar={<ImamSidebar />} title="لوحة الإمام">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black text-neutral-900">مرحباً، {info.full_name || 'الإمام'} 👋</h1>
        <p className="text-neutral-500 text-sm mt-1">نظرة عامة على برامجك وطلابك</p>
      </div>

      {/* Global stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={<BookOpen size={22}/>}   value={programs.length}    label="البرامج المسنّدة" color="amber"  />
        <StatCard icon={<Users size={22}/>}      value={stats.total}        label="إجمالي الطلاب"    color="blue"   />
        <StatCard icon={<UserCheck size={22}/>}  value={stats.accepted}     label="مقبولون"           color="green"  />
        <StatCard icon={<Clock size={22}/>}      value={stats.pending}      label="قيد المراجعة"      color="purple" />
      </div>

      {/* ── Charts row ── */}
      <div className="grid lg:grid-cols-2 gap-5 mb-8">

        {/* Bar: students per program */}
        <div className="bg-white rounded-[20px] border border-neutral-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={16} className="text-emerald-600" />
            <h3 className="font-black text-neutral-800 text-sm">الطلاب حسب البرنامج</h3>
          </div>
          {barData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 0, right: 0, left: -20, bottom: 60 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fontFamily: 'inherit' }} angle={-35} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="مسجّل"  fill="#3b82f6" radius={[4,4,0,0]} />
                <Bar dataKey="مراجعة" fill="#8b5cf6" radius={[4,4,0,0]} />
                <Bar dataKey="مقبول"  fill="#10b981" radius={[4,4,0,0]} />
                <Bar dataKey="مرفوض"  fill="#ef4444" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-center text-neutral-400 font-bold text-sm py-12">لا توجد بيانات</p>}
        </div>

        {/* Pie: status distribution */}
        <div className="bg-white rounded-[20px] border border-neutral-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users size={16} className="text-purple" />
            <h3 className="font-black text-neutral-800 text-sm">توزيع الطلاب حسب الحالة</h3>
          </div>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  dataKey="value" nameKey="name" paddingAngle={3}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="text-center text-neutral-400 font-bold text-sm py-12">لا توجد بيانات</p>}
        </div>

        {/* Bar: capacity % per program */}
        {capacityData.length > 0 && (
          <div className="bg-white rounded-[20px] border border-neutral-200 p-5 lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <Calendar size={16} className="text-indigo-600" />
              <h3 className="font-black text-neutral-800 text-sm">نسبة امتلاء البرامج (%)</h3>
            </div>
            <div className="space-y-3">
              {capacityData.map((entry, i) => {
                const pct = entry.نسبة as number;
                const color = pct >= 100 ? '#ef4444' : pct >= 80 ? '#f59e0b' : '#10b981';
                const bgColor = pct >= 100 ? 'bg-red-50' : pct >= 80 ? 'bg-amber-50' : 'bg-emerald-50';
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-neutral-700 leading-snug">{entry.name}</span>
                      <span className="text-xs font-black" style={{ color }}>{pct}%</span>
                    </div>
                    <div className={`w-full h-5 rounded-full ${bgColor} overflow-hidden`}>
                      <div
                        className="h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                        style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: color }}
                      >
                        {pct >= 20 && (
                          <span className="text-[10px] font-black text-white">{pct}%</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-4 mt-4 pt-3 border-t border-neutral-100">
              {[['#10b981','< 80%'],['#f59e0b','80–100%'],['#ef4444','ممتلئ']].map(([c,l]) => (
                <div key={l} className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c }} />
                  <span className="text-[10px] text-neutral-400 font-bold">{l}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Programs list */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-black text-neutral-900">البرامج</h2>
        <Link href="/imam/students" className="text-sm font-bold text-emerald-600 hover:underline flex items-center gap-1">
          كل الطلاب <ChevronLeft size={14} />
        </Link>
      </div>

      {programs.length === 0 ? (
        <div className="bg-white rounded-[20px] border border-neutral-200 p-12 text-center">
          <BookOpen size={40} className="text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-400 font-bold">لم يتم تعيينك لأي برنامج بعد.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {programs.map(p => (
            <div key={p.id} className="bg-white rounded-[20px] border border-neutral-200 p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-black text-neutral-900">{p.name}</h3>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p.is_registration_open ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-500'}`}>
                    {p.is_registration_open ? 'التسجيل مفتوح' : 'التسجيل مغلق'}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
                <StatBadge value={p.registered_count} label="مسجّل"   bg="bg-blue-50"    text="text-blue-600"    />
                <StatBadge value={p.waiting_count}    label="انتظار"  bg="bg-amber-50"   text="text-amber-600"   />
                <StatBadge value={p.review_count}     label="مراجعة"  bg="bg-purple/10"  text="text-purple"      />
                <StatBadge value={p.interview_count}  label="مقابلة"  bg="bg-indigo-50"  text="text-indigo-600"  />
                <StatBadge value={p.accepted_count}   label="مقبول"   bg="bg-emerald-50" text="text-emerald-600" />
                <StatBadge value={p.rejected_count}   label="مرفوض"   bg="bg-red-50"     text="text-red-500"     />
              </div>
              <div className="mb-3">
                <div className="flex items-center justify-between text-xs text-neutral-400 font-bold mb-1">
                  <span>الطاقة</span><span>{p.registered_count} / {p.max_registrations}</span>
                </div>
                <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${p.registered_count >= p.max_registrations ? 'bg-red-400' : p.registered_count >= p.max_registrations * 0.8 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                    style={{ width: `${Math.min(100, (p.registered_count / p.max_registrations) * 100)}%` }} />
                </div>
              </div>
              <Link href={`/imam/students?program=${p.id}`}
                className="flex items-center justify-center gap-2 w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-black text-sm py-2.5 rounded-xl transition">
                <Users size={15} />إدارة الطلاب
              </Link>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}
