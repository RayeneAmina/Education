"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { User, Mail, Phone, Calendar, MapPin, GraduationCap, Upload, ShieldCheck, CheckCircle2, Info, AlertTriangle } from "lucide-react";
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
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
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
  if (data.education_level === "تعليم جامعي" && !data.university_major) {
    return false;
  }
  return true;
}, {
  message: "يرجى ذكر التخصص الجامعي باللغة العربية",
  path: ["university_major"],
});

type FormData = z.infer<typeof formSchema>;

export default function GuidedRegistrationPage() {
  const [activeStep, setActiveStep] = useState(1);
  const [isTermsAccepted, setIsTermsAccepted] = useState(false);
  const [isStep2Valid, setIsStep2Valid] = useState(false);
  const [isStep3Valid, setIsStep3Valid] = useState(false);
  const [isStep4Unlocked, setIsStep4Unlocked] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // OTP Verification States
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(60);
  const [shakeCount, setShakeCount] = useState(0);

  // Floating helper alert state
  const [floatingMessage, setFloatingMessage] = useState<string | null>(null);
  const [showFloatingHelper, setShowFloatingHelper] = useState(false);
  const helperTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const router = useRouter();
  const toast = useToast();

  const sectionRefs = {
    step1: useRef<HTMLDivElement>(null),
    step2: useRef<HTMLDivElement>(null),
    step3: useRef<HTMLDivElement>(null),
    step4: useRef<HTMLDivElement>(null),
  };

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "all",
    defaultValues: {
      center_programs: [],
      previous_batches: [],
    }
  });

  const selectedGender = watch("gender");
  const selectedEducation = watch("education_level");
  const selectedPrograms = watch("center_programs") || [];
  const selectedBatches = watch("previous_batches") || [];
  const emailValue = watch("email");

  const step2Fields = ["full_name", "birth_date", "birth_place", "gender", "social_status", "current_address", "phone", "email"];
  const step3Fields = ["education_level", "university_major", "professional_status", "quran_hizbs", "center_programs", "previous_batches"];

  const step2Values = watch(step2Fields as any);
  const step3Values = watch(step3Fields as any);

  // Trigger floating alert message smoothly
  const triggerScrollWarning = (message: string) => {
    setFloatingMessage(message);
    setShowFloatingHelper(true);
    if (helperTimeoutRef.current) clearTimeout(helperTimeoutRef.current);
    helperTimeoutRef.current = setTimeout(() => {
      setShowFloatingHelper(false);
    }, 3000);
  };

  // Real-time silented Step 2 Validations
  useEffect(() => {
    const validateStep2 = async () => {
      const valid = await trigger(step2Fields as any, { shouldFocus: false });
      setIsStep2Valid(valid);
      
      // Dynamic progression: auto-unlock and scroll down if currently on step 1
      if (valid && activeStep === 1 && isTermsAccepted) {
        setActiveStep(2);
        setTimeout(() => {
          sectionRefs.step3.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 300);
      }
    };
    validateStep2();
  }, [step2Values, trigger]);

  // Real-time silented Step 3 Validations
  useEffect(() => {
    const validateStep3 = async () => {
      const valid = await trigger(step3Fields as any, { shouldFocus: false });
      setIsStep3Valid(valid);
    };
    validateStep3();
  }, [step3Values, trigger]);

  // Countdown timer for OTP resend option
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (otpCooldown > 0 && isStep4Unlocked) {
      timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [otpCooldown, isStep4Unlocked]);

  // Prevent scroll past the locked steps
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;

      if (!isTermsAccepted && sectionRefs.step2.current) {
        const rect = sectionRefs.step2.current.getBoundingClientRect();
        if (rect.top < window.innerHeight - 150) {
          window.scrollTo({ top: 0, behavior: "smooth" });
          triggerScrollWarning("يرجى قراءة الشروط والموافقة عليها للمتابعة أولاً.");
        }
      } else if (isTermsAccepted && !isStep2Valid && sectionRefs.step3.current) {
        const rect = sectionRefs.step3.current.getBoundingClientRect();
        if (rect.top < window.innerHeight - 150) {
          sectionRefs.step2.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          triggerScrollWarning("يرجى إكمال المعلومات الشخصية المطلوبة بشكل صحيح.");
        }
      } else if (isStep2Valid && !isStep3Valid && sectionRefs.step4.current) {
        const rect = sectionRefs.step4.current.getBoundingClientRect();
        if (rect.top < window.innerHeight - 150) {
          sectionRefs.step3.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          triggerScrollWarning("يرجى تحديد تفاصيل البرامج والمشاركات أولاً.");
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isTermsAccepted, isStep2Valid, isStep3Valid]);

  const handleTermsAccept = (checked: boolean) => {
    setIsTermsAccepted(checked);
    if (checked) {
      setActiveStep(2);
      toast.success("تم قبول الشروط! تم فتح قسم المعلومات الشخصية.");
      setTimeout(() => {
        sectionRefs.step2.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    } else {
      setActiveStep(1);
    }
  };

  const handleProgramChange = (val: string) => {
    if (val === "غير منتسب لهذه البرامج") {
      setValue("center_programs", ["غير منتسب لهذه البرامج"]);
    } else {
      const current = selectedPrograms.filter(p => p !== "غير منتسب لهذه البرامج");
      if (current.includes(val)) {
        setValue("center_programs", current.filter(p => p !== val));
      } else {
        setValue("center_programs", [...current, val]);
      }
    }
  };

  const handleBatchChange = (val: string) => {
    if (val === "لم أشارك") {
      setValue("previous_batches", ["لم أشارك"]);
    } else {
      const current = selectedBatches.filter(p => p !== "لم أشارك");
      if (current.includes(val)) {
        setValue("previous_batches", current.filter(p => p !== val));
      } else {
        setValue("previous_batches", [...current, val]);
      }
    }
  };

  // Submit and register candidate (Step 3 to 4 transition)
  const handleRegisterConfirm = async (e: React.MouseEvent) => {
    e.preventDefault();
    const isValid = await trigger();
    if (!isValid) {
      toast.error("يرجى تصحيح كافة الأخطاء الموضحة باللون الأحمر.");
      setShakeCount(prev => prev + 1);
      return;
    }

    setLoading(true);
    setError(null);

    const values = watch();

    try {
      await apiClient.post("/api/students/register/", values);
      setIsStep4Unlocked(true);
      setActiveStep(4);
      toast.success("تم حفظ بياناتك بنجاح! تم إرسال رمز التفعيل.");
      setTimeout(() => {
        sectionRefs.step4.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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

  // OTP Verification Submit Handler
  const handleOTPVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join("");
    if (code.length < 6) return;

    setOtpLoading(true);
    try {
      const response = await apiClient.post("/api/auth/verify-otp", {
        email: emailValue,
        otp: code
      });
      toast.success("تم تفعيل حسابك وتأكيد التسجيل بنجاح!");
      
      // Save data locally and redirect to success
      localStorage.setItem("candidate_code", response.data.candidate_code);
      localStorage.setItem("pdf_url", response.data.pdf_url);
      router.push("/register/success");
    } catch (err: any) {
      const friendlyMsg = translateErrorMessage(err);
      toast.error(friendlyMsg);
      setShakeCount(prev => prev + 1);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 50);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleOTPResend = async () => {
    if (otpCooldown > 0) return;
    setOtpCooldown(60);
    try {
      await apiClient.post("/api/auth/send-otp", { email: emailValue });
      toast.success("تم إعادة إرسال رمز التفعيل بنجاح. يرجى مراجعة بريدك الإلكتروني.");
    } catch (err: any) {
      const friendlyMsg = translateErrorMessage(err);
      toast.error(friendlyMsg);
      setOtpCooldown(0);
    }
  };

  const handleOTPChange = (index: number, value: string) => {
    if (value.length > 1) return;
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value !== "" && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOTPKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && index > 0 && otp[index] === "") {
      const newOtp = [...otp];
      newOtp[index - 1] = "";
      setOtp(newOtp);
      otpRefs.current[index - 1]?.focus();
    }
  };

  const terms = [
    "أن يكون عمر المترشح بين 19 و 40 سنة.",
    "أن يكون المستوى الدراسي للمترشح الثالثة ثانوي فما فوق.",
    "أن يكون المترشح حافظاً على الأقل أربعة (04) أحزاب من القرآن الكريم.",
    "ألا يكون المترشح قد فُصِل أو انسحَب من الدفعات السابقة للبرنامج.",
    "صحة جميع المعلومات والوثائق المقدمة في ملف التسجيل.",
    "احترام القوانين والأنظمة الداخلية المعمول بها في البرنامج.",
  ];

  return (
    <div className="min-h-screen bg-neutral-50 py-16 px-6 lg:px-20 islamic-pattern flex flex-col items-center">
      
      {/* Dynamic Sticky Onboarding Progress Navigation */}
      <div className="w-full max-w-4xl mb-12 sticky top-4 z-40 bg-white/95 backdrop-blur-md border border-neutral-100 p-6 rounded-3xl shadow-xl flex justify-between items-center" dir="rtl">
        <div className="flex items-center gap-3">
          <img src={institutionLogo.src} alt="المركز" className="h-10 w-auto" />
          <div>
            <h4 className="font-black text-purple text-sm lg:text-base leading-none">المركز الثقافي الإسلامي</h4>
            <span className="text-[10px] text-neutral-400 font-bold">ولاية سطيف - تسجيلات 2026</span>
          </div>
        </div>

        <div className="flex gap-4 items-center">
          {[
            { step: 1, label: "الشروط", done: isTermsAccepted },
            { step: 2, label: "الشخصية", done: isStep2Valid },
            { step: 3, label: "الدراسة", done: isStep3Valid },
            { step: 4, label: "التفعيل", done: isStep4Unlocked && otp.join("").length === 6 }
          ].map((item) => (
            <button
              key={item.step}
              onClick={() => {
                const targetRef = { 1: sectionRefs.step1, 2: sectionRefs.step2, 3: sectionRefs.step3, 4: sectionRefs.step4 }[item.step];
                const isClickable = item.step === 1 || 
                  (item.step === 2 && isTermsAccepted) || 
                  (item.step === 3 && isTermsAccepted && isStep2Valid) || 
                  (item.step === 4 && isStep4Unlocked);
                
                if (isClickable) {
                  targetRef?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                } else {
                  triggerScrollWarning("يرجى إكمال الأقسام السابقة بنجاح أولاً.");
                }
              }}
              className="flex items-center gap-2 group focus:outline-none"
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                item.done 
                  ? "bg-emerald-500 text-white" 
                  : activeStep === item.step 
                  ? "bg-purple text-white ring-4 ring-purple/10" 
                  : "bg-neutral-100 text-neutral-400 border border-neutral-200"
              }`}>
                {item.step}
              </div>
              <span className={`text-xs font-bold hidden md:inline transition-colors ${
                activeStep === item.step ? "text-purple" : "text-neutral-400"
              }`}>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-4xl w-full space-y-12">
        
        {/* Step 1: الشروط والأحكام */}
        <div ref={sectionRefs.step1}>
          <LockedSection 
            stepNumber={1}
            title="شروط التسجيل والالتزام"
            isLocked={false}
            isValid={isTermsAccepted}
          >
            <div className="space-y-4">
              {terms.map((term, idx) => (
                <div key={idx} className="flex gap-4 items-start bg-neutral-50 p-4 rounded-2xl border border-neutral-100/60">
                  <CheckCircle2 className="text-purple shrink-0 mt-0.5" size={18} />
                  <span className="text-neutral-700 font-bold text-xs lg:text-sm leading-relaxed">{term}</span>
                </div>
              ))}
            </div>

            <div className="flex items-start gap-3 p-6 bg-purple/5 rounded-2xl border border-purple/10 mt-6">
              <input 
                type="checkbox" 
                id="acceptTerms"
                checked={isTermsAccepted}
                onChange={(e) => handleTermsAccept(e.target.checked)}
                className="mt-1.5 w-5 h-5 accent-purple rounded cursor-pointer"
              />
              <label htmlFor="acceptTerms" className="text-neutral-900 font-black text-xs lg:text-sm cursor-pointer select-none leading-relaxed">
                أقر بأنني قرأت كافة شروط التسجيل المذكورة أعلاه، وأتعهد بصحة كافة البيانات التي سأدخلها.
              </label>
            </div>
          </LockedSection>
        </div>

        {/* Step 2: المعلومات الشخصية */}
        <div ref={sectionRefs.step2}>
          <LockedSection 
            stepNumber={2}
            title="المعلومات الشخصية للطلب"
            isLocked={!isTermsAccepted}
            isValid={isStep2Valid}
          >
            <AnimatedInput 
              label="الاسم واللقب الكامل (باللغة العربية)"
              register={register("full_name")}
              error={errors.full_name}
              icon={<User size={20} />}
              shakeTrigger={shakeCount}
              placeholder="محمد أحمد علي"
            />

            <div className="grid sm:grid-cols-2 gap-6">
              <AnimatedInput 
                label="تاريخ الازدياد"
                type="date"
                register={register("birth_date")}
                error={errors.birth_date}
                icon={<Calendar size={20} />}
                shakeTrigger={shakeCount}
              />

              <AnimatedInput 
                label="مكان الازدياد"
                register={register("birth_place")}
                error={errors.birth_place}
                icon={<MapPin size={20} />}
                shakeTrigger={shakeCount}
                placeholder="سطيف"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              <AnimatedSelect 
                label="الجنس"
                register={register("gender")}
                error={errors.gender}
                shakeTrigger={shakeCount}
              >
                <option value="">اختر</option>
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
              icon={<MapPin size={20} />}
              shakeTrigger={shakeCount}
              placeholder="العنوان الكامل للحي والبلدية"
            />

            <div className="grid sm:grid-cols-2 gap-6">
              <AnimatedInput 
                label="رقم الهاتف (مربوط بتليغرام)"
                register={register("phone")}
                error={errors.phone}
                icon={<Phone size={20} />}
                shakeTrigger={shakeCount}
                placeholder="06XXXXXXXX"
              />

              <AnimatedInput 
                label="البريد الإلكتروني"
                type="email"
                register={register("email")}
                error={errors.email}
                icon={<Mail size={20} />}
                shakeTrigger={shakeCount}
                placeholder="example@mail.com"
              />
            </div>
          </LockedSection>
        </div>

        {/* Step 3: المعلومات الدراسية والارتباط */}
        <div ref={sectionRefs.step3}>
          <LockedSection 
            stepNumber={3}
            title="المعلومات التعليمية والقرآنية والارتباط"
            isLocked={!isStep2Valid}
            isValid={isStep3Valid}
          >
            <AnimatedSelect 
              label="المستوى العلمي الدراسي"
              register={register("education_level")}
              error={errors.education_level}
              shakeTrigger={shakeCount}
            >
              <option value="">اختر</option>
              <option value="الثالثة ثانوي">الثالثة ثانوي</option>
              <option value="تعليم جامعي">تعليم جامعي</option>
            </AnimatedSelect>

            {selectedEducation === "تعليم جامعي" && (
              <AnimatedInput 
                label="التخصص الجامعي باللغة العربية"
                register={register("university_major")}
                error={errors.university_major}
                icon={<GraduationCap size={20} />}
                shakeTrigger={shakeCount}
                placeholder="أذكر تخصصك بالتفصيل"
              />
            )}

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

            <AnimatedInput 
              label="كم تحفظ من القرآن الكريم؟ (عدد الأحزاب)"
              type="number"
              register={register("quran_hizbs")}
              error={errors.quran_hizbs}
              shakeTrigger={shakeCount}
              placeholder="مثلاً: 4"
            />

            <div className="space-y-4">
              <label className="text-sm font-bold text-neutral-600 block">
                هل أنت مشارك في إحدى برامج المركز الثقافي الإسلامي الآتية؟ (يمكن اختيار عدة خيارات)
              </label>
              <div className="grid gap-3">
                {[
                  "المدرسة القرآنية",
                  "الدورات العلمية",
                  "أكاديمية المعارف المقدسية",
                  "النادي الصحي وتين",
                  "غير منتسب لهذه البرامج"
                ].map((prog) => (
                  <AnimatedCheckbox 
                    key={prog}
                    checked={selectedPrograms.includes(prog)}
                    onChange={() => handleProgramChange(prog)}
                    label={prog}
                  />
                ))}
              </div>
              {errors.center_programs && (
                <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.center_programs.message}</p>
              )}
            </div>

            <div className="space-y-4">
              <label className="text-sm font-bold text-neutral-600 block">
                هل شاركت في مقابلة الانتقاء لبرنامج اليوم الواحد في الدفعات السابقة؟
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  "الدفعة 1",
                  "الدفعة 2",
                  "الدفعة 3",
                  "الدفعة 4",
                  "لم أشارك"
                ].map((batch) => (
                  <AnimatedCheckbox 
                    key={batch}
                    checked={selectedBatches.includes(batch)}
                    onChange={() => handleBatchChange(batch)}
                    label={batch}
                  />
                ))}
              </div>
              {errors.previous_batches && (
                <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.previous_batches.message}</p>
              )}
            </div>

            {isStep3Valid && !isStep4Unlocked && (
              <div className="pt-6 border-t border-neutral-100 flex justify-end">
                <AnimatedButton
                  type="button"
                  loading={loading}
                  onClick={handleRegisterConfirm}
                  className="w-auto px-12 py-4 bg-gold hover:bg-gold-dark text-white font-black rounded-2xl shadow-xl shadow-gold/20 flex gap-2 items-center"
                >
                  <Upload size={22} />
                  <span>تأكيد البيانات وإرسال رمز التفعيل</span>
                </AnimatedButton>
              </div>
            )}
          </LockedSection>
        </div>

        {/* Step 4: تفعيل الحساب */}
        <div ref={sectionRefs.step4}>
          <LockedSection 
            stepNumber={4}
            title="تفعيل وتأكيد حساب المترشح"
            isLocked={!isStep4Unlocked}
            isValid={isStep4Unlocked && otp.join("").length === 6}
          >
            <form onSubmit={handleOTPVerify} className="space-y-6 max-w-md mx-auto py-4">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-purple/10 rounded-2xl flex items-center justify-center mx-auto text-purple mb-4">
                  <ShieldCheck size={32} />
                </div>
                <h3 className="text-lg font-black text-neutral-800">أدخل رمز التفعيل</h3>
                <p className="text-neutral-500 text-xs leading-relaxed font-bold">
                  أدخل الرمز المكون من 6 أرقام المرسل إلى بريدك الإلكتروني <br/>
                  <span className="font-bold text-purple tracking-wide" dir="ltr">{emailValue}</span>
                </p>
              </div>

              <motion.div 
                animate={error ? "shake" : "idle"}
                variants={{
                  shake: { x: [0, -8, 8, -8, 8, -4, 4, 0], transition: { duration: 0.4 } }
                }}
                className="flex gap-2 justify-center my-8" 
                dir="ltr"
              >
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => { otpRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOTPChange(index, e.target.value)}
                    onKeyDown={(e) => handleOTPKeyDown(index, e)}
                    className="w-12 h-14 text-center text-2xl font-black bg-neutral-50/70 border-2 border-neutral-200/80 focus:border-purple focus:ring-4 focus:ring-purple/10 rounded-xl focus:outline-none focus:bg-white transition-all"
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

              <div className="text-center mt-6">
                <p className="text-xs text-neutral-500 font-bold">
                  لم يصلك الرمز؟{" "}
                  <button 
                    type="button" 
                    onClick={handleOTPResend}
                    disabled={otpCooldown > 0}
                    className={`font-black transition-colors ${otpCooldown > 0 ? 'text-neutral-400 cursor-not-allowed' : 'text-purple hover:underline'}`}
                  >
                    إعادة الإرسال {otpCooldown > 0 && `(${otpCooldown} ثانية)`}
                  </button>
                </p>
              </div>
            </form>
          </LockedSection>
        </div>

      </div>

      {/* Floating Guided Warning Banner */}
      <AnimatePresence>
        {showFloatingHelper && (
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed bottom-8 z-[999] bg-amber-50/90 border border-amber-200/60 shadow-xl backdrop-blur-md px-6 py-4 rounded-2xl flex items-center gap-3 w-full max-w-md text-amber-800"
            dir="rtl"
          >
            <AlertTriangle className="text-amber-500 shrink-0" size={20} />
            <span className="font-black text-xs lg:text-sm">{floatingMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

// Reusable Locked Section Component
interface LockedSectionProps {
  stepNumber: number;
  title: string;
  isLocked: boolean;
  isValid: boolean;
  children: React.ReactNode;
}

const LockedSection: React.FC<LockedSectionProps> = ({ stepNumber, title, isLocked, isValid, children }) => {
  return (
    <motion.div
      initial={false}
      animate={{
        opacity: isLocked ? 0.35 : 1,
        filter: isLocked ? "blur(1.5px)" : "blur(0px)",
        borderColor: isValid ? "#10b981" : isLocked ? "#f3f4f6" : "#c084fc",
        boxShadow: isValid 
          ? "0 10px 30px -10px rgba(16, 185, 129, 0.15)" 
          : isLocked 
          ? "none" 
          : "0 20px 40px -15px rgba(147, 51, 234, 0.08)",
      }}
      transition={{ duration: 0.4, ease: "easeInOut" }}
      className={`bg-white rounded-3xl p-8 lg:p-12 border-2 transition-all relative ${
        isLocked ? "pointer-events-none select-none" : "pointer-events-auto"
      }`}
    >
      {/* Success Indicator Badge */}
      {isValid && (
        <div className="absolute top-6 left-6 bg-emerald-50 text-emerald-600 px-4 py-1.5 rounded-full text-xs font-bold border border-emerald-100 flex items-center gap-1.5 animate-bounce">
          <SuccessCheckmark />
          <span>مكتمل</span>
        </div>
      )}

      {/* Locked Overlay Screen */}
      {isLocked && (
        <div className="absolute inset-0 bg-neutral-50/5 z-20 cursor-not-allowed rounded-3xl" />
      )}

      <div className="flex items-center gap-4 mb-8">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-colors ${
          isValid ? "bg-emerald-500 text-white" : isLocked ? "bg-neutral-200 text-neutral-400" : "bg-purple text-white"
        }`}>
          {stepNumber}
        </div>
        <h2 className="text-xl font-black text-neutral-800 border-r-4 border-gold pr-4 leading-normal">{title}</h2>
      </div>

      <div className="space-y-6">
        {children}
      </div>
    </motion.div>
  );
};

// Reusable animated checkmark path
const SuccessCheckmark = () => (
  <svg className="w-4 h-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <motion.path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={3}
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.4, ease: "easeInOut" }}
      d="M5 13l4 4L19 7"
    />
  </svg>
);
