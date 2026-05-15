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


const formSchema = z.object({
  full_name: z.string().min(5, "يجب أن يكون الاسم الكامل 5 أحرف على الأقل"),
  email: z.string().email("البريد الإلكتروني غير صحيح"),
  phone: z.string().regex(/^[0-9]{10}$/, "رقم الهاتف يجب أن يتكون من 10 أرقام"),
  gender: z.string().min(1, "يرجى اختيار الجنس"),
  birth_date: z.string().min(1, "تاريخ الميلاد مطلوب"),
  wilaya: z.string().min(1, "الولاية مطلوبة"),
  education_level: z.string().min(1, "المستوى الدراسي مطلوب"),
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
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
  });

  const nextStep = async () => {
    const fields = step === 1 
      ? ["full_name", "email", "phone"] 
      : ["gender", "birth_date", "wilaya", "education_level"];
    
    const isValid = await trigger(fields as any);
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
            {[1, 2, 3].map((i) => (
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

            <form onSubmit={handleSubmit(onSubmit)} className="p-8 lg:p-12">
                {error && (
                    <div className="mb-8 p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 text-sm font-bold flex gap-3 items-center">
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
                                <label className="text-sm font-bold text-neutral-600">الاسم الكامل</label>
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

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-neutral-600">رقم الهاتف</label>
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
                            <h2 className="text-xl font-bold text-neutral-800 mb-8 border-r-4 border-gold pr-4">المعلومات التعليمية</h2>
                            
                            <div className="grid sm:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-neutral-600">الجنس</label>
                                    <select 
                                        {...register("gender")}
                                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                    >
                                        <option value="">اختر</option>
                                        <option value="M">ذكر</option>
                                        <option value="F">أنثى</option>
                                    </select>
                                    {errors.gender && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.gender.message}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-neutral-600">تاريخ الميلاد</label>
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
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-neutral-600">الولاية</label>
                                <div className="relative">
                                    <MapPin className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                    <input 
                                        {...register("wilaya")}
                                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                        placeholder="الولاية"
                                    />
                                </div>
                                {errors.wilaya && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.wilaya.message}</p>}
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-bold text-neutral-600">المستوى الدراسي</label>
                                <div className="relative">
                                    <GraduationCap className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                                    <input 
                                        {...register("education_level")}
                                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 focus:outline-none focus:ring-2 focus:ring-purple/20 transition-all"
                                        placeholder="جامعي، ثانوي، ..."
                                    />
                                </div>
                                {errors.education_level && <p className="text-red-500 text-xs font-bold mt-1 pr-2">{errors.education_level.message}</p>}
                            </div>
                        </motion.div>
                    )}

                    {step === 3 && (
                        <motion.div 
                            key="step3"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="space-y-8 text-center"
                        >
                            <div className="w-24 h-24 bg-gold/10 rounded-full flex items-center justify-center text-gold mx-auto mb-6">
                                <Upload size={48} />
                            </div>
                            <h2 className="text-2xl font-black text-neutral-800">مراجعة البيانات</h2>
                            <p className="text-neutral-500 font-medium">يرجى التأكد من كافة البيانات المدخلة قبل تأكيد الطلب. سيتم إرسال رمز التحقق إلى بريدك الإلكتروني.</p>
                            
                            <div className="bg-neutral-50 rounded-2xl p-6 text-right border border-dashed border-neutral-200">
                                <p className="text-sm text-neutral-400 mb-2 font-bold">تأكيد التسجيل النهائي</p>
                                <p className="text-neutral-700 font-medium">بضغطك على إرسال، فإنك تؤكد رغبتك في الالتحاق بالبرنامج وتتعهد بحضور المقابلة الشخصية في حال تم اختيارك.</p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                <div className="mt-12 flex items-center justify-between border-top pt-8">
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

                    {step < 3 ? (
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
