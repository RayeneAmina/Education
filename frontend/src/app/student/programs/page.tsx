"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Calendar, CheckCircle2, Clock, XCircle, AlertCircle, Hourglass, Plus, X, Loader2 } from "lucide-react";
import { apiClient } from "@/lib/api";
import { validateInterviewTime, slotLabel, buildInterviewValue, VALID_HOURS } from "@/lib/interviewSlot";
import { PageShell } from "@/components/PageShell";
import { StudentSidebar } from "@/components/StudentSidebar";

const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  pending:   { label: 'قيد التحقق',       color: 'text-neutral-500',  bg: 'bg-neutral-100'   },
  verified:  { label: 'تم التحقق',         color: 'text-blue-700',     bg: 'bg-blue-100'      },
  waiting:   { label: 'قائمة الانتظار',    color: 'text-amber-700',    bg: 'bg-amber-100'     },
  review:    { label: 'قيد المراجعة',      color: 'text-purple-700',   bg: 'bg-purple-100'    },
  interview: { label: 'تم تحديد المقابلة', color: 'text-indigo-700',   bg: 'bg-indigo-100'    },
  accepted:  { label: 'مقبول ✓',          color: 'text-emerald-700',  bg: 'bg-emerald-100'   },
  rejected:  { label: 'مرفوض',            color: 'text-red-600',      bg: 'bg-red-100'       },
};

