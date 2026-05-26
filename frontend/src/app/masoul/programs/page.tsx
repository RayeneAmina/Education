"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users, BookOpen, X, Search, CheckCircle, Clock, Calendar,
  UserPlus, Hourglass, Loader2, CheckSquare, Square, Bell,
  XCircle,
} from "lucide-react";
import { MasoulSidebar } from "@/components/MasoulSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

function toInputDT(iso: string) { return iso ? iso.slice(0, 16) : ""; }
function toLocalDate(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar", { year: "numeric", month: "long", day: "numeric" });
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:   { label: "قيد التحقق", color: "bg-neutral-100 text-neutral-500" },
  verified:  { label: "مفعّل",      color: "bg-blue-100 text-blue-700"       },
  waiting:   { label: "انتظار",     color: "bg-amber-100 text-amber-700"     },
  interview: { label: "مقابلة",     color: "bg-indigo-100 text-indigo-700"   },
  absent:    { label: "غائب",       color: "bg-orange-100 text-orange-700"   },
  review:    { label: "قيد المراجعة", color: "bg-purple/10 text-purple"      },
  accepted:  { label: "مقبول",      color: "bg-emerald-100 text-emerald-700" },
  rejected:  { label: "مرفوض",      color: "bg-red-100 text-red-700"        },
};

