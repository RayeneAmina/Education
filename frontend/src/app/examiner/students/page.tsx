"use client";
import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api";
import {
  BookOpen, CheckCircle2, XCircle, Clock, LogOut,
  Search, Calendar, User, Award, FileText, Save, X
} from "lucide-react";

interface ExamStudent {
  id: number;
  full_name: string;
  candidate_code: string | null;
  program_name: string;
  interview_date: string | null;
  quran_hizbs: number;
  exam_score: number | null;
  exam_passed: boolean | null;
  exam_notes: string;
  exam_date: string | null;
  exam_examiner_name: string | null;
}

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('ar-DZ', { weekday: 'short', month: 'short', day: 'numeric' }) : '—';
const fmtTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) : '';

export default function ExaminerStudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<ExamStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'done'>('all');
  const [selected, setSelected] = useState<ExamStudent | null>(null);
  const [form, setForm] = useState({ score: '', passed: true, notes: '' });
  const [saving, setSaving] = useState(false);
  const [examinerName, setExaminerName] = useState('');

  const token = () => localStorage.getItem("examiner_token") || '';
  const auth = () => ({ headers: { Authorization: `Bearer ${token()}` } });

  useEffect(() => {
    if (!token()) { router.push("/examiner/login"); return; }
    const info = JSON.parse(localStorage.getItem("examiner_info") || '{}');
    setExaminerName(info.full_name || 'الفاحص');
    apiClient.get("/api/examiner/students/", auth())
      .then(r => setStudents(r.data))
      .catch(() => { localStorage.removeItem("examiner_token"); router.push("/examiner/login"); })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => students.filter(s => {
    if (filterStatus === 'pending' && s.exam_score !== null) return false;
    if (filterStatus === 'done' && s.exam_score === null) return false;
    if (search && !s.full_name.includes(search) && !(s.candidate_code || '').includes(search)) return false;
    return true;
  }), [students, search, filterStatus]);

  const examined = students.filter(s => s.exam_score !== null).length;
  const pending = students.length - examined;
  const pct = students.length ? Math.round((examined / students.length) * 100) : 0;

  const openStudent = (s: ExamStudent) => {
    setSelected(s);
    setForm({ score: s.exam_score !== null ? String(s.exam_score) : '', passed: s.exam_passed ?? true, notes: s.exam_notes || '' });
  };

  const handleSave = async () => {
    if (!selected || form.score === '') return;
    const score = Number(form.score);
    if (score < 0 || score > 20) return;
    setSaving(true);
    try {
      const res = await apiClient.patch(
        `/api/examiner/students/${selected.id}/exam/`,
        { exam_score: score, exam_passed: form.passed, exam_notes: form.notes },
        auth()
      );
      setStudents(prev => prev.map(s => s.id === selected.id ? { ...s, ...res.data } : s));
      setSelected(null);
    } catch (e: any) {
      alert(e?.response?.data?.error || 'حدث خطأ.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center" dir="rtl">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-neutral-500 font-bold text-sm">جارٍ التحميل...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-neutral-50" dir="rtl">

      {/* ── Header ───────────────────────────────────────────── */}
      <header className="bg-white border-b border-neutral-200 px-4 sm:px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-violet-600 rounded-xl flex items-center justify-center font-black text-white text-sm">ف</div>
          <div>
            <p className="font-black text-sm text-neutral-900">لوحة الامتحانات</p>
            <p className="text-neutral-400 text-xs">{examinerName}</p>
          </div>
        </div>
        <button
          onClick={() => { localStorage.removeItem("examiner_token"); localStorage.removeItem("examiner_info"); router.push("/examiner/login"); }}
          className="flex items-center gap-1.5 text-neutral-500 hover:text-red-500 text-sm font-bold transition px-3 py-1.5 rounded-lg hover:bg-red-50"
        >
          <LogOut size={15} /> خروج
        </button>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">

        {/* ── Progress card ─────────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-black text-neutral-900">تقدم الاختبارات</h2>
            <span className="text-violet-600 font-black text-xl">{pct}%</span>
          </div>
          <div className="w-full bg-neutral-100 rounded-full h-2 mb-5">
            <div
              className="h-2 rounded-full bg-violet-500 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'إجمالي',        value: students.length, color: 'text-neutral-800', bg: 'bg-neutral-50 border-neutral-200' },
              { label: 'تم اختبارهم',   value: examined,        color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200' },
              { label: 'لم يُختبروا',   value: pending,         color: 'text-amber-600',   bg: 'bg-amber-50 border-amber-200'   },
            ].map(stat => (
              <div key={stat.label} className={`${stat.bg} border rounded-xl p-3 text-center`}>
                <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
                <p className="text-neutral-500 text-xs font-bold mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Filters ──────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="بحث بالاسم أو رمز المترشح..."
              className="w-full bg-white border border-neutral-200 rounded-xl pr-9 pl-4 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-violet-500 transition shadow-sm"
            />
          </div>
          <div className="flex gap-1 bg-neutral-100 rounded-xl p-1">
            {([['all', 'الكل'], ['pending', 'لم يُختبروا'], ['done', 'مكتمل']] as const).map(([val, lbl]) => (
              <button
                key={val}
                onClick={() => setFilterStatus(val)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${filterStatus === val ? 'bg-white text-violet-600 shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* ── Table ────────────────────────────────────────── */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-16 text-center shadow-sm">
            <BookOpen className="text-neutral-300 mx-auto mb-3" size={40} />
            <p className="text-neutral-400 font-bold">لا يوجد طلاب مطابقون</p>
          </div>
        ) : (
          <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-5 py-3 border-b border-neutral-100 text-xs font-black text-neutral-400 uppercase tracking-wider">
              <span>الطالب</span>
              <span className="text-center hidden sm:block">موعد المقابلة</span>
              <span className="text-center">أحزاب</span>
              <span className="text-center">الاختبار</span>
            </div>

            {filtered.map((s, idx) => {
              const done = s.exam_score !== null;
              return (
                <button
                  key={s.id}
                  onClick={() => openStudent(s)}
                  className={`w-full grid grid-cols-[1fr_auto_auto_auto] gap-4 items-center px-5 py-4 text-right transition hover:bg-violet-50/50 ${idx !== filtered.length - 1 ? 'border-b border-neutral-100' : ''}`}
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs font-black ${done ? (s.exam_passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600') : 'bg-violet-100 text-violet-600'}`}>
                      {done ? (s.exam_passed ? '✓' : '✗') : (idx + 1)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-neutral-900 truncate">{s.full_name}</p>
                      <p className="text-xs text-neutral-400 mt-0.5">{s.program_name}</p>
                    </div>
                  </div>
                  <div className="hidden sm:flex flex-col items-center gap-0.5">
                    <span className="text-xs font-bold text-neutral-700">{fmtDate(s.interview_date)}</span>
                    <span className="text-xs text-neutral-400 flex items-center gap-1"><Clock size={10} />{fmtTime(s.interview_date)}</span>
                  </div>
                  <div className="flex justify-center">
                    <span className="text-sm font-black text-violet-600">{s.quran_hizbs}</span>
                  </div>
                  <div className="flex justify-center">
                    {done ? (
                      <span className={`inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-lg ${s.exam_passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                        {s.exam_passed ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                        {s.exam_score}/20
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
                        <Clock size={11} /> انتظار
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Exam modal ───────────────────────────────────────── */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" dir="rtl">
          <div className="bg-white border border-neutral-200 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">

            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-violet-100 rounded-xl flex items-center justify-center">
                  <User size={18} className="text-violet-600" />
                </div>
                <div>
                  <p className="font-black text-neutral-900 text-sm">{selected.full_name}</p>
                  <p className="text-neutral-400 text-xs">{selected.program_name}</p>
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition">
                <X size={18} />
              </button>
            </div>

            {/* Info row */}
            <div className="border-b border-neutral-100 bg-neutral-50">
              <div className="grid grid-cols-2 divide-x divide-x-reverse divide-neutral-100">
                {[
                  { icon: Calendar, label: 'موعد المقابلة', value: `${fmtDate(selected.interview_date)} ${fmtTime(selected.interview_date)}` },
                  { icon: BookOpen, label: 'أحزاب محفوظة',  value: `${selected.quran_hizbs} حزب` },
                ].map(item => (
                  <div key={item.label} className="px-3 py-3 text-center">
                    <item.icon size={13} className="text-neutral-400 mx-auto mb-1" />
                    <p className="text-neutral-800 font-black text-xs">{item.value}</p>
                    <p className="text-neutral-400 text-xs mt-0.5">{item.label}</p>
                  </div>
                ))}
              </div>
              <div className="px-4 py-2.5 border-t border-neutral-100 flex items-center gap-2">
                <Award size={13} className="text-violet-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-neutral-800 font-black text-xs">{selected.program_name}</p>
                  <p className="text-neutral-400 text-xs">البرنامج</p>
                </div>
              </div>
            </div>

            {/* Form */}
            <div className="p-5 space-y-4">
              {/* Score */}
              <div>
                <label className="block text-xs font-black text-neutral-500 uppercase tracking-wider mb-2">
                  النتيجة <span className="normal-case font-medium text-neutral-400">من 20</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={form.score}
                    onChange={e => {
                      const v = e.target.value;
                      setForm(prev => ({ ...prev, score: v, passed: v !== '' ? Number(v) >= 10 : prev.passed }));
                    }}
                    className="w-20 border-2 border-neutral-200 rounded-xl px-3 py-2.5 text-2xl font-black text-center text-neutral-900 focus:outline-none focus:border-violet-500 transition"
                    placeholder="—"
                  />
                  <div className="flex-1 bg-neutral-100 rounded-full overflow-hidden h-2.5">
                    <div
                      className={`h-2.5 transition-all duration-300 rounded-full ${form.score !== '' ? (Number(form.score) >= 10 ? 'bg-emerald-500' : 'bg-red-400') : 'bg-neutral-300'}`}
                      style={{ width: form.score !== '' ? `${(Number(form.score) / 20) * 100}%` : '0%' }}
                    />
                  </div>
                  <span className={`text-sm font-black w-10 text-center ${form.score !== '' ? (Number(form.score) >= 10 ? 'text-emerald-600' : 'text-red-500') : 'text-neutral-300'}`}>
                    {form.score !== '' ? `${Math.round((Number(form.score) / 20) * 100)}%` : '—'}
                  </span>
                </div>
              </div>

              {/* Pass / Fail */}
              <div>
                <label className="block text-xs font-black text-neutral-500 uppercase tracking-wider mb-2">القرار</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setForm(prev => ({ ...prev, passed: true }))}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl font-black text-sm border-2 transition ${form.passed ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm' : 'bg-white border-neutral-200 text-neutral-500 hover:border-emerald-300'}`}
                  >
                    <CheckCircle2 size={16} /> ناجح
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm(prev => ({ ...prev, passed: false }))}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl font-black text-sm border-2 transition ${!form.passed ? 'bg-red-500 border-red-500 text-white shadow-sm' : 'bg-white border-neutral-200 text-neutral-500 hover:border-red-300'}`}
                  >
                    <XCircle size={16} /> راسب
                  </button>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-black text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <FileText size={11} /> ملاحظات
                </label>
                <textarea
                  value={form.notes}
                  onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-violet-500 transition resize-none"
                  placeholder="ملاحظات الاختبار القرآني..."
                />
              </div>

              {/* Previous result */}
              {selected.exam_score !== null && (
                <div className="bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs text-neutral-500">
                  <Award size={13} className="text-neutral-400" />
                  النتيجة السابقة: <strong className="text-neutral-800">{selected.exam_score}/20</strong>
                  · فاحص: <strong className="text-neutral-800">{selected.exam_examiner_name}</strong>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleSave}
                  disabled={saving || form.score === ''}
                  className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white py-3 rounded-xl font-black text-sm transition shadow-sm"
                >
                  <Save size={16} />
                  {saving ? 'جارٍ الحفظ...' : 'حفظ النتيجة'}
                </button>
                <button
                  onClick={() => setSelected(null)}
                  className="px-5 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-600 rounded-xl font-bold text-sm transition"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
