"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText, Calendar, LogOut, CheckCircle2, Clock, XCircle,
  AlertCircle, Hourglass, BookOpen, User, Phone, Mail,
  MapPin, GraduationCap, ChevronDown, ChevronUp,
} from "lucide-react";
import { apiClient } from "@/lib/api";
import { PageShell } from "@/components/PageShell";
import { StudentSidebar } from "@/components/StudentSidebar";

// ── Status config ─────────────────────────────────────────────────────────────
const STATUS: Record<string, { label: string; desc: string; color: string; bg: string; border: string; icon: React.ElementType; step: number }> = {
  pending:   { label: 'قيد التحقق',          desc: 'يرجى تفعيل بريدك الإلكتروني للمتابعة.',                       color: 'text-neutral-500',  bg: 'bg-neutral-50',   border: 'border-neutral-200', icon: Clock,        step: 0 },
  verified:  { label: 'تم التحقق',            desc: 'تم تفعيل بريدك. ملفك قيد المراجعة من قِبل الإدارة.',           color: 'text-blue-600',     bg: 'bg-blue-50',      border: 'border-blue-200',    icon: CheckCircle2, step: 1 },
  waiting:   { label: 'قائمة الانتظار',       desc: 'أنت في قائمة الانتظار. سيتم إعلامك عند توفر مقعد.',           color: 'text-amber-600',    bg: 'bg-amber-50',     border: 'border-amber-200',   icon: Hourglass,    step: 1 },
  review:    { label: 'قيد المراجعة',         desc: 'ملفك يُراجع حالياً. سيتم التواصل معك قريباً.',                 color: 'text-purple-600',   bg: 'bg-purple-50',    border: 'border-purple-200',  icon: AlertCircle,  step: 2 },
  interview: { label: 'تم تحديد المقابلة',    desc: 'تم تحديد موعد مقابلتك. يرجى الحضور في الوقت المحدد.',          color: 'text-indigo-600',   bg: 'bg-indigo-50',    border: 'border-indigo-200',  icon: Calendar,     step: 3 },
  accepted:  { label: 'مقبول ✓',             desc: 'تهانينا! تم قبولك في البرنامج.',                               color: 'text-emerald-600',  bg: 'bg-emerald-50',   border: 'border-emerald-200', icon: CheckCircle2, step: 4 },
  rejected:  { label: 'مرفوض',               desc: 'نعتذر، لم يتم قبول طلبك هذه المرة. يمكنك المحاولة مجدداً.',  color: 'text-red-500',      bg: 'bg-red-50',       border: 'border-red-200',     icon: XCircle,      step: -1 },
};

