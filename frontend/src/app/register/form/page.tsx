"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  User, Mail, Phone, Calendar, MapPin, GraduationCap,
  Upload, ShieldCheck, CheckCircle2, AlertTriangle, ChevronRight
} from "lucide-react";
import institutionLogo from "@/images/institution_logo.png";
import { AnimatedInput, AnimatedSelect, AnimatedCheckbox, AnimatedButton } from "@/components/AnimatedFormControls";
import { useToast } from "@/components/Toast";
import { apiClient, translateErrorMessage } from "@/lib/api";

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
    return age >= 19 && age <= 40;
  }, "يجب أن يكون العمر بين 19 و 40 سنة"),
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
  center_programs: z.array(z.string()).min(1, "يرجى اختيار خيار واحد على الأقل"),
  previous_batches: z.array(z.string()).min(1, "يرجى تحديد مشاركتك السابقة"),
}).refine((data) => {
  if (data.education_level === "تعليم جامعي" && !data.university_major) return false;
  return true;
}, { message: "يرجى ذكر التخصص الجامعي باللغة العربية", path: ["university_major"] });

type FormData = z.infer<typeof formSchema>;

export default function GuidedRegistrationPage() {
  // Step 1 = personal info, Step 2 = education/quran, Step 3 = OTP
  // Terms were already accepted on /register/terms — no duplicate here
  const [activeStep, setActiveStep] = useState(1);
  const [isStep1Valid, setIsStep1Valid] = useState(false);
  const [isStep2Valid, setIsStep2Valid] = useState(false);
  const [isStep3Unlocked, setIsStep3Unlocked] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(60);
  const [shakeCount, setShakeCount] = useState(0);

  const [floatingMessage, setFloatingMessage] = useState<string | null>(null);
  const [showFloatingHelper, setShowFloatingHelper] = useState(false);
  const helperTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const router = useRouter();
  const toast = useToast();

  const sectionRefs = {
    step1: useRef<HTMLDivElement>(null),
    step2: useRef<HTMLDivElement>(null),
    step3: useRef<HTMLDivElement>(null),
  };

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    setValue,
    formState: { errors, touchedFields, isSubmitted },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    reValidateMode: "onBlur",
    defaultValues: { center_programs: [], previous_batches: [] }
  });

  const selectedGender = watch("gender");
  const selectedEducation = watch("education_level");
  const selectedPrograms = watch("center_programs") || [];
  const selectedBatches = watch("previous_batches") || [];
  const emailValue = watch("email");

  const step1Fields = ["full_name", "birth_date", "birth_place", "gender", "social_status", "current_address", "phone", "email"];
  const step2Fields = ["education_level", "university_major", "professional_status", "quran_hizbs", "center_programs", "previous_batches"];

  const step1Values = watch(step1Fields as any);
  const step2Values = watch(step2Fields as any);

  const triggerScrollWarning = (message: string) => {
    setFloatingMessage(message);
    setShowFloatingHelper(true);
    if (helperTimeoutRef.current) clearTimeout(helperTimeoutRef.current);
    helperTimeoutRef.current = setTimeout(() => setShowFloatingHelper(false), 3000);
  };

  // Use stringified values to avoid infinite re-renders since watch() returns a new array reference every render
  const step1ValuesString = JSON.stringify(step1Values);
  const step2ValuesString = JSON.stringify(step2Values);

  // Step validation state is now managed manually via Continue buttons to prevent aggressive auto-advancement
  const handleStep1Continue = async () => {
    const valid = await trigger(step1Fields as any);
    if (valid) {
      setIsStep1Valid(true);
      setActiveStep(2);
      setTimeout(() => sectionRefs.step2.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } else {
      setShakeCount(c => c + 1);
      // Auto-scroll to first error in Step 1
      const firstErrorElement = document.querySelector('[aria-invalid="true"]');
      if (firstErrorElement) {
        firstErrorElement.scrollIntoView({ behavior: "smooth", block: "center" });
        (firstErrorElement as HTMLElement).focus({ preventScroll: true });
      }
    }
  };

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (otpCooldown > 0 && isStep3Unlocked) {
      timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [otpCooldown, isStep3Unlocked]);



  const handleProgramChange = (val: string) => {
    if (val === "غير منتسب لهذه البرامج") {
      setValue("center_programs", ["غير منتسب لهذه البرامج"]);
    } else {
      const current = selectedPrograms.filter(p => p !== "غير منتسب لهذه البرامج");
      setValue("center_programs", current.includes(val) ? current.filter(p => p !== val) : [...current, val]);
    }
  };

  const handleBatchChange = (val: string) => {
    if (val === "لم أشارك") {
      setValue("previous_batches", ["لم أشارك"]);
    } else {
      const current = selectedBatches.filter(p => p !== "لم أشارك");
      setValue("previous_batches", current.includes(val) ? current.filter(p => p !== val) : [...current, val]);
    }
  };

  const handleRegisterConfirm = async (e: React.MouseEvent) => {
    e.preventDefault();
    const isValid = await trigger();
    if (!isValid) {
      toast.error("يرجى تصحيح كافة الأخطاء الموضحة باللون الأحمر.");
      setShakeCount(prev => prev + 1);
      // Auto-scroll to first error
      const firstErrorElement = document.querySelector('[aria-invalid="true"]');
      if (firstErrorElement) {
        firstErrorElement.scrollIntoView({ behavior: "smooth", block: "center" });
        (firstErrorElement as HTMLElement).focus({ preventScroll: true });
      }
      return;
    }
    setLoading(true);
    setError(null);
    const values = watch();
    try {
      await apiClient.post("/api/students/register/", values);
      setIsStep3Unlocked(true);
      setActiveStep(3);
      toast.success("تم حفظ بياناتك بنجاح! تم إرسال رمز التفعيل.");
      setTimeout(() => {
        sectionRefs.step3.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        otpRefs.current[0]?.focus();
      }, 500);
    } catch (err: any) {
      const friendlyMsg = translateErrorMessage(err);
      setError(friendlyMsg);
      toast.error(friendlyMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleOTPVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join("");
    if (code.length < 6) return;
    setOtpLoading(true);
    try {
      const response = await apiClient.post("/api/auth/verify-otp", { email: emailValue, otp: code });
      toast.success("تم تفعيل حسابك وتأكيد التسجيل بنجاح!");
      localStorage.setItem("candidate_code", response.data.candidate_code);
      localStorage.setItem("pdf_url", response.data.pdf_url);
      router.push("/register/success");
    } catch (err: any) {
      const friendlyMsg = translateErrorMessage(err);
      toast.error(friendlyMsg);
      setShakeCount(prev => prev + 1);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleOTPResend = async () => {
    if (otpCooldown > 0) return;
    setOtpCooldown(60);
    try {
      await apiClient.post("/api/auth/send-otp", { email: emailValue });
      toast.success("تم إعادة إرسال رمز التفعيل بنجاح.");
    } catch (err: any) {
      toast.error(translateErrorMessage(err));
      setOtpCooldown(0);
    }
  };

  const handleOTPChange = (index: number, value: string) => {
    if (value.length > 1 || !/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value !== "" && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOTPKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && index > 0 && otp[index] === "") {
      const newOtp = [...otp];
      newOtp[index - 1] = "";
      setOtp(newOtp);
      otpRefs.current[index - 1]?.focus();
    }
  };

  const steps = [
    { step: 1, label: "الشخصية", done: isStep1Valid },
    { step: 2, label: "الدراسة", done: isStep2Valid },
    { step: 3, label: "التفعيل", done: isStep3Unlocked && otp.join("").length === 6 },
  ];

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
                  const refs = [sectionRefs.step1, sectionRefs.step2, sectionRefs.step3];
                  const canClick =
                    item.step === 1 ||
                    (item.step === 2 && isStep1Valid) ||
                    (item.step === 3 && isStep3Unlocked);
                  if (canClick) refs[item.step - 1]?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  else triggerScrollWarning("يرجى إكمال الأقسام السابقة بنجاح أولاً.");
                }}
                className="flex items-center gap-1.5 sm:gap-2 focus:outline-none group"
                aria-label={`الانتقال إلى ${item.label}`}
              >
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-black transition-all shrink-0 ${
                  item.done ? "bg-emerald-500 text-white" :
                  activeStep === item.step ? "bg-purple text-white ring-4 ring-purple/10" :
                  "bg-neutral-100 text-neutral-400 border border-neutral-200"
                }`}>
                  {item.done ? <CheckCircle2 size={14} /> : item.step}
                </div>
                <span className={`text-[10px] sm:text-xs font-bold hidden sm:inline transition-colors ${
                  activeStep === item.step ? "text-purple" : "text-neutral-400"
                }`}>{item.label}</span>
              </button>
              {i < steps.length - 1 && (
                <div className={`h-px w-4 sm:w-8 transition-colors ${isStep1Valid && i === 0 ? "bg-emerald-400" : isStep2Valid && i === 1 ? "bg-emerald-400" : "bg-neutral-200"}`} />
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
              <AnimatedSelect
                label="الجنس"
                register={register("gender")}
                error={errors.gender}
                shakeTrigger={shakeCount}
              >
                <option value="">اختر الجنس</option>
                <option value="ذكر">ذكر</option>
                <option value="أنثى">أنثى</option>
              </AnimatedSelect>

              <AnimatedSelect
                label="الحالة الاجتماعية"
                register={register("social_status")}
                error={errors.social_status}
                shakeTrigger={shakeCount}
              >
                <option value="">اختر</option>
                {selectedGender === "أنثى" ? (
                  <>
                    <option value="عزباء">عزباء</option>
                    <option value="متزوجة">متزوجة</option>
                    <option value="مطلقة">مطلقة</option>
                    <option value="أرملة">أرملة</option>
                  </>
                ) : (
                  <>
                    <option value="أعزب">أعزب</option>
                    <option value="متزوج">متزوج</option>
                    <option value="مطلق">مطلق</option>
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
          <LockedSection stepNumber={2} title="المعلومات التعليمية والقرآنية" isLocked={!isStep1Valid} isValid={isStep2Valid}>

            <div className="grid sm:grid-cols-2 gap-5">
              <AnimatedSelect
                label="المستوى الدراسي"
                register={register("education_level")}
                error={errors.education_level}
                shakeTrigger={shakeCount}
              >
                <option value="">اختر</option>
                <option value="الثالثة ثانوي">الثالثة ثانوي</option>
                <option value="تعليم جامعي">تعليم جامعي</option>
              </AnimatedSelect>

              <AnimatedSelect
                label="الحالة المهنية"
                register={register("professional_status")}
                error={errors.professional_status}
                shakeTrigger={shakeCount}
              >
                <option value="">اختر</option>
                {selectedGender === "أنثى" ? (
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

            {/* Programs */}
            <fieldset>
              <legend className="text-sm font-bold text-neutral-600 mb-3 leading-relaxed">
                هل أنت مشارك في إحدى برامج المركز الثقافي الإسلامي؟ (يمكن اختيار عدة خيارات)
              </legend>
              <div className="grid gap-2.5">
                {["المدرسة القرآنية", "الدورات العلمية", "أكاديمية المعارف المقدسية", "النادي الصحي وتين", "غير منتسب لهذه البرامج"].map((prog) => (
                  <AnimatedCheckbox
                    key={prog}
                    checked={selectedPrograms.includes(prog)}
                    onChange={() => handleProgramChange(prog)}
                    label={prog}
                  />
                ))}
              </div>
              {errors.center_programs && (
                <p className="text-red-500 text-xs font-bold mt-2 pr-1">{errors.center_programs.message}</p>
              )}
            </fieldset>

            {/* Previous batches */}
            <fieldset>
              <legend className="text-sm font-bold text-neutral-600 mb-3 leading-relaxed">
                هل شاركت في مقابلة الانتقاء لبرنامج اليوم الواحد في الدفعات السابقة؟
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {["الدفعة 1", "الدفعة 2", "الدفعة 3", "الدفعة 4", "لم أشارك"].map((batch) => (
                  <AnimatedCheckbox
                    key={batch}
                    checked={selectedBatches.includes(batch)}
                    onChange={() => handleBatchChange(batch)}
                    label={batch}
                  />
                ))}
              </div>
              {errors.previous_batches && (
                <p className="text-red-500 text-xs font-bold mt-2 pr-1">{errors.previous_batches.message}</p>
              )}
            </fieldset>

            {/* Confirm button */}
            {!isStep3Unlocked && (
              <div className="pt-4 border-t border-neutral-100 mt-6">
                <AnimatedButton
                  type="button"
                  loading={loading}
                  onClick={handleRegisterConfirm}
                  className="w-full sm:w-auto sm:px-12 bg-gold hover:bg-gold-dark text-white font-black rounded-2xl shadow-xl shadow-gold/20 flex gap-2 items-center justify-center"
                >
                  <Upload size={20} />
                  <span>تأكيد البيانات وإرسال رمز التفعيل</span>
                </AnimatedButton>
                {error && (
                  <p className="text-red-500 text-sm font-bold mt-3 text-center">{error}</p>
                )}
              </div>
            )}
          </LockedSection>
        </div>

        {/* ── Step 3: تفعيل الحساب ───────────────────────────── */}
        <div ref={sectionRefs.step3}>
          <LockedSection stepNumber={3} title="تفعيل وتأكيد حساب المترشح" isLocked={!isStep3Unlocked} isValid={isStep3Unlocked && otp.join("").length === 6}>
            <form onSubmit={handleOTPVerify} className="space-y-6 max-w-sm mx-auto py-2">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 bg-purple/10 rounded-2xl flex items-center justify-center mx-auto text-purple mb-3">
                  <ShieldCheck size={28} />
                </div>
                <h3 className="text-base font-black text-neutral-800">أدخل رمز التفعيل</h3>
                <p className="text-neutral-500 text-xs leading-relaxed font-medium">
                  أُرسل رمز مكوّن من 6 أرقام إلى بريدك الإلكتروني
                  <br />
                  <span className="font-bold text-purple tracking-wide" dir="ltr">{emailValue}</span>
                </p>
              </div>

              <motion.div
                animate={error ? "shake" : "idle"}
                variants={{ shake: { x: [0, -8, 8, -8, 8, 0], transition: { duration: 0.4 } } }}
                className="flex gap-2 justify-center my-6"
                dir="ltr"
              >
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    id={`otp-${index}`}
                    name={`otp-${index}`}
                    ref={(el) => { otpRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOTPChange(index, e.target.value)}
                    onKeyDown={(e) => handleOTPKeyDown(index, e)}
                    aria-label={`الرقم ${index + 1} من رمز التفعيل`}
                    className="w-10 h-13 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-black bg-neutral-50 border-2 border-neutral-200 focus:border-purple focus:ring-4 focus:ring-purple/10 rounded-xl focus:outline-none focus:bg-white transition-all"
                  />
                ))}
              </motion.div>

              <AnimatedButton
                type="submit"
                loading={otpLoading}
                disabled={otp.join("").length < 6}
                className="w-full bg-purple hover:bg-purple-dark text-white font-black"
              >
                تحقق وتأكيد التسجيل
              </AnimatedButton>

              <div className="text-center">
                <p className="text-xs text-neutral-500 font-medium">
                  لم يصلك الرمز؟{" "}
                  <button
                    type="button"
                    onClick={handleOTPResend}
                    disabled={otpCooldown > 0}
                    className={`font-black transition-colors ${otpCooldown > 0 ? "text-neutral-400 cursor-not-allowed" : "text-purple hover:underline"}`}
                  >
                    إعادة الإرسال {otpCooldown > 0 && `(${otpCooldown}ث)`}
                  </button>
                </p>
              </div>
            </form>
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

    <div className="flex items-center justify-between gap-3 mb-7">
      <div className="flex items-center gap-3 min-w-0">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-colors ${
          isValid ? "bg-emerald-500 text-white" : isLocked ? "bg-neutral-200 text-neutral-400" : "bg-purple text-white"
        }`}>
          {isValid ? <CheckCircle2 size={16} /> : stepNumber}
        </div>
        <h2 className="text-base sm:text-lg font-black text-neutral-800 border-r-4 border-gold pr-3 leading-snug truncate">
          {title}
        </h2>
      </div>

      {isValid && (
        <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-xs font-bold border border-emerald-100 flex items-center gap-1.5 shrink-0">
          <SuccessCheckmark />
          <span>مكتمل</span>
        </div>
      )}
    </div>

    <div className="space-y-5">{children}</div>
  </motion.div>
);

/* ── Animated checkmark SVG ────────────────────────────────── */
const SuccessCheckmark = () => (
  <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <motion.path
      strokeLinecap="round" strokeLinejoin="round" strokeWidth={3}
      initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
      transition={{ duration: 0.4, ease: "easeInOut" }}
      d="M5 13l4 4L19 7"
    />
  </svg>
);
