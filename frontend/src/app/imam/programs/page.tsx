"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, BookOpen, X, Search, CheckCircle, Clock, Calendar, UserPlus } from "lucide-react";
import { MasoulSidebar } from "@/components/MasoulSidebar";
import { PageShell } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: "قيد التحقق", color: "bg-neutral-100 text-neutral-500" },
  verified:  { label: "مفعّل",      color: "bg-blue-100 text-blue-700"      },
  waiting:   { label: "انتظار",     color: "bg-amber-100 text-amber-700"    },
  review:    { label: "معالجة",     color: "bg-purple/10 text-purple"       },
  interview: { label: "مقابلة",     color: "bg-indigo-100 text-indigo-700"  },
  absent:    { label: "غائب",       color: "bg-orange-100 text-orange-700"  },
  accepted:  { label: "مقبول",      color: "bg-emerald-100 text-emerald-700"},
  rejected:  { label: "غير مقبول", color: "bg-red-100 text-red-700"        },
};

function toLocalDate(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar", { year: "numeric", month: "long", day: "numeric" });
}

export default function ImamProgramsPage() {
  const router = useRouter();
  const [programs, setPrograms] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [detailProgram, setDetailProgram] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("imam_token")}` } });

  useEffect(() => {
    const token = localStorage.getItem("imam_token");
    if (!token) { router.push("/imam/login"); return; }
    Promise.all([
      apiClient.get("/api/programs/", auth()),
      apiClient.get("/api/students/", auth()),
    ]).then(([p, s]) => { setPrograms(p.data); setStudents(s.data); })
      .catch(() => router.push("/imam/login"))
      .finally(() => setLoading(false));
  }, []);

  const programStudents = detailProgram
    ? students.filter(s => s.enrollments?.some((e: any) => e.program === detailProgram.id))
    : [];

  const filtered = search
    ? programStudents.filter(s =>
        s.full_name?.includes(search) || s.email?.includes(search) || s.enrollment_code?.includes(search)
      )
    : programStudents;

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-50">
      <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <PageShell sidebar={<MasoulSidebar />}>
      <div className="max-w-5xl mx-auto px-4 py-6" dir="rtl">
        <h1 className="text-2xl font-black text-neutral-900 mb-6">البرامج</h1>

        {programs.length === 0 ? (
          <div className="bg-white rounded-[20px] border border-neutral-200 p-12 text-center">
            <BookOpen size={40} className="text-neutral-300 mx-auto mb-3" />
            <p className="text-neutral-400 font-bold">لا توجد برامج مسندة إليك</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {programs.map(p => (
              <button key={p.id} onClick={() => { setDetailProgram(p); setSearch(""); }}
                className="bg-white rounded-[20px] border-2 border-neutral-200 p-5 text-right flex flex-col gap-3 hover:border-emerald-400 hover:shadow-md transition cursor-pointer">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-black text-neutral-900 text-sm leading-snug">{p.name}</h2>
                  <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${p.is_registration_open ? "bg-emerald-100 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>
                    {p.is_registration_open ? <><CheckCircle size={10} />مفتوح</> : <><Clock size={10} />مغلق</>}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { v: p.registered_count, l: "مسجّل",   c: "text-blue-600"    },
                    { v: p.interview_count,  l: "مقابلة",  c: "text-indigo-600"  },
                    { v: p.accepted_count,   l: "مقبول",   c: "text-emerald-600" },
                  ].map(({ v, l, c }) => (
                    <div key={l} className="bg-neutral-50 rounded-xl p-2 text-center">
                      <p className={`text-lg font-black ${c}`}>{v ?? 0}</p>
                      <p className="text-[10px] text-neutral-400 font-bold">{l}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-neutral-400 font-bold">
                  <Calendar size={12} />
                  {toLocalDate(p.registration_start)} — {toLocalDate(p.registration_end)}
                </div>
                {p.imams_info?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {p.imams_info.map((i: any) => (
                      <span key={i.id} className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full">
                        <UserPlus size={9} />{i.name}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Program detail modal ── */}
      {detailProgram && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-6" dir="rtl">
          <div className="bg-white w-full h-full rounded-[20px] flex flex-col overflow-hidden shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 flex-shrink-0">
              <div>
                <h2 className="text-lg font-black text-neutral-900">{detailProgram.name}</h2>
                <div className="flex flex-wrap items-center gap-3 mt-1">
                  {[
                    { v: detailProgram.registered_count, l: "مسجّل",     c: "text-blue-600"    },
                    { v: detailProgram.interview_count,  l: "مقابلة",    c: "text-indigo-600"  },
                    { v: detailProgram.accepted_count,   l: "مقبول",     c: "text-emerald-600" },
                    { v: detailProgram.rejected_count,   l: "غير مقبول", c: "text-red-500"     },
                  ].map(({ v, l, c }) => (
                    <span key={l} className="text-xs font-bold">
                      <span className={c}>{v ?? 0}</span> <span className="text-neutral-400">{l}</span>
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 mt-2 text-xs text-neutral-400 font-bold">
                  <span>📅 التسجيل: {toLocalDate(detailProgram.registration_start)} — {toLocalDate(detailProgram.registration_end)}</span>
                  <span>🎙 المقابلة: {toLocalDate(detailProgram.interview_start)} — {toLocalDate(detailProgram.interview_end)}</span>
                </div>
              </div>
              <button onClick={() => { setDetailProgram(null); setSearch(""); }}
                className="p-2 text-neutral-400 hover:text-red-500 rounded-xl transition flex-shrink-0">
                <X size={20} />
              </button>
            </div>

            {/* Search */}
            <div className="px-5 py-3 border-b border-neutral-100 flex-shrink-0">
              <div className="relative">
                <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="بحث بالاسم أو البريد أو الرمز..."
                  className="w-full pr-8 pl-3 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200" />
              </div>
            </div>

            {/* Student list */}
            <div className="flex-1 overflow-y-auto p-5">
              {filtered.length === 0 ? (
                <div className="text-center py-12">
                  <Users size={32} className="text-neutral-300 mx-auto mb-2" />
                  <p className="text-neutral-400 font-bold text-sm">لا يوجد طلاب</p>
                </div>
              ) : (
                <div className="bg-white rounded-[16px] border border-neutral-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm" dir="rtl">
                      <thead>
                        <tr className="bg-neutral-50 text-right">
                          <th className="px-4 py-3 font-black text-neutral-500 text-xs">الاسم</th>
                          <th className="px-4 py-3 font-black text-neutral-500 text-xs">البريد الإلكتروني</th>
                          <th className="px-4 py-3 font-black text-neutral-500 text-xs">الرمز</th>
                          <th className="px-4 py-3 font-black text-neutral-500 text-xs">الحالة</th>
                          <th className="px-4 py-3 font-black text-neutral-500 text-xs">موعد المقابلة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filtered.map(s => {
                          const enr = s.enrollments?.find((e: any) => e.program === detailProgram.id);
                          const st = enr?.status || s.status;
                          const sl = STATUS_LABELS[st];
                          return (
                            <tr key={s.id} className="hover:bg-neutral-50 transition">
                              <td className="px-4 py-3 font-bold text-neutral-900">{s.full_name}</td>
                              <td className="px-4 py-3 text-neutral-500 text-xs">{s.email}</td>
                              <td className="px-4 py-3 font-mono text-xs text-neutral-400">{s.enrollment_code}</td>
                              <td className="px-4 py-3">
                                {sl ? (
                                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${sl.color}`}>{sl.label}</span>
                                ) : st}
                              </td>
                              <td className="px-4 py-3 text-xs text-neutral-400">
                                {enr?.interview_date ? new Date(enr.interview_date).toLocaleString("ar", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
