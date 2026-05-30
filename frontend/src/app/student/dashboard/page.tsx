"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText, Calendar, LogOut, CheckCircle2, Clock, XCircle,
  AlertCircle, Hourglass, BookOpen, User, Phone, Mail,
  MapPin, GraduationCap, ChevronDown, ChevronUp, Plus,
} from "lucide-react";
import { apiClient } from "@/lib/api";
import { validateInterviewTime, slotLabel, buildInterviewValue, VALID_HOURS } from "@/lib/interviewSlot";
import { PageShell } from "@/components/PageShell";
import { StudentSidebar } from "@/components/StudentSidebar";

const STATUS: Record<string, { label: string; desc: string; color: string; bg: string; border: string; icon: React.ElementType; step: number }> = {
  pending:   { label: 'قيد التحقق',        desc: 'يرجى تفعيل بريدك الإلكتروني.',                                    color: 'text-neutral-500', bg: 'bg-neutral-50',  border: 'border-neutral-200', icon: Clock,        step: 0 },
  verified:  { label: 'تم التحقق',          desc: 'تم تفعيل بريدك. بانتظار تحديد موعد المقابلة.',                    color: 'text-blue-600',    bg: 'bg-blue-50',     border: 'border-blue-200',    icon: CheckCircle2, step: 1 },
  waiting:   { label: 'قائمة الانتظار',     desc: 'أنت في قائمة الانتظار. سيتم إعلامك عند توفر مقعد.',              color: 'text-amber-600',   bg: 'bg-amber-50',    border: 'border-amber-200',   icon: Hourglass,    step: 1 },
  interview: { label: 'تم تحديد المقابلة',  desc: 'يرجى الحضور في الموعد المحدد.',                                   color: 'text-indigo-600',  bg: 'bg-indigo-50',   border: 'border-indigo-200',  icon: Calendar,     step: 2 },
  absent:    { label: 'غائب عن المقابلة',   desc: 'لم يتم تسجيل حضورك في موعد المقابلة.',                           color: 'text-orange-600',  bg: 'bg-orange-50',   border: 'border-orange-200',  icon: AlertCircle,  step: 2 },
  review:    { label: 'قيد المعالجة',       desc: 'ملفك قيد المعالجة من قبل اللجنة. سيتم إعلامك بالنتيجة.',         color: 'text-purple-600',  bg: 'bg-purple-50',   border: 'border-purple-200',  icon: AlertCircle,  step: 3 },
  accepted:  { label: 'مقبول ✓',            desc: 'تهانينا! تم قبولك في البرنامج.',                                  color: 'text-emerald-600', bg: 'bg-emerald-50',  border: 'border-emerald-200', icon: CheckCircle2, step: 4 },
  rejected:  { label: 'غير مقبول',          desc: 'لم يتم قبول طلبك هذه المرة.',                                    color: 'text-red-500',     bg: 'bg-red-50',      border: 'border-red-200',     icon: XCircle,      step: 4 },
};

const STEPS = [
  { key: 'verified',  label: 'التحقق' },
  { key: 'interview', label: 'المقابلة' },
  { key: 'review',    label: 'قيد المعالجة' },
  { key: 'decision',  label: 'قرار اللجنة' },
];