export default function MasoulProgramsPage() {
  const router = useRouter();

  const [programs, setPrograms]       = useState<any[]>([]);
  const [students, setStudents]       = useState<any[]>([]);
  const [detailProgram, setDetailProgram] = useState<any>(null);
  const [detailTab, setDetailTab]     = useState<"students" | "waiting" | "imams">("students");
  const [search, setSearch]           = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [checkedIds, setCheckedIds]   = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus]   = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [loading, setLoading]         = useState(true);
  const [toast, setToast]             = useState<any>(null);

  // Manage modal state
  const [selected, setSelected]           = useState<any>(null);
  const [interviewDate, setInterviewDate] = useState("");
  const [saving, setSaving]               = useState(false);
  const [newPwd, setNewPwd]               = useState("");
  const [pwdSaving, setPwdSaving]         = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [pendingStatus, setPendingStatus] = useState("");

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("masoul_token")}` } });
  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, message: msg }); setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!localStorage.getItem("masoul_token")) { router.push("/masoul/login"); return; }
    Promise.all([
      apiClient.get("/api/programs/", auth()),
      apiClient.get("/api/students/", auth()),
    ]).then(([p, s]) => { setPrograms(p.data); setStudents(s.data); })
      .catch(() => router.push("/masoul/login"))
      .finally(() => setLoading(false));
  }, []);

  const load = () =>
    apiClient.get("/api/students/", auth()).then(r => setStudents(r.data)).catch(() => {});

  // Students for the open program
  const programStudents = detailProgram
    ? students.filter(s => s.enrollments?.some((e: any) => e.program === detailProgram.id) || String(s.program) === String(detailProgram.id))
    : [];

  const activeStudents  = programStudents.filter(s => s.status !== "waiting");
  const waitingStudents = programStudents.filter(s => s.status === "waiting");

  const applySearch = (list: any[]) => {
    let r = list;
    if (statusFilter) r = r.filter(s => s.status === statusFilter);
    if (search) r = r.filter(s =>
      s.full_name?.includes(search) || s.email?.includes(search) || (s.enrollment_code || s.candidate_code || "").includes(search)
    );
    return r;
  };
  const filteredActive  = applySearch(activeStudents);
  const filteredWaiting = waitingStudents.filter(s =>
    !search || s.full_name?.includes(search) || s.email?.includes(search)
  );

  const allChecked    = filteredActive.length > 0 && filteredActive.every(s => checkedIds.has(s.id));
  const acceptedChk   = filteredActive.filter(s => checkedIds.has(s.id) && s.status === "accepted").length;
  const toggleCheck   = (id: number) => setCheckedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll     = () => setCheckedIds(allChecked ? new Set() : new Set(filteredActive.map(s => s.id)));

  const openDetail = (p: any) => {
    setDetailProgram(p); setDetailTab("students"); setSearch(""); setStatusFilter(""); setCheckedIds(new Set());
  };
  const closeDetail = () => { setDetailProgram(null); setSelected(null); };

  const openManage = (s: any) => {
    setSelected(s);
    setInterviewDate(s.interview_date ? s.interview_date.slice(0, 16) : "");
    setNewPwd(""); setRejectionReason(""); setPendingStatus("");
  };

  // ── API actions ──
  const handleBulkStatus = async () => {
    if (!bulkStatus || checkedIds.size === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiClient.post("/api/students/bulk-status/", { ids: [...checkedIds], status: bulkStatus }, auth());
      showToast("success", `تم تحديث ${res.data.updated} طالب.`);
      load(); setBulkStatus(""); setCheckedIds(new Set());
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت."); }
    finally { setBulkLoading(false); }
  };

  const handleBulkNotify = async () => {
    setBulkLoading(true);
    try {
      const res = await apiClient.post("/api/students/bulk-notify/", { ids: [...checkedIds] }, auth());
      showToast("success", `تم إشعار ${res.data.notified} طالب.`);
      load();
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل."); }
    finally { setBulkLoading(false); }
  };

  const handleNotifyOne = async (id: string) => {
    setSaving(true);
    try {
      await apiClient.post("/api/students/bulk-notify/", { ids: [id] }, auth());
      showToast("success", "تم إشعار الطالب بالنتيجة.");
      load();
      setSelected((prev: any) => prev ? { ...prev, result_notified: true } : prev);
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل."); }
    finally { setSaving(false); }
  };

  const handleApprove = async (id: string, status: string, reason = "") => {
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${id}/approve/`, { status, rejection_reason: reason }, auth());
      showToast("success", "تم تحديث الحالة.");
      load(); setSelected(null); setRejectionReason(""); setPendingStatus("");
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت."); }
    finally { setSaving(false); }
  };

  const handleSetInterview = async () => {
    if (!selected || !interviewDate) return;
    setSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/set-interview/`, { interview_date: interviewDate }, auth());
      showToast("success", "تم تحديد الموعد وإرسال الإشعار."); load(); setSelected(null);
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت."); }
    finally { setSaving(false); }
  };

  const handlePromote = async (id: number) => {
    try {
      await apiClient.patch(`/api/students/${id}/approve/`, { status: "verified" }, auth());
      showToast("success", "تمت الترقية."); load();
    } catch (e: any) { showToast("error", "فشلت الترقية."); }
  };

  const handleResetPassword = async () => {
    if (!selected || newPwd.length < 6) return;
    setPwdSaving(true);
    try {
      await apiClient.patch(`/api/students/${selected.id}/reset-password/`, { password: newPwd }, auth());
      showToast("success", "تم تغيير كلمة المرور."); setNewPwd("");
    } catch (e: any) { showToast("error", "فشل."); }
    finally { setPwdSaving(false); }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-50">
      <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <PageShell sidebar={<MasoulSidebar />}>
      <Toast toast={toast} />
      <div className="max-w-5xl mx-auto px-4 py-6" dir="rtl">
        <h1 className="text-2xl font-black text-neutral-900 mb-6">البرامج</h1>

        {programs.length === 0 ? (
          <div className="bg-white rounded-[20px] border border-neutral-200 p-12 text-center">
            <BookOpen size={40} className="text-neutral-300 mx-auto mb-3" />
            <p className="text-neutral-400 font-bold">لا توجد برامج</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {programs.map(p => (
              <button key={p.id} onClick={() => openDetail(p)}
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

      {/* ══ PROGRAM DETAIL MODAL ══ */}
      {detailProgram && !selected && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-6" dir="rtl">
          <div className="bg-white w-full h-full rounded-[20px] flex flex-col overflow-hidden shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 flex-shrink-0">
              <div>
                <h2 className="text-lg font-black text-neutral-900">{detailProgram.name}</h2>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  {[
                    { v: detailProgram.registered_count, l: "مسجّل",     c: "text-blue-600"    },
                    { v: detailProgram.waiting_count,    l: "انتظار",    c: "text-amber-600"   },
                    { v: detailProgram.interview_count,  l: "مقابلة",    c: "text-indigo-600"  },
                    { v: detailProgram.accepted_count,   l: "مقبول",     c: "text-emerald-600" },
                    { v: detailProgram.rejected_count,   l: "غير مقبول", c: "text-red-500"     },
                  ].map(({ v, l, c }) => (
                    <span key={l} className="text-xs font-bold">
                      <span className={c}>{v ?? 0}</span> <span className="text-neutral-400">{l}</span>
                    </span>
                  ))}
                </div>
              </div>
              <button onClick={closeDetail} className="p-2 text-neutral-400 hover:text-red-500 rounded-xl transition flex-shrink-0">
                <X size={20} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-neutral-100 px-5 flex-shrink-0">
              {[
                { key: "students", label: "الطلاب",      icon: Users,    count: activeStudents.length   },
                { key: "waiting",  label: "الانتظار",    icon: Hourglass, count: waitingStudents.length  },
                { key: "imams",    label: "المسؤولون",   icon: BookOpen,  count: detailProgram.imams_info?.length ?? 0 },
              ].map(({ key, label, icon: Icon, count }) => (
                <button key={key}
                  onClick={() => { setDetailTab(key as any); setSearch(""); setStatusFilter(""); setCheckedIds(new Set()); }}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-black border-b-2 transition ${detailTab === key ? "border-emerald-600 text-emerald-700" : "border-transparent text-neutral-400 hover:text-neutral-600"}`}>
                  <Icon size={14} />{label}
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${detailTab === key ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>{count}</span>
                </button>
              ))}
            </div>

            {/* Tab body */}
            <div className="flex-1 overflow-y-auto p-5">

              {/* ── Students / Waiting ── */}
              {(detailTab === "students" || detailTab === "waiting") && (() => {
                const list      = detailTab === "students" ? filteredActive : filteredWaiting;
                const isWaiting = detailTab === "waiting";
                return (
                  <div>
                    {/* Search + filter */}
                    <div className="flex gap-3 mb-3">
                      <div className="relative flex-1">
                        <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input value={search} onChange={e => setSearch(e.target.value)}
                          placeholder="بحث بالاسم أو البريد أو الرمز..."
                          className="w-full pr-8 pl-3 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200" />
                      </div>
                      {!isWaiting && (
                        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                          className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none">
                          <option value="">كل الحالات</option>
                          {Object.entries(STATUS_LABELS).filter(([k]) => k !== "waiting").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      )}
                    </div>

                    {/* Bulk bar */}
                    {!isWaiting && checkedIds.size > 0 && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-[14px] p-3 mb-3 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-emerald-700">{checkedIds.size} محدد</span>
                        <select value={bulkStatus} onChange={e => setBulkStatus(e.target.value)}
                          className="border border-neutral-200 rounded-xl px-3 py-1.5 text-sm focus:outline-none flex-1 min-w-[130px]">
                          <option value="">تغيير الحالة...</option>
                          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                        <button onClick={handleBulkStatus} disabled={!bulkStatus || bulkLoading}
                          className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-xl font-bold text-xs disabled:opacity-60 hover:bg-emerald-700 transition">
                          {bulkLoading ? <Loader2 size={13} className="animate-spin" /> : <CheckSquare size={13} />}تطبيق
                        </button>
                        {acceptedChk > 0 && (
                          <button onClick={handleBulkNotify} disabled={bulkLoading}
                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-700 text-white rounded-xl font-bold text-xs disabled:opacity-60 hover:bg-emerald-800 transition">
                            {bulkLoading ? <Loader2 size={13} className="animate-spin" /> : <Bell size={13} />}
                            إشعار المقبولين ({acceptedChk})
                          </button>
                        )}
                      </div>
                    )}

                    {isWaiting && waitingStudents.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 text-sm text-amber-700 font-bold">
                        {waitingStudents.length} طالب في قائمة الانتظار
                      </div>
                    )}

                    {/* Table */}
                    <div className="bg-white rounded-[16px] border border-neutral-200 overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm" dir="rtl">
                          <thead className="bg-neutral-50 border-b border-neutral-200">
                            <tr>
                              {!isWaiting && (
                                <th className="px-3 py-2.5 w-8">
                                  <button onClick={toggleAll} className="text-neutral-400 hover:text-emerald-600">
                                    {allChecked ? <CheckSquare size={15} className="text-emerald-600" /> : <Square size={15} />}
                                  </button>
                                </th>
                              )}
                              {["الاسم", "البريد", "الرمز", "الحالة", "موعد المقابلة", "إجراءات"].map(h => (
                                <th key={h} className="px-3 py-2.5 text-right text-xs font-black text-neutral-500">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100">
                            {list.length === 0 && (
                              <tr><td colSpan={isWaiting ? 6 : 7} className="text-center py-10 text-neutral-400 font-bold text-sm">لا يوجد طلاب</td></tr>
                            )}
                            {list.map(s => {
                              const sl = STATUS_LABELS[s.status];
                              return (
                                <tr key={s.id} className="hover:bg-neutral-50 transition">
                                  {!isWaiting && (
                                    <td className="px-3 py-3">
                                      <button onClick={() => toggleCheck(s.id)} className="text-neutral-300 hover:text-emerald-600">
                                        {checkedIds.has(s.id) ? <CheckSquare size={15} className="text-emerald-600" /> : <Square size={15} />}
                                      </button>
                                    </td>
                                  )}
                                  <td className="px-3 py-3 font-bold text-neutral-900 text-sm">{s.full_name}</td>
                                  <td className="px-3 py-3 text-xs text-neutral-500">{s.email}</td>
                                  <td className="px-3 py-3 font-mono text-xs text-neutral-400">{s.enrollment_code || s.candidate_code || "—"}</td>
                                  <td className="px-3 py-3">
                                    {sl ? <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${sl.color}`}>{sl.label}</span> : s.status}
                                  </td>
                                  <td className="px-3 py-3 text-xs text-neutral-400">
                                    {s.interview_date ? new Date(s.interview_date).toLocaleString("ar", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
                                  </td>
                                  <td className="px-3 py-3">
                                    {isWaiting ? (
                                      <button onClick={() => handlePromote(s.id)}
                                        className="text-xs font-bold px-2 py-1 bg-emerald-100 text-emerald-700 hover:bg-emerald-200 rounded-lg transition">
                                        ترقية
                                      </button>
                                    ) : (
                                      <button onClick={() => openManage(s)}
                                        className="text-xs font-bold px-2 py-1 bg-neutral-100 text-neutral-700 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg transition">
                                        إدارة
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── Imams tab ── */}
              {detailTab === "imams" && (
                <div className="space-y-2">
                  {(detailProgram.imams_info || []).length === 0 && (
                    <p className="text-neutral-400 font-bold text-sm text-center py-10">لا يوجد مسؤولون معيّنون لهذا البرنامج</p>
                  )}
                  {(detailProgram.imams_info || []).map((i: any) => (
                    <div key={i.id} className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                      <div className="w-9 h-9 bg-emerald-600 rounded-xl flex items-center justify-center text-white font-black text-sm flex-shrink-0">
                        {i.name[0]}
                      </div>
                      <div>
                        <p className="font-bold text-neutral-900 text-sm">{i.name}</p>
                        <p className="text-xs text-neutral-400">{i.email}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══ MANAGE STUDENT MODAL ══ */}
      {selected && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-3 sm:p-6" dir="rtl">
          <div className="bg-white w-full h-full rounded-[20px] flex flex-col overflow-hidden shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 flex-shrink-0">
              <div>
                <h2 className="text-base font-black text-neutral-900">{selected.full_name}</h2>
                <p className="text-xs text-neutral-400">{selected.email}</p>
              </div>
              <button onClick={() => setSelected(null)} className="p-2 text-neutral-400 hover:text-red-500 rounded-xl transition">
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                {/* Status */}
                <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
                  <p className="text-sm font-black text-neutral-700">تغيير الحالة</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      ["verified",   "مفعّل",      "bg-blue-100 text-blue-700 hover:bg-blue-200"],
                      ["interview",  "مقابلة",     "bg-indigo-100 text-indigo-700 hover:bg-indigo-200"],
                      ["review",     "مراجعة",     "bg-purple/10 text-purple hover:bg-purple/20"],
                      ["waiting",    "انتظار",     "bg-amber-100 text-amber-700 hover:bg-amber-200"],
                    ].map(([s, l, cls]) => (
                      <button key={s} onClick={() => handleApprove(selected.id, s)} disabled={saving}
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs transition disabled:opacity-60 ${cls}`}>{l}</button>
                    ))}
                  </div>

                  {/* Commission decision */}
                  <div className="border-t border-neutral-100 pt-3 space-y-2">
                    <p className="text-xs font-black text-neutral-500">قرار اللجنة</p>
                    <div className="flex gap-2">
                      <button onClick={() => setPendingStatus(pendingStatus === "accepted" ? "" : "accepted")}
                        className={`flex-1 py-2 rounded-xl font-bold text-sm transition ${pendingStatus === "accepted" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"}`}>
                        قبول
                      </button>
                      <button onClick={() => setPendingStatus(pendingStatus === "rejected" ? "" : "rejected")}
                        className={`flex-1 py-2 rounded-xl font-bold text-sm transition ${pendingStatus === "rejected" ? "bg-red-500 text-white" : "bg-red-50 text-red-600 hover:bg-red-100"}`}>
                        رفض
                      </button>
                    </div>
                    {pendingStatus === "rejected" && (
                      <textarea value={rejectionReason} onChange={e => setRejectionReason(e.target.value)}
                        placeholder="سبب الرفض (اختياري)..." rows={2}
                        className="w-full border border-red-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-200 resize-none" />
                    )}
                    {pendingStatus && (
                      <button onClick={() => handleApprove(selected.id, pendingStatus, rejectionReason)} disabled={saving}
                        className="w-full flex items-center justify-center gap-2 bg-neutral-800 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-neutral-900 disabled:opacity-60 transition">
                        {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                        تأكيد القرار ({pendingStatus === "accepted" ? "مقبول" : "مرفوض"})
                      </button>
                    )}
                    {(selected.status === "accepted" || selected.status === "rejected") && !selected.result_notified && (
                      <button onClick={() => handleNotifyOne(selected.id)} disabled={saving}
                        className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 transition">
                        {saving ? null : <Bell size={14} />}
                        إشعار الطالب بالنتيجة
                      </button>
                    )}
                    {selected.result_notified && (
                      <p className="text-[10px] text-emerald-600 font-bold">✓ تم إشعار الطالب بالنتيجة</p>
                    )}
                    {!selected.result_notified && selected.status !== "accepted" && selected.status !== "rejected" && (
                      <p className="text-[10px] text-neutral-400">النتيجة مخفية عن الطالب حتى الإشعار</p>
                    )}
                  </div>
                </div>

                {/* Interview + password */}
                <div className="border border-neutral-200 rounded-2xl p-4 space-y-3">
                  <p className="text-sm font-black text-neutral-700">موعد المقابلة</p>
                  <input type="datetime-local" value={interviewDate} onChange={e => setInterviewDate(e.target.value)}
                    min={toInputDT(selected.program_interview_start || selected.program_registration_start || "")}
                    max={toInputDT(selected.program_interview_end   || selected.program_registration_end   || "")}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200" />
                  {selected.status === "interview" && (
                    <button onClick={() => handleApprove(selected.id, "absent")} disabled={saving}
                      className="w-full text-xs font-bold px-3 py-2 bg-orange-50 text-orange-600 hover:bg-orange-100 rounded-xl transition">
                      تغيب عن المقابلة
                    </button>
                  )}
                  <button onClick={handleSetInterview} disabled={saving || !interviewDate}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Calendar size={14} />}
                    تأكيد الموعد وإرسال الإشعار
                  </button>
                  <div className="border-t border-neutral-100 pt-3">
                    <p className="text-xs font-black text-neutral-500 mb-2">إعادة تعيين كلمة المرور</p>
                    <div className="flex gap-2">
                      <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)}
                        placeholder="كلمة مرور جديدة (6+)"
                        className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200" />
                      <button onClick={handleResetPassword} disabled={pwdSaving || newPwd.length < 6}
                        className="px-3 py-2 bg-neutral-800 text-white rounded-xl font-bold text-sm disabled:opacity-50 hover:bg-neutral-900 transition">
                        {pwdSaving ? <Loader2 size={13} className="animate-spin" /> : "تعيين"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
