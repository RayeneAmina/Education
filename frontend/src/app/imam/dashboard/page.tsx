"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, UserCheck, Clock, BookOpen, Calendar, XCircle, Hourglass, ChevronLeft } from "lucide-react";
import Link from "next/link";
import { ImamSidebar } from "@/components/ImamSidebar";
import { PageShell, StatCard } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

const STATUS_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  registered: { bg: 'bg-blue-50',    text: 'text-blue-600',    label: 'مسجّل'    },
  waiting:     { bg: 'bg-amber-50',   text: 'text-amber-600',   label: 'انتظار'   },
  review:      { bg: 'bg-purple/10',  text: 'text-purple',      label: 'مراجعة'   },
  interview:   { bg: 'bg-indigo-50',  text: 'text-indigo-600',  label: 'مقابلة'   },
  accepted:    { bg: 'bg-emerald-50', text: 'text-emerald-600', label: 'مقبول'    },
  rejected:    { bg: 'bg-red-50',     text: 'text-red-500',     label: 'مرفوض'    },
};

function StatBadge({ value, label, bg, text }: { value: number; label: string; bg: string; text: string }) {
  return (
    <div className={`${bg} rounded-xl p-2.5 text-center`}>
      <p className={`text-lg font-black ${text}`}>{value}</p>
      <p className="text-[11px] text-neutral-400 font-bold">{label}</p>
    </div>
  );
}

export default function ImamDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [programs, setPrograms] = useState<any[]>([]);
  const [info, setInfo] = useState<any>({});

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("imam_token")}` } });

  useEffect(() => {
    const token = localStorage.getItem("imam_token");
    if (!token) { router.push("/imam/login"); return; }
    try { setInfo(JSON.parse(localStorage.getItem("imam_info") || '{}')); } catch {}
    Promise.all([
      apiClient.get("/api/students/stats/", auth()),
      apiClient.get("/api/programs/", auth()),
    ]).then(([s, p]) => { setStats(s.data); setPrograms(p.data); })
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

  const totalStudents = programs.reduce((s, p) => s + (p.registered_count || 0) + (p.waiting_count || 0), 0);

  return (
    <PageShell sidebar={<ImamSidebar />} title="لوحة الإمام">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-black text-neutral-900">مرحباً، {info.full_name || 'الإمام'} 👋</h1>
        <p className="text-neutral-500 text-sm mt-1">نظرة عامة على برامجك وطلابك</p>
      </div>

      {/* Global stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={<BookOpen size={22}/>}   value={programs.length}    label="البرامج المسنّدة" color="amber" />
        <StatCard icon={<Users size={22}/>}      value={stats.total}        label="إجمالي الطلاب"    color="blue"  />
        <StatCard icon={<UserCheck size={22}/>}  value={stats.accepted}     label="مقبولون"           color="green" />
        <StatCard icon={<Clock size={22}/>}      value={stats.pending}      label="قيد المراجعة"      color="purple"/>
      </div>

      {/* Programs section */}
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
        <div className="space-y-4">
          {programs.map(p => (
            <div key={p.id} className="bg-white rounded-[20px] border border-neutral-200 p-5">
              {/* Program header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="font-black text-neutral-900">{p.name}</h3>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      p.is_registration_open ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-500'
                    }`}>
                      {p.is_registration_open ? 'التسجيل مفتوح' : 'التسجيل مغلق'}
                    </span>
                  </div>
                  {p.description && <p className="text-xs text-neutral-400">{p.description}</p>}
                  <p className="text-xs text-neutral-400 mt-1">
                    📅 {new Date(p.registration_start).toLocaleDateString('ar')} ← {new Date(p.registration_end).toLocaleDateString('ar')}
                  </p>
                </div>
              </div>

              {/* Stats grid */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
                <StatBadge value={p.registered_count} label="مسجّل"   bg="bg-blue-50"    text="text-blue-600"    />
                <StatBadge value={p.waiting_count}    label="انتظار"  bg="bg-amber-50"   text="text-amber-600"   />
                <StatBadge value={p.review_count}     label="مراجعة"  bg="bg-purple/10"  text="text-purple"      />
                <StatBadge value={p.interview_count}  label="مقابلة"  bg="bg-indigo-50"  text="text-indigo-600"  />
                <StatBadge value={p.accepted_count}   label="مقبول"   bg="bg-emerald-50" text="text-emerald-600" />
                <StatBadge value={p.rejected_count}   label="مرفوض"   bg="bg-red-50"     text="text-red-500"     />
              </div>

              {/* Capacity bar */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-xs text-neutral-400 font-bold mb-1">
                  <span>الطاقة الاستيعابية</span>
                  <span>{p.registered_count} / {p.max_registrations}</span>
                </div>
                <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      p.registered_count >= p.max_registrations ? 'bg-red-400' :
                      p.registered_count >= p.max_registrations * 0.8 ? 'bg-amber-400' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.min(100, (p.registered_count / p.max_registrations) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Action */}
              <Link href={`/imam/students?program=${p.id}`}
                className="flex items-center justify-center gap-2 w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-black text-sm py-2.5 rounded-xl transition">
                <Users size={15} />
                إدارة طلاب هذا البرنامج
              </Link>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}
