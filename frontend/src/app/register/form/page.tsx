"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import axios from "axios";
import { User, Mail, Phone, Calendar, MapPin, GraduationCap, ArrowRight, ArrowLeft, Loader2, Upload } from "lucide-react";
import institutionLogo from "@/images/institution_logo.png";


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
  message: "يرجى ذكر التخصص الجامعي",
  path: ["university_major"],
});

type FormData = z.infer<typeof formSchema>;


import OTPModal from "@/components/OTPModal";

export default function RegistrationForm() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOTPModalOpen, setIsOTPModalOpen] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const router = useRouter();

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      center_programs: [],
      previous_batches: [],
    }
  });

  const selectedGender = watch("gender");
  const selectedEducation = watch("education_level");
  const selectedPrograms = watch("center_programs") || [];
  const selectedBatches = watch("previous_batches") || [];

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


  const nextStep = async () => {
    let fields: any[] = [];
    if (step === 1) {
      fields = ["full_name", "birth_date", "birth_place", "gender", "social_status", "current_address", "phone", "email"];
    } else if (step === 2) {
      fields = ["education_level", "university_major", "professional_status", "quran_hizbs"];
    } else if (step === 3) {
      fields = ["center_programs", "previous_batches"];
    }
    
    const isValid = await trigger(fields);
    if (isValid) setStep(step + 1);
  };


  const prevStep = () => setStep(step - 1);

  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const checkEmailAvailability = async (email: string) => {
      if (!email || !email.includes('@')) return;
      setCheckingEmail(true);
      try {
          const response = await axios.post("http://localhost:8000/api/students/check-email/", { email });
          if (!response.data.available) {
              setEmailError(response.data.message);
          } else {
              setEmailError(null);
          }
      } catch {
          console.error("Error checking email");
      } finally {
          setCheckingEmail(false);
      }
  };

  const onSubmit = async (data: FormData) => {
    if (emailError) return;
    setLoading(true);
    setError(null);
    try {
        await axios.post("http://localhost:8000/api/students/register/", data);
        setRegisteredEmail(data.email);
        setIsOTPModalOpen(true);
    } catch {
        setError("حدث خطأ أثناء التسجيل. حاول مرة أخرى.");
    } finally {
        setLoading(false);
    }
  };

  const handleOTPSuccess = (candidateCode: string, pdfUrl: string) => {
      localStorage.setItem("candidate_code", candidateCode);
      localStorage.setItem("pdf_url", pdfUrl);
      router.push("/register/success");
  };

  return (
    <div className="min-h-screen bg-neutral-50 py-12 px-6 lg:px-20 islamic-pattern flex items-center justify-center">
      <div className="max-w-3xl w-full">
        {/* Progress Bar */}
        <div className="mb-12 flex justify-between items-center relative">
            <div className="absolute top-1/2 left-0 right-0 h-1 bg-neutral-200 -z-10 -translate-y-1/2 rounded-full" />
            {[1, 2, 3, 4].map((i) => (
                <div 
                    key={i}
                    className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg transition-all ${
                        step >= i ? "bg-purple text-white shadow-lg shadow-purple/20" : "bg-white text-neutral-400 border border-neutral-200"
                    }`}
                >
                    {i}
                </div>
            ))}
        </div>


        <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-neutral-100"
        >
            <div className="bg-purple p-8 text-white">
                <div className="flex items-center gap-4 mb-4">
                    <img src={institutionLogo.src} alt="Logo" className="h-12 w-auto brightness-0 invert" />
                    <h1 className="text-2xl font-black">المركز الثقافي الإسلامي لولاية سطيف</h1>
                </div>

                <p className="text-purple-light">طلب تسجيل جديد في برنامج اليوم الواحد</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="p-0 flex flex-col max-h-[70vh]">
                <div className="overflow-y-auto p-8 lg:p-12 space-y-8 custom-scrollbar">
                    {error && (
                        <div className="p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 text-sm font-bold flex gap-3 items-center">
                            <ArrowRight size={18} />
                            {error}
                        </div>
                    )}

                    <AnimatePresence mode="wait">
                        {step === 1 && (
                            <motion.div 
                                key="step1"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-6"
                            >
                                <h2 className="text-xl font-bold text-neutral-800 mb-8 border-r-4 border-gold pr-4">المعلومات الشخصية</h2>
                                
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-neutral-600">الاسم واللقب (باللغة العربية)</label>
                                    <div className="relative">
                                        <User className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                        <input 
                                            {...register("full_name")}
                                            className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                            placeholder="محمد أحمد علي"
                                        />
                                    </div>
                                    {errors.full_name && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.full_name.message}</p>}
                                </div>

                                <div className="grid sm:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-neutral-600">تاريخ الازدياد</label>
                                        <div className="relative">
                                            <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                            <input 
                                                {...register("birth_date")}
                                                type="date"
                                                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                                            />
                                        </div>
                                        {errors.birth_date && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.birth_date.message}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-neutral-600">مكان الازدياد</label>
                                        <div className="relative">
                                            <MapPin className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                            <input 
                                                {...register("birth_place")}
                                                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                                placeholder="مثلاً: سطيف"
                                            />
                                        </div>
                                        {errors.birth_place && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.birth_place.message}</p>}
                                    </div>
                                </div>

                                <div className="grid sm:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-neutral-600">الجنس</label>
                                        <select 
                                            {...register("gender")}
                                            className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                        >
                                            <option value="">اختر</option>
                                            <option value="ذكر">ذكر</option>
                                            <option value="أنثى">أنثى</option>
                                        </select>
                                        {errors.gender && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.gender.message}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-neutral-600">الحالة الاجتماعية</label>
                                        <select 
                                            {...register("social_status")}
                                            className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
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
                                        </select>
                                        {errors.social_status && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.social_status.message}</p>}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-neutral-600">عنوان الإقامة الحالي</label>
                                    <div className="relative">
                                        <MapPin className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                        <input 
                                            {...register("current_address")}
                                            className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                            placeholder="العنوان الكامل"
                                        />
                                    </div>
                                    {errors.current_address && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.current_address.message}</p>}
                                </div>

                                <div className="grid sm:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-neutral-600">رقم الهاتف (مربوط بتليغرام)</label>
                                        <div className="relative">
                                            <Phone className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                            <input 
                                                {...register("phone")}
                                                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                                                placeholder="06XXXXXXXX"
                                            />
                                        </div>
                                        {errors.phone && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.phone.message}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-neutral-600">البريد الإلكتروني</label>
                                        <div className="relative">
                                            <Mail className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                            <input 
                                                {...register("email")}
                                                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                                                placeholder="example@mail.com"
                                            />
                                        </div>
                                        {errors.email && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.email.message}</p>}
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {step === 2 && (
                            <motion.div 
                                key="step2"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-6"
                            >
                                <h2 className="text-xl font-bold text-neutral-800 mb-8 border-r-4 border-gold pr-4">المعلومات التعليمية والقرآنية</h2>
                                
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-neutral-600">المستوى العلمي</label>
                                    <select 
                                        {...register("education_level")}
                                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                    >
                                        <option value="">اختر</option>
                                        <option value="الثالثة ثانوي">الثالثة ثانوي</option>
                                        <option value="تعليم جامعي">تعليم جامعي</option>
                                    </select>
                                    {errors.education_level && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.education_level.message}</p>}
                                </div>

                                {selectedEducation === "تعليم جامعي" && (
                                    <motion.div 
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: "auto" }}
                                        className="space-y-2"
                                    >
                                        <label className="text-sm font-bold text-neutral-600">التخصص الجامعي</label>
                                        <div className="relative">
                                            <GraduationCap className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                            <input 
                                                {...register("university_major")}
                                                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                                placeholder="أذكر تخصصك"
                                            />
                                        </div>
                                        {errors.university_major && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.university_major.message}</p>}
                                    </motion.div>
                                )}

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-neutral-600">الحالة المهنية</label>
                                    <select 
                                        {...register("professional_status")}
                                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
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
                                    </select>
                                    {errors.professional_status && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.professional_status.message}</p>}
                                </div>


                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-neutral-600">كم تحفظ من القرآن الكريم؟ (عدد الأحزاب)</label>
                                    <div className="relative">
                                        <input 
                                            {...register("quran_hizbs")}
                                            type="number"
                                            min="0"
                                            max="60"
                                            className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all font-sans"
                                            placeholder="أدخل عدداً (مثلاً: 4)"
                                        />
                                    </div>
                                    {errors.quran_hizbs && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.quran_hizbs.message}</p>}
                                </div>
                            </motion.div>
                        )}

                        {step === 3 && (
                            <motion.div 
                                key="step3"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-6"
                            >
                                <h2 className="text-xl font-bold text-neutral-800 mb-8 border-r-4 border-gold pr-4">الارتباط بالمركز والبرامج</h2>

                                <div className="space-y-4">
                                    <label className="text-sm font-bold text-neutral-600 block">هل أنت مشارك في إحدى برامج المركز الثقافي الإسلامي الآتية؟ (يمكن اختيار عدة خيارات)</label>
                                    <div className="grid gap-3">
                                        {[
                                            "المدرسة القرآنية",
                                            "الدورات العلمية",
                                            "أكاديمية المعارف المقدسية",
                                            "النادي الصحي وتين",
                                            "غير منتسب لهذه البرامج"
                                        ].map((prog) => (
                                            <label 
                                                key={prog}
                                                className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                                                    selectedPrograms.includes(prog) 
                                                    ? "border-purple bg-purple/5 shadow-sm" 
                                                    : "border-neutral-100 bg-neutral-50 hover:border-neutral-200"
                                                }`}
                                            >
                                                <input 
                                                    type="checkbox"
                                                    checked={selectedPrograms.includes(prog)}
                                                    onChange={() => handleProgramChange(prog)}
                                                    className="w-5 h-5 accent-purple rounded"
                                                />
                                                <span className="font-bold text-neutral-700">{prog}</span>
                                            </label>
                                        ))}
                                    </div>
                                    {errors.center_programs && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.center_programs.message}</p>}
                                </div>

                                <div className="space-y-4">
                                    <label className="text-sm font-bold text-neutral-600 block">هل شاركت في مقابلة الانتقاء لبرنامج اليوم الواحد في الدفعات السابقة؟</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        {[
                                            "الدفعة 1",
                                            "الدفعة 2",
                                            "الدفعة 3",
                                            "الدفعة 4",
                                            "لم أشارك"
                                        ].map((batch) => (
                                            <label 
                                                key={batch}
                                                className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                                                    selectedBatches.includes(batch) 
                                                    ? "border-purple bg-purple/5 shadow-sm" 
                                                    : "border-neutral-100 bg-neutral-50 hover:border-neutral-200"
                                                }`}
                                            >
                                                <input 
                                                    type="checkbox"
                                                    checked={selectedBatches.includes(batch)}
                                                    onChange={() => handleBatchChange(batch)}
                                                    className="w-5 h-5 accent-purple rounded"
                                                />
                                                <span className="font-bold text-neutral-700">{batch}</span>
                                            </label>
                                        ))}
                                    </div>
                                    {errors.previous_batches && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.previous_batches.message}</p>}
                                </div>

                            </motion.div>
                        )}

                        {step === 4 && (
                            <motion.div 
                                key="step4"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-8 text-center"
                            >
                                <div className="w-24 h-24 bg-gold/10 rounded-full flex items-center justify-center text-gold mx-auto mb-6">
                                    <Upload size={48} />
                                </div>
                                <h2 className="text-2xl font-black text-neutral-800">مراجعة البيانات النهائية</h2>
                                <p className="text-neutral-500 font-medium px-4">يرجى التأكد من كافة البيانات المدخلة. المعلومات الخاطئة قد تؤدي لإلغاء طلبك تلقائياً.</p>
                                
                                {Object.keys(errors).length > 0 && (
                                    <div className="mx-4 p-4 bg-red-50 border border-red-100 rounded-2xl text-right">
                                        <p className="text-red-600 font-bold mb-2 flex items-center gap-2">
                                            <ArrowRight size={18} className="rotate-180" />
                                            يرجى تصحيح الأخطاء التالية قبل الإرسال:
                                        </p>
                                        <ul className="list-disc list-inside text-red-500 text-sm space-y-1 pr-2">
                                            {Object.entries(errors).map(([key, err]) => (
                                                <li key={key} className="font-bold">{(err as any)?.message}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <div className="bg-neutral-50 rounded-2xl p-6 text-right border border-dashed border-neutral-200 mx-4">
                                    <p className="text-sm text-neutral-400 mb-2 font-bold">تأكيد التسجيل</p>
                                    <p className="text-neutral-700 font-medium">بضغطك على إرسال، فإنك تؤكد رغبتك في الالتحاق بالبرنامج وتتعهد بحضور المقابلة الشخصية في حال تم اختيارك.</p>
                                </div>
                            </motion.div>
                        )}

                    </AnimatePresence>
                </div>

                <div className="p-8 lg:px-12 bg-white border-t border-neutral-100 flex items-center justify-between">
                    {step > 1 ? (
                        <button 
                            type="button" 
                            onClick={prevStep}
                            className="flex items-center gap-2 px-8 py-4 rounded-2xl font-bold text-neutral-500 hover:bg-neutral-100 transition-all"
                        >
                            <ArrowRight size={20} />
                            السابق
                        </button>
                    ) : <div />}

                    {step < 4 ? (
                        <button 
                            type="button" 
                            onClick={nextStep}
                            className="flex items-center gap-2 px-10 py-4 bg-purple text-white rounded-2xl font-black text-lg hover:bg-purple-dark transition-all shadow-lg shadow-purple/20"
                        >
                            التالي
                            <ArrowLeft size={20} />
                        </button>
                    ) : (
                        <button 
                            type="submit" 
                            disabled={loading}
                            className={`flex items-center justify-center gap-3 px-12 py-4 bg-gold text-white rounded-2xl font-black text-xl transition-all shadow-xl shadow-gold/30 hover:scale-[1.02] active:scale-[0.98] ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                            {loading ? <Loader2 className="animate-spin" /> : 'تأكيد وإرسال'}
                        </button>
                    )}
                </div>
            </form>

        </motion.div>
      </div>

      <OTPModal
        isOpen={isOTPModalOpen}
        email={registeredEmail}
        onClose={() => setIsOTPModalOpen(false)}
        onSuccess={handleOTPSuccess}
      />
    </div>
  );
}
