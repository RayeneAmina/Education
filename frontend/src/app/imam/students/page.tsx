"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Calendar, XCircle, Loader2, BookOpen } from "lucide-react";
import { ImamSidebar } from "@/components/ImamSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

function toInputDT(iso: string) { return iso ? iso.slice(0, 16) : ''; }

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: 'قيد التحقق', color: 'bg-neutral-100 text-neutral-500' },
  verified:  { label: 'مفعّل',      color: 'bg-blue-100 text-blue-700'       },
  waiting:   { label: 'انتظار',     color: 'bg-amber-100 text-amber-700'     },
  review:    { label: 'مراجعة',     color: 'bg-purple/10 text-purple'        },
  interview: { label: 'مقابلة',     color: 'bg-indigo-100 text-indigo-700'   },
  accepted:  { label: 'مقبول',      color: 'bg-emerald-100 text-emerald-700' },
  rejected:  { label: 'مرفوض',      color: 'bg-red-100 text-red-700'        },
};

function ImamStudentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [allStudents, setAllStudents]   = useState<any[]>([]);
  const [programs, setPrograms]         = useState<any[]>([]);
  const [programFilter, setProgramFilter] = useState<string>(searchParams.get('program') || '');
  const [search, setSearch]             = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected]         = useState<any>(null);
  const [interviewDate, setInterviewDate] = useState('');
  const [saving, setSaving]             = useState(false);
  const [toast, setToast]               = useState<any>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("imam_token")}` } });
  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, message: msg });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!localStorage.getItem("imam_token")) { router.push("/imam/login"); return; }
    Promise.all([
      apiClient.get("/api/students/", auth()),
      apiClient.get("/api/programs/", auth()),
    ]).then(([s, p]) => {
      setAllStudents(s.data);
      setPrograms(p.data);
    }).catch(() => router.push("/imam/login"));
  }, []);

  // Derive filtered list
  const filtered = allStudents.filter(s => {
    if (programFilter && String(s.program) !== String(programFilter)) return false;
    if (statusFilter && s.status !== statusFilter) return false;
    if (search && !s.full_name.includes(search) && !s.email.includes(search) && !(s.candidate_code||'').includes(search)) return false;
    return true;
  });

  const selectedProgram = programs.find(p => String(p.id) === String(programFilter));

  const load = () =>
    apiClient.get("/api/students/", auth())
      .then(r => setAllStudents(r.data))
      .catch(() => router.push("/imam/login"));

  const handleApprove = async (id: string, status: string) => {
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${id}/approve/`, { status }, auth());
      showToast("success", "تم تحديث الحالة.");
      load(); setSelected(null);
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت العملية."); }
    finally { setSaving(false); }
  };

  const handleSetInterview = async () => {
    if (!selected || !interviewDate) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/set-interview/`, { interview_date: interviewDate }, auth());
      showToast("success", "تم تحديد الموعد وإرسال الإشعار.");
      load(); setSelected(null);
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت العملية."); }
    finally { setSaving(false); }
  };

  return (
    <PageShell sidebar={<ImamSidebar />} title="الطلاب">
      <Toast toast={toast} />

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black text-neutral-900">الطلاب</h1>
        <p className="text-neutral-500 text-sm">
          {programFilter && selectedProgram ? `برنامج: ${selectedProgram.name}` : 'جميع البرامج'} — {filtered.length} طالب
        </p>
      </div>

      {/* Program tabs */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
        <button
          onClick={() => setProgramFilter('')}
          className={`flex-shrink-0 px-4 py-2 rounded-xl font-bold text-sm transition ${
            !programFilter ? 'bg-emerald-600 text-white' : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'
          }`}>
          الكل ({allStudents.length})
        </button>
        {programs.map(p => {
          const count = allStudents.filter(s => String(s.program) === String(p.id)).length;
          return (
            <button key={p.id}
              onClick={() => setProgramFilter(String(p.id))}
              className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-sm transition ${
                String(programFilter) === String(p.id)
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50'
              }`}>
              <BookOpen size={13} />{p.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Program stats banner (when program selected) */}
      {selectedProgram && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
          {[
            { v: selectedProgram.registered_count, l: 'مسجّل',  c: 'text-blue-600',    b: 'bg-blue-50'    },
            { v: selectedProgram.waiting_count,    l: 'انتظار', c: 'text-amber-600',   b: 'bg-amber-50'   },
            { v: selectedProgram.review_count,     l: 'مراجعة', c: 'text-purple',      b: 'bg-purple/10'  },
            { v: selectedProgram.interview_count,  l: 'مقابلة', c: 'text-indigo-600',  b: 'bg-indigo-50'  },
            { v: selectedProgram.accepted_count,   l: 'مقبول',  c: 'text-emerald-600', b: 'bg-emerald-50' },
            { v: selectedProgram.rejected_count,   l: 'مرفوض',  c: 'text-red-500',     b: 'bg-red-50'     },
          ].map(({ v, l, c, b }) => (
            <div key={l} className={`${b} rounded-xl p-2.5 text-center`}>
              <p className={`text-xl font-black ${c}`}>{v}</p>
              <p className="text-xs text-neutral-400 font-bold">{l}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search + status filter */}
      <div className="bg-white rounded-[20px] border border-neutral-200 mb-4 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو البريد أو الرمز..."
            className="w-full pr-9 pl-4 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none">
          <option value="">كل الحالات</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* Students table */}
      <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm" dir="rtl">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr>
                {['الاسم', 'البريد', 'البرنامج', 'الحالة', 'موعد المقابلة', 'إجراء'].map(h =>
                  <th key={h} className="px-4 py-3 text-right text-xs font-black text-neutral-500">{h}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.map(s => (
                <tr key={s.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-4 py-3 font-bold text-neutral-900">{s.full_name}</td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">{s.email}</td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">{s.program_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-bold ${STATUS_LABELS[s.status]?.color || ''}`}>
                      {STATUS_LABELS[s.status]?.label || s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-500 text-xs">
                    {s.interview_date
                      ? new Date(s.interview_date).toLocaleString('ar', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => { setSelected(s); setInterviewDate(s.interview_date ? s.interview_date.slice(0, 16) : ''); }}
                      className="text-emerald-600 font-bold text-xs hover:underline">إدارة</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="text-center py-12 text-neutral-400 font-bold">لا توجد نتائج</div>
          )}
        </div>
      </div>

      {/* Manage modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-black text-neutral-900">{selected.full_name}</h2>
                <p className="text-sm text-neutral-500">{selected.program_name}</p>
                {selected.interview_date && (
                  <p className="text-xs text-indigo-600 font-bold mt-1">
                    📅 موعد مقترح: {new Date(selected.interview_date).toLocaleString('ar')}
                  </p>
                )}
              </div>
              <button onClick={() => setSelected(null)}><XCircle size={20} className="text-neutral-400" /></button>
            </div>

            <div className="flex flex-wrap gap-2">
              {[['review', 'قيد المراجعة', 'bg-purple text-white'], ['accepted', 'قبول', 'bg-emerald-500 text-white'], ['rejected', 'رفض', 'bg-red-500 text-white']].map(([s, l, cls]) => (
                <button key={s} onClick={() => handleApprove(selected.id, s)} disabled={saving}
                  className={`px-4 py-2 rounded-xl font-bold text-sm transition disabled:opacity-60 ${cls}`}>{l}</button>
              ))}
            </div>

            <div className="border-t border-neutral-100 pt-4">
              <p className="text-sm font-bold text-neutral-600 mb-2">تأكيد موعد المقابلة</p>
              <input type="datetime-local" value={interviewDate} onChange={e => setInterviewDate(e.target.value)}
                min={selected.program_registration_start ? toInputDT(selected.program_registration_start) : undefined}
                max={selected.program_registration_end ? toInputDT(selected.program_registration_end) : undefined}
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/30 mb-1" />
              {selected.program_registration_start && (
                <p className="text-xs text-neutral-400 mb-3">
                  ضمن فترة البرنامج: {toInputDT(selected.program_registration_start)} ← {toInputDT(selected.program_registration_end)}
                </p>
              )}
              <button onClick={handleSetInterview} disabled={saving || !interviewDate}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 transition">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Calendar size={15} />}
                تأكيد الموعد وإرسال الإشعار
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

export default function ImamStudentsPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" /></div>}>
      <ImamStudentsPage />
    </Suspense>
  );
}
