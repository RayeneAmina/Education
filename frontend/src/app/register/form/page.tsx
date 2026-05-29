"use client";

import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  User, Mail, Phone, Calendar, MapPin, GraduationCap,
  Upload, CheckCircle2, AlertTriangle, ChevronRight, BookOpen, Users, Clock, Eye, EyeOff
} from "lucide-react";
import institutionLogo from "@/images/institution_logo.png";
import { AnimatedInput, AnimatedSelect, AnimatedCheckbox, AnimatedButton } from "@/components/AnimatedFormControls";
import { useToast } from "@/components/Toast";
import { apiClient, translateErrorMessage } from "@/lib/api";
import { validateInterviewTime, slotLabel, buildInterviewValue, VALID_HOURS, INTERVIEW_MIN_DATE, INTERVIEW_MAX_DATE } from "@/lib/interviewSlot";

const arabicRegex = /^[\u0600-\u06FF\s]+$/;

const formSchema = z.object({
  full_name: z.string()
    .min(5, "يجب أن يكون الاسم الكامل 5 أحرف على الأقل")
    .regex(arabicRegex, "يجب أن يكون الاسم باللغة العربية فقط"),
  birth_date: z.string().min(1, "تاريخ الميلاد مطلوب").refine((date) => {
    const birthDate = new Date(date);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) age--;
    return age >= 18 && age <= 40;
  }, "يجب أن يكون العمر بين 18 و 40 سنة"),
  birth_place: z.string()
    .min(2, "مكان الازدياد مطلوب")
    .regex(arabicRegex, "يجب أن يكون باللغة العربية فقط"),
  current_address: z.string()
    .min(5, "عنوان الإقامة مطلوب")
    .regex(arabicRegex, "يجب أن يكون باللغة العربية فقط"),
  gender: z.string().min(1, "يرجى اختيار الجنس"),
  social_status: z.string().min(1, "الحالة الاجتماعية مطلوبة"),
  education_level: z.enum(["الثالثة ثانوي", "تعليم جامعي"], {
    errorMap: () => ({ message: "يرجى اختيار المستوى التعليمي" })
  }),
  university_major: z.string().optional().refine((val) => {
    if (!val) return true;
    return arabicRegex.test(val);
  }, "يجب أن يكون التخصص باللغة العربية فقط"),
  professional_status: z.string().min(1, "الحالة المهنية مطلوبة"),
  phone: z.string().regex(/^[0-9]{10}$/, "رقم الهاتف يجب أن يتكون من 10 أرقام"),
  email: z.string().email("البريد الإلكتروني غير صحيح"),
  quran_hizbs: z.coerce.number()
    .min(4, "يجب أن يكون عدد الأحزاب 4 على الأقل")
    .max(60, "عدد الأحزاب لا يمكن أن يتجاوز 60"),
  center_programs: z.string().min(1, "يرجى تحديد خيار واحد"),
  previous_batches: z.string().min(1, "يرجى تحديد مشاركتك السابقة"),
  active_member: z.string().min(1, "يرجى تحديد ما إذا كنت عضواً ناشطاً في إحدى المؤسسات"),
  memorized_texts: z.string().min(1, "يرجى تحديد ما إذا كنت تحفظ شيئاً من المتون أو المنظومات العلمية"),
  profession_detail: z.string().optional(),
}).refine((data) => {
  if (data.education_level === "تعليم جامعي" && !data.university_major) return false;
  return true;
}, { message: "يرجى ذكر التخصص الجامعي باللغة العربية", path: ["university_major"] }).refine((data) => {
  const needsProfession = ['موظف','موظفة','متقاعد','متقاعدة','عامل حر','عاملة حرة'].includes(data.professional_status);
  if (needsProfession && !data.profession_detail?.trim()) return false;
  return true;
}, { message: "يرجى ذكر تفاصيل المهنة", path: ["profession_detail"] });

type FormData = z.infer<typeof formSchema>;