export default function StudentProgramsPage() {
  const router = useRouter();
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [openPrograms, setOpenPrograms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrollProgram, setEnrollProgram] = useState<any | null>(null);
  const [enrollDatePart, setEnrollDatePart] = useState('');
  const [enrollHour, setEnrollHour] = useState<number | ''>('');
  const enrollDate = enrollDatePart && enrollHour !== '' ? buildInterviewValue(enrollDatePart, enrollHour as number) : '';
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrollError, setEnrollError] = useState('');
  const [toast, setToast] = useState('');

  const authH = () => {
    const t = localStorage.getItem("student_token");
    return { Authorization: `Student ${t}` };
  };

  useEffect(() => {
    const token = localStorage.getItem("student_token");
    if (!token) { router.push("/student/login"); return; }
    load();
  }, []);

  const load = () => {
    setLoading(true);
    Promise.all([
      apiClient.get("/api/student/programs/", { headers: authH() }),
      apiClient.get("/api/programs/open/"),
    ]).then(([e, p]) => {
      setEnrollments(e.data);
      // Filter out already enrolled programs
      const enrolledIds = new Set(e.data.map((en: any) => String(en.program)));
      setOpenPrograms(p.data.filter((pr: any) => !enrolledIds.has(String(pr.id))));
    }).catch(() => {
      localStorage.removeItem("student_token");
      router.push("/student/login");
    }).finally(() => setLoading(false));
  };

  const openEnrollModal = (program: any) => {
    setEnrollProgram(program);
    setEnrollDatePart('');
    setEnrollHour('');
    setEnrollError('');
  };

  const handleEnroll = async () => {
    if (!enrollProgram) return;
    setEnrollLoading(true);
    setEnrollError('');
    try {
      await apiClient.put("/api/student/me/", {
        program_id: enrollProgram.id,
        interview_date: enrollDate || undefined,
      }, { headers: authH() });
      setToast(`تم التسجيل في "${enrollProgram.name}" بنجاح.`);
      setTimeout(() => setToast(''), 4000);
      setEnrollProgram(null);
      load();
    } catch (err: any) {
      setEnrollError(err?.response?.data?.error || 'حدث خطأ، يرجى المحاولة لاحقاً.');
    } finally {
      setEnrollLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <PageShell sidebar={<StudentSidebar />} title="برامجي">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-emerald-500 text-white px-6 py-3 rounded-2xl font-bold text-sm shadow-lg">
          {toast}
        </div>
      )}

      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-black text-neutral-900">برامجي</h1>
          <p className="text-neutral-500 text-sm mt-1">جميع تسجيلاتك في البرامج</p>
        </div>

        {/* Current + past enrollments */}
        {enrollments.length === 0 ? (
          <div className="text-center py-10 text-neutral-400">
            <BookOpen size={32} className="mx-auto mb-3 opacity-40" />
            <p className="font-bold">لا توجد تسجيلات حتى الآن</p>
          </div>
        ) : (
          <div className="space-y-3">
            <h2 className="text-sm font-black text-neutral-500 uppercase tracking-wider">تسجيلاتي</h2>
            {enrollments.map(en => {
              const st = STATUS[en.status] || STATUS.pending;
              return (
                <div key={en.id} className="bg-white rounded-[20px] border border-neutral-200 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
                        <BookOpen size={18} className="text-indigo-600" />
                      </div>
                      <div>
                        <p className="font-black text-neutral-900">{en.program_name}</p>
                        <p className="text-xs text-neutral-400 mt-0.5">
                          {new Date(en.created_at).toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' })}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${st.bg} ${st.color} flex-shrink-0`}>
                      {st.label}
                    </span>
                  </div>

                  {en.candidate_code && (
                    <div className="mt-3 pt-3 border-t border-neutral-100 flex items-center justify-between">
                      <p className="text-xs text-neutral-400 font-bold">رمز المترشح</p>
                      <p className="font-black font-mono text-sm text-neutral-900">{en.candidate_code}</p>
                    </div>
                  )}
                  {en.status === 'rejected' && en.rejection_reason && (
                    <div className="mt-3 pt-3 border-t border-neutral-100">
                      <p className="text-xs text-red-500 font-black mb-1">سبب عدم القبول</p>
                      <p className="text-sm text-red-700 font-medium">{en.rejection_reason}</p>
                    </div>
                  )}
                  {en.interview_date && (
                    <div className="mt-2 flex items-center gap-2 text-indigo-700">
                      <Calendar size={13} />
                      <p className="text-xs font-bold">
                        {new Date(en.interview_date).toLocaleString('ar', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Available open programs */}
        {openPrograms.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-black text-neutral-500 uppercase tracking-wider">برامج متاحة للتسجيل</h2>
            {openPrograms.map(prog => (
              <div key={prog.id} className="bg-white rounded-[20px] border-2 border-dashed border-neutral-200 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-black text-neutral-900">{prog.name}</p>
                    {prog.description && <p className="text-xs text-neutral-500 mt-0.5">{prog.description}</p>}
                    <p className="text-xs text-neutral-400 mt-1">
                      التسجيل: {new Date(prog.registration_start).toLocaleDateString('ar')} ← {new Date(prog.registration_end).toLocaleDateString('ar')}
                    </p>
                  </div>
                  <button onClick={() => openEnrollModal(prog)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 transition flex-shrink-0">
                    <Plus size={14} />
                    انضمام
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Enroll modal */}
      {enrollProgram && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-neutral-900">التسجيل في برنامج</h2>
              <button onClick={() => setEnrollProgram(null)}><X size={20} className="text-neutral-400" /></button>
            </div>

            <div className="bg-indigo-50 rounded-2xl p-4">
              <p className="font-black text-indigo-800">{enrollProgram.name}</p>
              {enrollProgram.description && <p className="text-xs text-indigo-600 mt-1">{enrollProgram.description}</p>}
            </div>

            <div>
              <label className="block text-xs font-black text-neutral-500 mb-1">
                موعد المقابلة المفضّل (اختياري)
              </label>
              <div className="flex gap-2">
                <input type="date" value={enrollDatePart} onChange={e => setEnrollDatePart(e.target.value)}
                  min={(enrollProgram.interview_start || enrollProgram.registration_start).slice(0, 10)}
                  max={(enrollProgram.interview_end || enrollProgram.registration_end).slice(0, 10)}
                  className="flex-1 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
                <select value={enrollHour} onChange={e => setEnrollHour(Number(e.target.value))}
                  className="border border-neutral-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white">
                  <option value="">-- الساعة --</option>
                  {VALID_HOURS.map(h => (
                    <option key={h} value={h}>{slotLabel(h)}</option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-neutral-400 mt-1">
                فترة المقابلات: {(enrollProgram.interview_start || enrollProgram.registration_start).slice(0,10)} ← {(enrollProgram.interview_end || enrollProgram.registration_end).slice(0,10)}
              </p>
              {enrollDate && !validateInterviewTime(enrollDate) && enrollHour !== '' && (
                <p className="text-xs text-indigo-600 font-bold mt-1">الفترة المختارة: {slotLabel(enrollHour as number)}</p>
              )}
            </div>

            {enrollError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700 font-bold">
                {enrollError}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button onClick={handleEnroll}
                className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-xl font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 transition"
                disabled={enrollLoading || (!!enrollDate && !!validateInterviewTime(enrollDate))}>
                {enrollLoading ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                تأكيد التسجيل
              </button>
              <button onClick={() => setEnrollProgram(null)}
                className="px-5 py-3 rounded-xl font-bold text-sm text-neutral-500 hover:bg-neutral-100 transition">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