const STEPS = [
  { key: 'verified',  label: 'التحقق من البريد' },
  { key: 'review',    label: 'مراجعة الملف'     },
  { key: 'interview', label: 'المقابلة'          },
  { key: 'accepted',  label: 'القبول'            },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function daysUntil(dateStr: string) {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-3 border-b border-neutral-50 last:border-0">
      <Icon size={15} className="text-neutral-400 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-neutral-400 font-bold mb-0.5">{label}</p>
        <p className="text-sm font-bold text-neutral-800 break-words">{value}</p>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function StudentDashboard() {
  const router = useRouter();
  const [student, setStudent] = useState<any>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewError, setInterviewError] = useState('');
  const [interviewSaving, setInterviewSaving] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("student_token");
    if (!token) { router.push("/student/login"); return; }
    apiClient.get("/api/student/me/", { headers: { Authorization: `Student ${token}` } })
      .then(r => setStudent(r.data))
      .catch(() => { localStorage.removeItem("student_token"); router.push("/student/login"); });
  }, []);

  const handleRequestInterview = async () => {
    if (!interviewDate) return;
    setInterviewSaving(true);
    setInterviewError('');
    try {
      const token = localStorage.getItem("student_token");
      const res = await apiClient.patch(
        "/api/student/me/",
        { interview_date: interviewDate },
        { headers: { Authorization: `Student ${token}` } }
      );
      setStudent(res.data);
    } catch (err: any) {
      setInterviewError(err?.response?.data?.detail || err?.response?.data?.interview_date?.[0] || 'حدث خطأ، يرجى المحاولة لاحقاً.');
    } finally {
      setInterviewSaving(false);
    }
  };

  if (!student) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-blue-100">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-indigo-700 font-bold text-sm">جارٍ تحميل بياناتك...</p>
        </div>
      </div>
    );
  }

  const cfg = STATUS[student.status] || STATUS.pending;
  const StatusIcon = cfg.icon;
  const currentStep = cfg.step;
  const days = student.interview_date ? daysUntil(student.interview_date) : null;

  return (
    <PageShell sidebar={<StudentSidebar />} title="فضاء الطالب">
      <div className="max-w-2xl mx-auto space-y-4">

        {/* User header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-black text-sm">
              {student.full_name?.[0]}
            </div>
            <div>
              <p className="font-black text-neutral-900 text-sm leading-tight">{student.full_name}</p>
              <p className="text-xs text-neutral-400">{student.email}</p>
            </div>
          </div>
        </div>

        {/* Program banner */}
        {student.program_name && (
          <div className="bg-indigo-600 text-white rounded-[20px] p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
              <BookOpen size={18} />
            </div>
            <div>
              <p className="text-xs text-indigo-200 font-bold">البرنامج المسجّل</p>
              <p className="font-black text-base">{student.program_name}</p>
              {student.program_description && <p className="text-indigo-200 text-xs mt-0.5">{student.program_description}</p>}
            </div>
          </div>
        )}

        {/* Status card */}
        <div className={`rounded-[20px] border-2 ${cfg.border} ${cfg.bg} p-5`}>
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl ${cfg.bg} border-2 ${cfg.border} flex items-center justify-center flex-shrink-0`}>
              <StatusIcon size={28} className={cfg.color} />
            </div>
            <div className="flex-1">
              <p className="text-xs text-neutral-400 font-bold mb-1">حالة طلبك</p>
              <p className={`text-xl font-black ${cfg.color}`}>{cfg.label}</p>
              <p className="text-neutral-500 text-sm mt-1">{cfg.desc}</p>
            </div>
          </div>
          {student.candidate_code && (
            <div className="mt-4 pt-4 border-t border-current/10 flex items-center justify-between">
              <p className="text-xs text-neutral-500 font-bold">رقم المترشح</p>
              <p className="font-black text-neutral-900 font-mono text-lg tracking-widest">{student.candidate_code}</p>
            </div>
          )}
        </div>

        {/* Progress steps */}
        {student.status !== 'rejected' && student.status !== 'pending' && (
          <div className="bg-white rounded-[20px] border border-neutral-200 p-5">
            <p className="text-sm font-black text-neutral-700 mb-4">مسار الطلب</p>
            <div className="flex items-center gap-0">
              {STEPS.map((step, i) => {
                const done = currentStep > i;
                const active = currentStep === i + 1;
                return (
                  <div key={step.key} className="flex items-center flex-1 last:flex-none">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs transition-all ${
                        done ? 'bg-emerald-500 text-white' :
                        active ? 'bg-indigo-600 text-white ring-4 ring-indigo-100' :
                        'bg-neutral-100 text-neutral-400'
                      }`}>
                        {done ? <CheckCircle2 size={16} /> : i + 1}
                      </div>
                      <p className={`text-[10px] font-bold text-center w-14 leading-tight ${
                        done ? 'text-emerald-600' : active ? 'text-indigo-600' : 'text-neutral-400'
                      }`}>{step.label}</p>
                    </div>
                    {i < STEPS.length - 1 && (
                      <div className={`flex-1 h-0.5 mb-5 mx-1 ${done ? 'bg-emerald-400' : 'bg-neutral-200'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Student requests interview date */}
        {student.status === 'review' && student.program_registration_start && (
          <div className="bg-white rounded-[20px] border-2 border-purple-200 p-5">
            <p className="text-sm font-black text-neutral-700 mb-3">اختر موعد مقابلتك</p>
            <input
              type="datetime-local"
              value={interviewDate}
              onChange={e => setInterviewDate(e.target.value)}
              min={student.program_registration_start.slice(0, 16)}
              max={student.program_registration_end.slice(0, 16)}
              className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 mb-1"
            />
            <p className="text-xs text-neutral-400 mb-3">
              ضمن فترة البرنامج: {student.program_registration_start.slice(0,10)} ← {student.program_registration_end.slice(0,10)}
            </p>
            {interviewError && <p className="text-xs text-red-500 font-bold mb-3">{interviewError}</p>}
            <button
              onClick={handleRequestInterview}
              disabled={interviewSaving || !interviewDate}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-xl font-black text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
              {interviewSaving
                ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Calendar size={16} />}
              تأكيد موعد المقابلة
            </button>
          </div>
        )}

        {/* Interview date */}
        {student.interview_date && (
          <div className="bg-white rounded-[20px] border-2 border-indigo-200 p-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <Calendar size={22} className="text-indigo-600" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-neutral-400 font-bold mb-1">موعد المقابلة</p>
                <p className="text-indigo-700 font-black text-base">
                  {new Date(student.interview_date).toLocaleString('ar', {
                    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                  })}
                </p>
                {days !== null && (
                  <p className={`text-sm font-bold mt-1 ${days < 0 ? 'text-red-500' : days === 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {days < 0 ? 'انتهى الموعد' : days === 0 ? 'الموعد اليوم!' : `بعد ${days} يوم`}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 bg-indigo-50 rounded-xl p-3 text-xs text-indigo-700 font-bold">
              📌 يرجى الحضور قبل الموعد بـ 15 دقيقة مع إحضار وثائقكم الرسمية
            </div>
          </div>
        )}

        {/* PDF download */}
        {student.pdf_url && (
          <a href={student.pdf_url} target="_blank" rel="noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-indigo-600 text-white py-4 rounded-[20px] font-black text-sm hover:bg-indigo-700 transition shadow-lg shadow-indigo-200">
            <FileText size={18} />
            تحميل استمارة التسجيل (PDF)
          </a>
        )}

        {/* Notes from admin */}
        {student.notes && (
          <div className="bg-amber-50 border border-amber-200 rounded-[20px] p-4">
            <p className="text-xs font-black text-amber-700 mb-1">ملاحظة من الإدارة</p>
            <p className="text-sm text-amber-800 font-medium">{student.notes}</p>
          </div>
        )}

        {/* Registration details (collapsible) */}
        <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="w-full flex items-center justify-between p-5 text-right hover:bg-neutral-50 transition"
          >
            <div className="flex items-center gap-3">
              <User size={16} className="text-neutral-400" />
              <span className="font-black text-neutral-800 text-sm">تفاصيل التسجيل</span>
            </div>
            {showDetails ? <ChevronUp size={16} className="text-neutral-400" /> : <ChevronDown size={16} className="text-neutral-400" />}
          </button>

          {showDetails && (
            <div className="px-5 pb-4 border-t border-neutral-100">
              <InfoRow icon={User}          label="الاسم الكامل"        value={student.full_name} />
              <InfoRow icon={Mail}          label="البريد الإلكتروني"   value={student.email} />
              <InfoRow icon={Phone}         label="رقم الهاتف"          value={student.phone} />
              <InfoRow icon={Calendar}      label="تاريخ الازدياد"      value={student.birth_date} />
              <InfoRow icon={MapPin}        label="مكان الازدياد"       value={student.birth_place} />
              <InfoRow icon={MapPin}        label="عنوان الإقامة"       value={student.current_address} />
              <InfoRow icon={GraduationCap} label="المستوى الدراسي"     value={student.education_level} />
              <InfoRow icon={GraduationCap} label="التخصص الجامعي"      value={student.university_major} />
              <InfoRow icon={User}          label="الحالة المهنية"       value={student.professional_status} />
              <InfoRow icon={User}          label="الحالة الاجتماعية"    value={student.social_status} />
              {student.quran_hizbs > 0 && (
                <InfoRow icon={BookOpen} label="عدد الأحزاب المحفوظة" value={`${student.quran_hizbs} حزب`} />
              )}
              <InfoRow icon={Calendar} label="تاريخ التسجيل" value={new Date(student.created_at).toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' })} />
            </div>
          )}
        </div>

        <p className="text-center text-xs text-neutral-400 font-medium pb-4">
          المركز الثقافي الإسلامي لولاية سطيف — جميع الحقوق محفوظة
        </p>
      </div>
    </PageShell>
  );
}