export default function GuidedRegistrationPage() {
  const [isStep1Valid, setIsStep1Valid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const [floatingMessage, setFloatingMessage] = useState<string | null>(null);
  const [showFloatingHelper, setShowFloatingHelper] = useState(false);
  const helperTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [programs, setPrograms] = useState<{id: number; name: string; description: string; registration_start: string; registration_end: string; interview_start?: string; interview_end?: string; max_registrations: number; registered_count: number; waiting_count: number; max_waiting_list: number}[]>([]);
  const [programsLoading, setProgramsLoading] = useState(true);
  const [programSelected, setProgramSelected] = useState(false);
  const [programId, setProgramId] = useState<number | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const selectedProgram = programs.find(p => p.id === programId);
  const interviewMin = selectedProgram?.interview_start
    ? selectedProgram.interview_start.slice(0, 10)
    : INTERVIEW_MIN_DATE;
  const interviewMax = selectedProgram?.interview_end
    ? selectedProgram.interview_end.slice(0, 10)
    : INTERVIEW_MAX_DATE;
  const [interviewDatePart, setInterviewDatePart] = useState('');
  const [interviewHour, setInterviewHour] = useState<number | ''>('');
  const interviewDate = interviewDatePart && interviewHour !== '' ? buildInterviewValue(interviewDatePart, interviewHour as number) : '';
  const [interviewTimeError, setInterviewTimeError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [slotConfirmed, setSlotConfirmed] = useState(false);
  const [slotCounts, setSlotCounts] = useState<Record<number, number>>({});
  const [slotMax, setSlotMax] = useState<number>(1);
  const dayFull = Boolean(interviewDatePart) &&
    Object.keys(slotCounts).length > 0 &&
    VALID_HOURS.every(h => (slotCounts[h] ?? 0) >= slotMax);

  const router = useRouter();
  const toast = useToast();

  React.useEffect(() => {
    apiClient.get('/api/programs/open/').then(r => { setPrograms(r.data); }).catch(() => {}).finally(() => setProgramsLoading(false));
  }, []);

  const sectionRefs = {
    step1: useRef<HTMLDivElement>(null),
    step2: useRef<HTMLDivElement>(null),
  };

  const {
    register,
    trigger,
    watch,
    setValue,
    formState: { errors, touchedFields, isSubmitted },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    reValidateMode: "onBlur",
    defaultValues: { center_programs: "", previous_batches: "", active_member: "", memorized_texts: "", profession_detail: "" }
  });

  const selectedGender = watch("gender");
  const selectedEducation = watch("education_level");
  const selectedProfStatus = watch("professional_status");
  const isFemale = selectedGender === "أنثى";

  // Clear gender-sensitive fields when gender changes
  React.useEffect(() => {
    setValue("social_status", "");
  }, [selectedGender, setValue]);

  // Validate interview slot live
  React.useEffect(() => {
    if (interviewDatePart && interviewHour !== '') {
      const err = validateInterviewTime(interviewDate, interviewMin, interviewMax);
      if (err) {
        setInterviewTimeError(err);
        setSlotConfirmed(false);
      } else {
        setInterviewTimeError("");
        setSlotConfirmed(true);
      }
    } else {
      setSlotConfirmed(false);
    }
  }, [interviewDatePart, interviewHour, interviewDate]);

  // Fetch slot availability when date or program changes
  useEffect(() => {
    if (!interviewDatePart || !programId) { setSlotCounts({}); return; }
    apiClient.get(`/api/programs/${programId}/slot-availability/?date=${interviewDatePart}`)
      .then(r => {
        const counts = r.data.counts ?? {};
        const max = r.data.max ?? 1;
        setSlotCounts(counts);
        setSlotMax(max);
        // Clear selected hour if it's now full
        if (interviewHour !== '' && (counts[interviewHour as number] ?? 0) >= max) {
          setInterviewHour('');
        }
      })
      .catch(() => setSlotCounts({}));
  }, [interviewDatePart, programId]);

  const needsProfessionDetail = ['موظف','موظفة','متقاعد','متقاعدة','عامل حر','عاملة حرة'].includes(selectedProfStatus ?? '');

  const profDetailLabel = (() => {
    if (selectedProfStatus === 'موظف' || selectedProfStatus === 'موظفة') return 'المهنة / التخصص';
    if (selectedProfStatus === 'عامل حر' || selectedProfStatus === 'عاملة حرة') return 'المهنة / نوع النشاط';
    if (selectedProfStatus === 'متقاعد' || selectedProfStatus === 'متقاعدة') return 'المهنة السابقة / مجال العمل';
    return 'تفاصيل المهنة';
  })();

  const profDetailPlaceholder = (() => {
    if (selectedProfStatus === 'موظف' || selectedProfStatus === 'موظفة') return 'معلم، طبيب، مهندس...';
    if (selectedProfStatus === 'عامل حر' || selectedProfStatus === 'عاملة حرة') return 'تصميم، تجارة، حلاقة...';
    if (selectedProfStatus === 'متقاعد' || selectedProfStatus === 'متقاعدة') return 'تدريس، إدارة، بناء...';
    return '';
  })();

  const step1Fields = ["full_name", "birth_date", "birth_place", "gender", "social_status", "current_address", "phone", "email"];
  const step2Fields = ["education_level", "university_major", "professional_status", "profession_detail", "quran_hizbs", "center_programs", "previous_batches", "active_member", "memorized_texts"];

  const triggerScrollWarning = (message: string) => {
    setFloatingMessage(message);
    setShowFloatingHelper(true);
    if (helperTimeoutRef.current) clearTimeout(helperTimeoutRef.current);
    helperTimeoutRef.current = setTimeout(() => setShowFloatingHelper(false), 3000);
  };

  const handleStep1Continue = async () => {
    // 1. Validate react-hook-form step 1 fields
    const fieldsValid = await trigger(step1Fields as any);

    // 2. Validate password
    let pwdValid = true;
    if (!password) {
      setPasswordError("كلمة المرور مطلوبة");
      pwdValid = false;
    } else if (password.length < 6) {
      setPasswordError("يجب أن تكون كلمة المرور 6 أحرف على الأقل");
      pwdValid = false;
    } else {
      setPasswordError("");
    }

    // 3. Validate interview date
    let interviewValid = true;
    if (!interviewDatePart || interviewHour === '') {
      setInterviewTimeError("يرجى تحديد تاريخ وساعة المقابلة");
      interviewValid = false;
    } else {
      const err = validateInterviewTime(interviewDate, interviewMin, interviewMax);
      if (err) {
        setInterviewTimeError(err);
        interviewValid = false;
      } else {
        setInterviewTimeError("");
      }
    }

    if (fieldsValid && pwdValid && interviewValid) {
      setIsStep1Valid(true);
      setTimeout(() => sectionRefs.step2.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } else {
      setShakeCount(c => c + 1);
      // Build a clear error summary for the toast
      const errorMessages: string[] = [];
      const stepErrors = { full_name: errors.full_name, birth_date: errors.birth_date, birth_place: errors.birth_place, gender: errors.gender, social_status: errors.social_status, current_address: errors.current_address, phone: errors.phone, email: errors.email };
      Object.entries(stepErrors).forEach(([, err]) => { if (err?.message) errorMessages.push(err.message); });
      if (!pwdValid) errorMessages.push("كلمة المرور غير صالحة");
      if (!interviewValid) errorMessages.push("موعد المقابلة غير مكتمل");
      if (errorMessages.length > 0) {
        toast.error(errorMessages[0]);
      } else {
        toast.error("يرجى تصحيح الأخطاء الموضحة باللون الأحمر.");
      }
      setTimeout(() => {
        const firstErrorEl = document.querySelector('[aria-invalid="true"], .text-red-500');
        if (firstErrorEl) {
          firstErrorEl.scrollIntoView({ behavior: "smooth", block: "center" });
          (firstErrorEl as HTMLElement).focus?.({ preventScroll: true });
        }
      }, 50);
    }
  };

  const handleSubmitForm = async (e: React.MouseEvent) => {
    e.preventDefault();
    const isValid = await trigger();

    // Validate password
    let pwdValid = true;
    if (!password) {
      setPasswordError("كلمة المرور مطلوبة");
      pwdValid = false;
    } else if (password.length < 6) {
      setPasswordError("يجب أن تكون كلمة المرور 6 أحرف على الأقل");
      pwdValid = false;
    } else {
      setPasswordError("");
    }

    // Validate interview date
    let interviewValid = true;
    if (!interviewDate) {
      setInterviewTimeError("يرجى تحديد موعد المقابلة المفضل.");
      interviewValid = false;
    } else {
      const err = validateInterviewTime(interviewDate, interviewMin, interviewMax);
      if (err) {
        setInterviewTimeError(err);
        interviewValid = false;
      } else {
        setInterviewTimeError("");
      }
    }

    if (!isValid || !pwdValid || !interviewValid) {
      toast.error("يرجى تصحيح كافة الأخطاء الموضحة باللون الأحمر.");
      setShakeCount(prev => prev + 1);
      setTimeout(() => {
        const firstErrorEl = document.querySelector('[aria-invalid="true"], .text-red-500');
        if (firstErrorEl) {
          firstErrorEl.scrollIntoView({ behavior: "smooth", block: "center" });
          (firstErrorEl as HTMLElement).focus?.({ preventScroll: true });
        }
      }, 50);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const values = watch();
      const payload = { ...values, program_id: programId, password, interview_date: interviewDate };
      if (!needsProfessionDetail) payload.profession_detail = '';
      await apiClient.post("/api/students/register/", payload);
      toast.success("تم استلام طلبكم! يرجى مراجعة بريدكم الإلكتروني.");
      router.push("/register/check-email");
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.redirect_login) {
        setError('__redirect_login__');
      } else {
        const friendlyMsg = translateErrorMessage(err);
        setError(friendlyMsg);
        toast.error(friendlyMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { step: 1, label: "المعلومات الشخصية", done: isStep1Valid },
    { step: 2, label: "المعلومات التعليمية", done: false },
  ];

  // ── Program selection screen ─────────────────────────────────
  if (!programSelected) {
    return (
      <div className="min-h-screen bg-neutral-50 py-10 px-4 flex flex-col items-center" dir="rtl">
        <div className="w-full max-w-2xl">
          <div className="text-center mb-8">
            <div className="w-14 h-14 bg-purple rounded-2xl flex items-center justify-center mx-auto mb-4">
              <BookOpen className="text-white" size={28} />
            </div>
            <h1 className="text-2xl font-black text-neutral-900 mb-2">اختر البرنامج</h1>
            <p className="text-neutral-500 text-sm">اختر البرنامج الذي تريد التسجيل فيه للمتابعة</p>
          </div>

          {programsLoading ? (
            <div className="text-center py-16 text-neutral-400 font-bold">جارٍ التحميل...</div>
          ) : programs.length === 0 ? (
            <div className="bg-white rounded-[24px] border border-neutral-200 p-10 text-center">
              <Clock className="text-neutral-300 mx-auto mb-4" size={48} />
              <h2 className="text-lg font-black text-neutral-700 mb-2">التسجيل مغلق حالياً</h2>
              <p className="text-neutral-400 text-sm">لا توجد برامج مفتوحة للتسجيل في الوقت الحالي. يرجى المتابعة لاحقاً.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {programs.map(p => {
                const spotsLeft = p.max_registrations - p.registered_count;
                const waitingLeft = p.max_waiting_list - p.waiting_count;
                const isFull = spotsLeft <= 0;
                const isWaitingFull = waitingLeft <= 0;
                return (
                  <div key={p.id} className={`bg-white rounded-[20px] border-2 p-5 transition-all ${
                    isFull && isWaitingFull ? 'border-neutral-200 opacity-60' : 'border-neutral-200 hover:border-purple cursor-pointer'
                  }`} onClick={() => { if (isFull && isWaitingFull) return; setProgramId(p.id); setProgramSelected(true); }}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h3 className="font-black text-neutral-900 text-base mb-1">{p.name}</h3>
                        {p.description && <p className="text-neutral-500 text-sm mb-3">{p.description}</p>}
                        <div className="flex flex-wrap gap-3 text-xs font-bold">
                          <span className="flex items-center gap-1 text-neutral-500">
                            <Calendar size={12} />
                            {new Date(p.registration_start).toLocaleDateString('ar')} — {new Date(p.registration_end).toLocaleDateString('ar')}
                          </span>
                          <span className={`flex items-center gap-1 ${isFull ? 'text-amber-600' : 'text-emerald-600'}`}>
                            <Users size={12} />
                            {isFull ? `قائمة الانتظار (${waitingLeft} متبقٍ)` : `${spotsLeft} مقعد متاح`}
                          </span>
                        </div>
                      </div>
                      <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                        isFull && isWaitingFull ? 'bg-neutral-100' : 'bg-purple/10'
                      }`}>
                        <ChevronRight className={isFull && isWaitingFull ? 'text-neutral-300' : 'text-purple'} size={18} />
                      </div>
                    </div>
                    {isFull && !isWaitingFull && (
                      <div className="mt-3 text-xs font-bold text-amber-700 bg-amber-50 px-3 py-2 rounded-xl">
                        المقاعد الأساسية ممتلئة — سيتم وضعك في قائمة الانتظار
                      </div>
                    )}
                    {isFull && isWaitingFull && (
                      <div className="mt-3 text-xs font-bold text-red-600 bg-red-50 px-3 py-2 rounded-xl">
                        اكتمل التسجيل — لا تتوفر أماكن شاغرة
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 py-6 sm:py-14 px-3 sm:px-6 lg:px-20 islamic-pattern flex flex-col items-center" dir="rtl">

      {/* ── Sticky Progress Bar ─────────────────────────────── */}
      <div className="w-full max-w-3xl mb-8 sticky top-3 z-40 bg-white/95 backdrop-blur-md border border-neutral-100 px-4 sm:px-6 py-3 sm:py-4 rounded-2xl shadow-lg flex justify-between items-center">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <img src={institutionLogo.src} alt="المركز" className="h-8 sm:h-10 w-auto object-contain shrink-0" />
          <div className="hidden min-[380px]:block min-w-0">
            <p className="font-black text-purple text-xs sm:text-sm leading-tight truncate">المركز الثقافي الإسلامي</p>
            <p className="text-[9px] sm:text-[10px] text-neutral-400 font-bold">ولاية سطيف · تسجيلات 2026</p>
          </div>
        </div>

        {/* Step bubbles */}
        <div className="flex items-center gap-2 sm:gap-4">
          {steps.map((item, i) => (
            <React.Fragment key={item.step}>
              <button
                onClick={() => {
                  const refs = [sectionRefs.step1, sectionRefs.step2];
                  const canClick = item.step === 1 || (item.step === 2 && isStep1Valid);
                  if (canClick) refs[item.step - 1]?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  else triggerScrollWarning("يرجى إكمال القسم الأول أولاً.");
                }}
                className="flex items-center gap-1.5 sm:gap-2 focus:outline-none group"
                aria-label={`القسم ${item.step}: ${item.label}`}
              >
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-black transition-all shrink-0 ${
                  item.done ? "bg-emerald-500 text-white" :
                  !item.done && i === 0 ? "bg-purple text-white ring-4 ring-purple/10" :
                  "bg-neutral-100 text-neutral-400 border border-neutral-200"
                }`}>
                  {item.done ? <CheckCircle2 size={14} /> : item.step}
                </div>
                <span className="text-[10px] sm:text-xs font-bold hidden sm:inline transition-colors text-neutral-500">
                  {item.label}
                </span>
              </button>
              {i < steps.length - 1 && (
                <div className={`h-px w-4 sm:w-8 transition-colors ${isStep1Valid ? "bg-emerald-400" : "bg-neutral-200"}`} />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* ── Form Sections ───────────────────────────────────── */}
      <div className="max-w-3xl w-full space-y-8">

        {/* ── Step 1: المعلومات الشخصية ──────────────────────── */}
        <div ref={sectionRefs.step1}>
          <LockedSection stepNumber={1} title="المعلومات الشخصية" isLocked={false} isValid={isStep1Valid}>
            <AnimatedInput
              label="الاسم واللقب الكامل (باللغة العربية)"
              register={register("full_name")}
              error={errors.full_name}
              icon={<User size={18} />}
              shakeTrigger={shakeCount}
              placeholder="محمد أحمد علي"
              autoComplete="name"
            />

            <div className="grid sm:grid-cols-2 gap-5">
              <AnimatedInput
                label="تاريخ الازدياد"
                type="date"
                register={register("birth_date")}
                error={errors.birth_date}
                icon={<Calendar size={18} />}
                shakeTrigger={shakeCount}
                autoComplete="bday"
              />
              <AnimatedInput
                label="مكان الازدياد"
                register={register("birth_place")}
                error={errors.birth_place}
                icon={<MapPin size={18} />}
                shakeTrigger={shakeCount}
                placeholder="سطيف"
                autoComplete="address-level2"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <AnimatedSelect label="الجنس" register={register("gender")} error={errors.gender} shakeTrigger={shakeCount}>
                <option value="">اختر الجنس</option>
                <option value="ذكر">ذكر</option>
                <option value="أنثى">أنثى</option>
              </AnimatedSelect>

              <AnimatedSelect label="الحالة الاجتماعية" register={register("social_status")} error={errors.social_status} shakeTrigger={shakeCount}>
                <option value="">اختر</option>
                {isFemale ? (
                  <>
                    <option value="متزوجة">متزوجة</option>
                    <option value="غير متزوجة">غير متزوجة</option>
                  </>
                ) : (
                  <>
                    <option value="متزوج">متزوج</option>
                    <option value="غير متزوج">غير متزوج</option>
                  </>
                )}
              </AnimatedSelect>
            </div>

            <AnimatedInput
              label="عنوان الإقامة الحالي"
              register={register("current_address")}
              error={errors.current_address}
              icon={<MapPin size={18} />}
              shakeTrigger={shakeCount}
              placeholder="الحي والبلدية والولاية"
              autoComplete="street-address"
            />

            <div className="grid sm:grid-cols-2 gap-5">
              <AnimatedInput
                label="رقم الهاتف (مربوط بتليغرام)"
                register={register("phone")}
                error={(touchedFields.phone || isSubmitted) ? errors.phone : undefined}
                icon={<Phone size={18} />}
                shakeTrigger={shakeCount}
                placeholder="06XXXXXXXX"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
              />
              <AnimatedInput
                label="البريد الإلكتروني"
                type="email"
                register={register("email")}
                error={(touchedFields.email || isSubmitted) ? errors.email : undefined}
                icon={<Mail size={18} />}
                shakeTrigger={shakeCount}
                placeholder="example@mail.com"
                autoComplete="email"
              />
              {/* Password for student portal */}
              <div>
                <label className="block text-sm font-bold text-neutral-700 mb-1.5">كلمة المرور لبوابة الطالب</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      if (e.target.value.length >= 6) setPasswordError('');
                    }}
                    minLength={6}
                    placeholder="6 أحرف على الأقل"
                    className={`w-full border-2 rounded-2xl px-4 py-3 text-sm font-medium focus:outline-none transition pl-10 ${passwordError ? 'border-red-400 focus:border-red-400' : 'border-neutral-200 focus:border-purple'}`}
                    required
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600">
                    {showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}
                  </button>
                </div>
                <p className="text-xs text-neutral-400 mt-1 font-medium">ستستخدمها لاحقًا للدخول إلى بوابة الطالب ومتابعة حالة تسجيلك</p>
                {passwordError && (
                  <p className="text-red-500 text-xs font-bold mt-1 pr-2 leading-relaxed">{passwordError}</p>
                )}
              </div>

              {/* Interview date – animated */}
              <div>
                <label className="block text-sm font-bold text-neutral-700 mb-1.5">
                  <span className="text-red-500 ml-1">*</span>
                  اختر موعد المقابلة
                </label>
                <motion.div
                  animate={interviewTimeError ? { x: [0, -6, 6, -6, 6, 0] } : { x: 0 }}
                  transition={{ duration: 0.4 }}
                  className="flex gap-2"
                >
                  <input
                    type="date"
                    value={interviewDatePart}
                    onChange={e => setInterviewDatePart(e.target.value)}
                    min={interviewMin}
                    max={interviewMax}
                    className={`flex-1 border-2 rounded-2xl px-4 py-3 text-sm font-medium focus:outline-none transition ${interviewTimeError ? 'border-red-400 focus:border-red-400' : slotConfirmed ? 'border-emerald-400 focus:border-emerald-500' : 'border-neutral-200 focus:border-purple'}`}
                    required
                  />
                  {!dayFull && (
                    <select
                      value={interviewHour}
                      onChange={e => setInterviewHour(e.target.value === '' ? '' : Number(e.target.value))}
                      className={`border-2 rounded-2xl px-3 py-3 text-sm font-medium focus:outline-none transition bg-white ${interviewTimeError ? 'border-red-400' : slotConfirmed ? 'border-emerald-400' : 'border-neutral-200 focus:border-purple'}`}
                      required
                    >
                      <option value="">-- الساعة --</option>
                      {VALID_HOURS.filter(h => (slotCounts[h] ?? 0) < slotMax).map(h => (
                        <option key={h} value={h}>{slotLabel(h)}</option>
                      ))}
                    </select>
                  )}
                </motion.div>

                {/* Valid slot confirmation – animated fade+slide */}
                <AnimatePresence>
                  {slotConfirmed && !interviewTimeError && (
                    <motion.p
                      key="slot-confirmed"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                      className="text-xs text-emerald-600 font-bold mt-1.5 flex items-center gap-1"
                    >
                      ✓ الفترة المختارة: {slotLabel(interviewHour as number)}
                    </motion.p>
                  )}
                </AnimatePresence>

                {/* Error message */}
                <AnimatePresence>
                  {interviewTimeError && (
                    <motion.p
                      key="slot-error"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="text-xs text-red-500 font-bold mt-1"
                    >
                      {interviewTimeError}
                    </motion.p>
                  )}
                </AnimatePresence>

                {/* Day full message */}
                <AnimatePresence>
                  {dayFull && (
                    <motion.div
                      key="day-full"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center gap-2 mt-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-bold"
                    >
                      <AlertTriangle size={16} />
                      هذا اليوم ممتلئ بالكامل، يرجى اختيار يوم آخر.
                    </motion.div>
                  )}
                </AnimatePresence>

                <p className="text-xs text-neutral-400 mt-1 font-medium">
                  فترة المقابلات: {interviewMin} — {interviewMax}
                </p>
              </div>
            </div>

            {/* Step 1 Continue Button */}
            {!isStep1Valid && (
              <div className="pt-4 border-t border-neutral-100 mt-6">
                <AnimatedButton
                  type="button"
                  onClick={handleStep1Continue}
                  className="w-full sm:w-auto sm:px-12 bg-purple hover:bg-purple-dark text-white font-black rounded-2xl shadow-xl shadow-purple/20 flex gap-2 items-center justify-center"
                >
                  <span>متابعة إلى القسم التالي</span>
                  <ChevronRight size={20} className="rotate-180" />
                </AnimatedButton>
              </div>
            )}
          </LockedSection>
        </div>

        {/* ── Step 2: المعلومات التعليمية والقرآنية ──────────── */}
        <div ref={sectionRefs.step2}>
          <LockedSection stepNumber={2} title="المعلومات التعليمية والقرآنية" isLocked={!isStep1Valid} isValid={false}>

            <div className="grid sm:grid-cols-2 gap-5">
              <AnimatedSelect label="المستوى الدراسي" register={register("education_level")} error={errors.education_level} shakeTrigger={shakeCount}>
                <option value="">اختر</option>
                <option value="الثالثة ثانوي">الثالثة ثانوي</option>
                <option value="تعليم جامعي">تعليم جامعي</option>
              </AnimatedSelect>

              <AnimatedSelect label="الحالة المهنية" register={register("professional_status")} error={errors.professional_status} shakeTrigger={shakeCount}>
                <option value="">اختر</option>
                {isFemale ? (
                  <>
                    <option value="موظفة">موظفة</option>
                    <option value="طالبة">طالبة</option>
                    <option value="متقاعدة">متقاعدة</option>
                    <option value="عاملة حرة">عاملة حرة</option>
                    <option value="بدون عمل">بدون عمل</option>
                  </>
                ) : (
                  <>
                    <option value="موظف">موظف</option>
                    <option value="طالب">طالب</option>
                    <option value="متقاعد">متقاعد</option>
                    <option value="عامل حر">عامل حر</option>
                    <option value="دون عمل">دون عمل</option>
                  </>
                )}
              </AnimatedSelect>
            </div>

            {/* Dynamic profession detail – animated */}
            <AnimatePresence>
              {needsProfessionDetail && (
                <motion.div
                  key="profession-detail"
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginTop: 0 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ duration: 0.28, ease: 'easeInOut' }}
                  style={{ overflow: 'hidden' }}
                >
                  <AnimatedInput
                    label={profDetailLabel}
                    register={register("profession_detail")}
                    error={errors.profession_detail}
                    icon={<GraduationCap size={18} />}
                    shakeTrigger={shakeCount}
                    placeholder={profDetailPlaceholder}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {selectedEducation === "تعليم جامعي" && (
              <AnimatedInput
                label="التخصص الجامعي (باللغة العربية)"
                register={register("university_major")}
                error={errors.university_major}
                icon={<GraduationCap size={18} />}
                shakeTrigger={shakeCount}
                placeholder="أذكر تخصصك بالتفصيل"
              />
            )}

            <AnimatedInput
              label="كم تحفظ من القرآن الكريم؟ (عدد الأحزاب)"
              type="number"
              register={register("quran_hizbs")}
              error={errors.quran_hizbs}
              shakeTrigger={shakeCount}
              placeholder="مثلاً: 4"
              inputMode="numeric"
            />

            <AnimatedSelect
              label="هل أنت مشارك في إحدى برامج المركز الثقافي الإسلامي؟"
              register={register("center_programs")}
              error={errors.center_programs}
              shakeTrigger={shakeCount}
            >
              <option value="">اختر</option>
              <option value="نعم">نعم</option>
              <option value="لا">لا</option>
            </AnimatedSelect>

            <AnimatedSelect
              label="هل شاركت في مقابلة الانتقاء لبرنامج اليوم الواحد في الدفعات السابقة؟"
              register={register("previous_batches")}
              error={errors.previous_batches}
              shakeTrigger={shakeCount}
            >
              <option value="">اختر</option>
              <option value="نعم">نعم</option>
              <option value="لا">لا</option>
            </AnimatedSelect>

            <AnimatedSelect
              label="هل أنت عضو ناشط في إحدى المؤسسات؟"
              register={register("active_member")}
              error={errors.active_member}
              shakeTrigger={shakeCount}
            >
              <option value="">اختر</option>
              <option value="نعم">نعم</option>
              <option value="لا">لا</option>
            </AnimatedSelect>

            <AnimatedSelect
              label="هل تحفظ شيئًا من المتون أو المنظومات العلمية؟"
              register={register("memorized_texts")}
              error={errors.memorized_texts}
              shakeTrigger={shakeCount}
            >
              <option value="">اختر</option>
              <option value="نعم">نعم</option>
              <option value="لا">لا</option>
            </AnimatedSelect>

            {/* Final Submit Button */}
            <div className="pt-4 border-t border-neutral-100 mt-6">
              <AnimatedButton
                type="button"
                loading={loading}
                onClick={handleSubmitForm}
                className="w-full sm:w-auto sm:px-12 bg-gold hover:bg-gold-dark text-white font-black rounded-2xl shadow-xl shadow-gold/20 flex gap-2 items-center justify-center"
              >
                <Upload size={20} />
                <span>إرسال طلب التسجيل</span>
              </AnimatedButton>
              {error === '__redirect_login__' ? (
                <div className="mt-3 bg-amber-50 border border-amber-300 rounded-2xl p-4 text-center">
                  <p className="text-amber-800 font-black text-sm mb-2">هذا البريد الإلكتروني مسجّل مسبقاً.</p>
                  <p className="text-amber-700 text-xs mb-3">يرجى تسجيل الدخول من فضاء الطالب لمتابعة تسجيلاتك أو الانضمام إلى برنامج جديد.</p>
                  <a href="/student/login"
                    className="inline-flex items-center gap-2 bg-amber-600 text-white px-5 py-2 rounded-xl font-black text-sm hover:bg-amber-700 transition">
                    الدخول إلى فضاء الطالب
                  </a>
                </div>
              ) : error && (
                <p className="text-red-500 text-sm font-bold mt-3 text-center">{error}</p>
              )}
            </div>
          </LockedSection>
        </div>
      </div>

      {/* ── Floating Guided Warning ─────────────────────────── */}
      <AnimatePresence>
        {showFloatingHelper && (
          <motion.div
            initial={{ opacity: 0, y: 80, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 350, damping: 28 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[999] bg-amber-50/95 border border-amber-200/70 shadow-2xl backdrop-blur-md px-5 py-3 rounded-2xl flex items-center gap-3 w-[calc(100%-2rem)] max-w-md text-amber-800"
            dir="rtl"
          >
            <AlertTriangle className="text-amber-500 shrink-0" size={18} />
            <span className="font-bold text-xs sm:text-sm">{floatingMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── LockedSection ─────────────────────────────────────────── */
interface LockedSectionProps {
  stepNumber: number;
  title: string;
  isLocked: boolean;
  isValid: boolean;
  children: React.ReactNode;
}

const LockedSection: React.FC<LockedSectionProps> = ({ stepNumber, title, isLocked, isValid, children }) => (
  <motion.div
    initial={false}
    animate={{
      opacity: isLocked ? 0.35 : 1,
      filter: isLocked ? "blur(1.5px)" : "blur(0px)",
      borderColor: isValid ? "#10b981" : isLocked ? "#f3f4f6" : "#c084fc",
      boxShadow: isValid
        ? "0 10px 30px -10px rgba(16,185,129,0.15)"
        : isLocked ? "none"
        : "0 20px 40px -15px rgba(147,51,234,0.08)",
    }}
    transition={{ duration: 0.4, ease: "easeInOut" }}
    className={`bg-white rounded-3xl p-5 sm:p-8 border-2 transition-all relative ${isLocked ? "pointer-events-none select-none" : ""}`}
  >
    {isLocked && <div className="absolute inset-0 bg-neutral-50/5 z-20 cursor-not-allowed rounded-3xl" />}

    <div className="flex items-center gap-3 mb-7">
      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-colors ${
        isValid ? "bg-emerald-500 text-white" : isLocked ? "bg-neutral-200 text-neutral-400" : "bg-purple text-white"
      }`}>
        {isValid ? <CheckCircle2 size={16} /> : stepNumber}
      </div>
      <h2 className="text-base sm:text-lg font-black text-neutral-800 border-r-4 border-gold pr-3 leading-snug">
        {title}
      </h2>
    </div>

    <div className="space-y-5">{children}</div>
  </motion.div>
);