function daysUntil(dateStr: string) {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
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

function EnrollmentCard({ enrollment, student, onUpdated }: { enrollment: any; student: any; onUpdated: (e: any) => void }) {
  const cfg = STATUS[enrollment.status] || STATUS.pending;
  const StatusIcon = cfg.icon;
  const currentStep = cfg.step;
  const days = enrollment.interview_date ? daysUntil(enrollment.interview_date) : null;

  const [interviewDatePart, setInterviewDatePart] = useState('');
  const [interviewHour, setInterviewHour] = useState<number | ''>('');
  const interviewDate = interviewDatePart && interviewHour !== '' ? buildInterviewValue(interviewDatePart, interviewHour as number) : '';
  const [interviewError, setInterviewError] = useState('');
  const [interviewSaving, setInterviewSaving] = useState(false);

  const handleRequestInterview = async () => {
    if (!interviewDate) return;
    setInterviewSaving(true);
    setInterviewError('');
    try {
      const token = localStorage.getItem("student_token");
      const res = await apiClient.patch(
        "/api/student/me/",
        { enrollment_id: enrollment.id, interview_date: interviewDate },
        { headers: { Authorization: `Student ${token}` } }
      );
      onUpdated(res.data);
    } catch (err: any) {
      setInterviewError(err?.response?.data?.error || 'حدث خطأ، يرجى المحاولة لاحقاً.');
    } finally {
      setInterviewSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
      {/* Program header */}
      <div className="bg-indigo-600 text-white p-4 flex items-center gap-3">
        <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
          <BookOpen size={16} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-indigo-200 font-bold">البرنامج</p>
          <p className="font-black text-sm truncate">{enrollment.program_name}</p>
        </div>
        <span className={`text-xs font-black px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
          {cfg.label}
        </span>
      </div>

      <div className="p-5 space-y-4">
        {/* Status + candidate code */}
        <div className={`rounded-2xl border-2 ${cfg.border} ${cfg.bg} p-4 flex items-center gap-4`}>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
            <StatusIcon size={24} className={cfg.color} />
          </div>
          <div className="flex-1">
            <p className={`font-black text-base ${cfg.color}`}>{cfg.label}</p>
            <p className="text-neutral-500 text-xs mt-0.5">{cfg.desc}</p>
          </div>
          {enrollment.candidate_code && (
            <div className="text-right">
              <p className="text-xs text-neutral-400 font-bold">رمز المترشح</p>
              <p className="font-black font-mono text-sm text-neutral-900">{enrollment.candidate_code}</p>
            </div>
          )}
        </div>

        {/* Progress steps */}
        {enrollment.status !== 'pending' && enrollment.status !== 'waiting' && (
          <div className="flex items-center gap-0">
            {STEPS.map((step, i) => {
              const stepNum = i + 1;
              const isDecision = step.key === 'decision';
              const isAccepted = enrollment.status === 'accepted';
              const isRejected = enrollment.status === 'rejected';
              let done = currentStep > stepNum;
              let active = currentStep === stepNum;
              // Decision step: active when accepted or rejected
              if (isDecision) { done = false; active = isAccepted || isRejected; }
              const decisionColor = isRejected ? 'bg-red-500' : 'bg-emerald-500';
              return (
                <div key={step.key} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs ${
                      isDecision && active ? `${decisionColor} text-white ring-4 ring-neutral-100` :
                      done ? 'bg-emerald-500 text-white' :
                      active ? 'bg-indigo-600 text-white ring-4 ring-indigo-100' :
                      'bg-neutral-100 text-neutral-400'
                    }`}>
                      {done ? <CheckCircle2 size={14} /> : isDecision && isRejected ? <XCircle size={14} /> : i + 1}
                    </div>
                    <p className={`text-[9px] font-bold text-center w-14 leading-tight ${
                      isDecision && active ? (isRejected ? 'text-red-500' : 'text-emerald-600') :
                      done ? 'text-emerald-600' : active ? 'text-indigo-600' : 'text-neutral-400'
                    }`}>{isDecision && isAccepted ? 'مقبول' : isDecision && isRejected ? 'غير مقبول' : step.label}</p>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mb-4 mx-0.5 ${done ? 'bg-emerald-400' : 'bg-neutral-200'}`} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Interview date (request) */}
        {enrollment.status === 'verified' && (enrollment.program_interview_start || enrollment.program_registration_start) && (
          <div className="border border-purple-200 bg-purple-50 rounded-2xl p-4">
            <p className="text-sm font-black text-neutral-700 mb-3">اختر موعد مقابلتك</p>
            <div className="flex gap-2 mb-2">
              <input type="date" value={interviewDatePart} onChange={e => setInterviewDatePart(e.target.value)}
                min={(enrollment.program_interview_start || enrollment.program_registration_start).slice(0, 10)}
                max={(enrollment.program_interview_end || enrollment.program_registration_end).slice(0, 10)}
                className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white" />
              <select value={interviewHour} onChange={e => setInterviewHour(Number(e.target.value))}
                className="border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white">
                <option value="">-- الساعة --</option>
                {VALID_HOURS.map(h => (
                  <option key={h} value={h}>{slotLabel(h)}</option>
                ))}
              </select>
            </div>
            <p className="text-xs text-neutral-400 mb-2">
              فترة المقابلات: {(enrollment.program_interview_start || enrollment.program_registration_start).slice(0,10)} ← {(enrollment.program_interview_end || enrollment.program_registration_end).slice(0,10)}
            </p>
            {interviewError && <p className="text-xs text-red-500 font-bold mb-2">{interviewError}</p>}
            {interviewDate && !validateInterviewTime(interviewDate) && (
              <p className="text-xs text-indigo-600 font-bold mb-2">الفترة المختارة: {slotLabel(interviewHour as number)}</p>
            )}
            <button onClick={handleRequestInterview} disabled={interviewSaving || !interviewDate || !!validateInterviewTime(interviewDate)}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-xl font-black text-sm hover:bg-indigo-700 disabled:opacity-60 transition">
              {interviewSaving
                ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Calendar size={15} />}
              تأكيد موعد المقابلة
            </button>
          </div>
        )}

        {/* Interview date (confirmed) */}
        {enrollment.interview_date && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <Calendar size={18} className="text-indigo-600 flex-shrink-0" />
              <div>
                <p className="text-xs text-neutral-400 font-bold">موعد المقابلة</p>
                <p className="text-indigo-700 font-black text-sm">
                  {new Date(enrollment.interview_date).toLocaleString('ar', {
                    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                  })}
                </p>
                {days !== null && (
                  <p className={`text-xs font-bold mt-0.5 ${days < 0 ? 'text-red-500' : days === 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {days < 0 ? 'انتهى الموعد' : days === 0 ? 'الموعد اليوم!' : `بعد ${days} يوم`}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PDF download */}
        {enrollment.pdf_url && (
          <a href={enrollment.pdf_url} target="_blank" rel="noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-indigo-600 text-white py-3 rounded-xl font-black text-sm hover:bg-indigo-700 transition">
            <FileText size={16} />
            تحميل استمارة التسجيل (PDF)
          </a>
        )}

        {/* Notes */}
        {enrollment.notes && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3">
            <p className="text-xs font-black text-amber-700 mb-0.5">ملاحظة من الإدارة</p>
            <p className="text-xs text-amber-800 font-medium">{enrollment.notes}</p>
          </div>
        )}

        {/* Rejection reason (only shown after notification) */}
        {enrollment.status === 'rejected' && enrollment.rejection_reason && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-3">
            <p className="text-xs font-black text-red-600 mb-0.5">سبب عدم القبول</p>
            <p className="text-xs text-red-700 font-medium">{enrollment.rejection_reason}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StudentDashboard() {
  const router = useRouter();
  const [student, setStudent] = useState<any>(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("student_token");
    if (!token) { router.push("/student/login"); return; }
    apiClient.get("/api/student/me/", { headers: { Authorization: `Student ${token}` } })
      .then(r => setStudent(r.data))
      .catch(() => { localStorage.removeItem("student_token"); router.push("/student/login"); });
  }, []);

  const updateEnrollment = (updatedEnrollment: any) => {
    setStudent((prev: any) => ({
      ...prev,
      enrollments: (prev.enrollments || []).map((e: any) =>
        e.id === updatedEnrollment.id ? { ...e, ...updatedEnrollment } : e
      ),
    }));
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

  const enrollments: any[] = student.enrollments || [];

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
          <button onClick={() => router.push('/student/programs')}
            className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-2 rounded-xl transition">
            <Plus size={13} />
            برنامج جديد
          </button>
        </div>

        {/* Enrollment cards */}
        {enrollments.length === 0 ? (
          <div className="text-center py-12 text-neutral-400">
            <BookOpen size={32} className="mx-auto mb-3 opacity-40" />
            <p className="font-bold text-sm">لا توجد تسجيلات حتى الآن</p>
            <button onClick={() => router.push('/student/programs')}
              className="mt-4 px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 transition">
              تصفح البرامج
            </button>
          </div>
        ) : (
          enrollments.map((enrollment: any) => (
            <EnrollmentCard key={enrollment.id} enrollment={enrollment} student={student} onUpdated={updateEnrollment} />
          ))
        )}

        {/* Personal info (collapsible) */}
        <div className="bg-white rounded-[20px] border border-neutral-200 overflow-hidden">
          <button onClick={() => setShowDetails(!showDetails)}
            className="w-full flex items-center justify-between p-5 text-right hover:bg-neutral-50 transition">
            <div className="flex items-center gap-3">
              <User size={16} className="text-neutral-400" />
              <span className="font-black text-neutral-800 text-sm">بياناتي الشخصية</span>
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
              {(student.quran_hizbs ?? 0) > 0 && (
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
