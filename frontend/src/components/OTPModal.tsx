"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, X } from "lucide-react";
import { shakeVariants } from "@/lib/animations";
import { useToast } from "@/components/Toast";
import { apiClient, translateErrorMessage } from "@/lib/api";
import { AnimatedButton } from "@/components/AnimatedFormControls";

interface OTPModalProps {
  isOpen: boolean;
  email: string;
  onClose: () => void;
  onSuccess: (candidateCode: string, pdfUrl: string) => void;
}

export default function OTPModal({ isOpen, email, onClose, onSuccess }: OTPModalProps) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(60);
  const [shakeCount, setShakeCount] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return;
    
    // Reset state on open
    setOtp(["", "", "", "", "", ""]);
    setError(null);
    setCooldown(60);
    
    // Focus first input after slight delay for animation
    setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 200);
  }, [isOpen]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (cooldown > 0 && isOpen) {
      timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [cooldown, isOpen]);

  const handleChange = (index: number, value: string) => {
    if (value.length > 1) return; // Prevent multiple chars
    if (!/^\d*$/.test(value)) return; // Only allow numbers

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto focus next
    if (value !== "" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && index > 0 && otp[index] === "") {
      const newOtp = [...otp];
      newOtp[index - 1] = "";
      setOtp(newOtp);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text/plain").trim();
    if (!/^\d+$/.test(pastedData)) return;

    const newOtp = [...otp];
    for (let i = 0; i < Math.min(6, pastedData.length); i++) {
      newOtp[i] = pastedData[i];
    }
    setOtp(newOtp);
    
    const focusIndex = Math.min(5, pastedData.length);
    inputRefs.current[focusIndex]?.focus();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join("");
    if (code.length < 6) return;

    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.post("/api/auth/verify-otp", { 
        email, 
        otp: code 
      });

      toast.success("تم تفعيل حسابك وتأكيد تسجيلك بنجاح!");
      onSuccess(response.data.candidate_code, response.data.pdf_url);
    } catch (err: any) {
      const friendlyMsg = translateErrorMessage(err);
      setError(friendlyMsg);
      toast.error(friendlyMsg);
      setShakeCount(prev => prev + 1);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 50);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    
    setCooldown(60);
    setError(null);
    
    try {
      await apiClient.post("/api/auth/send-otp", { email });
      toast.success("تم إعادة إرسال رمز التفعيل بنجاح. يرجى مراجعة بريدك الإلكتروني.");
    } catch (err: any) {
      const friendlyMsg = translateErrorMessage(err);
      setError(friendlyMsg);
      toast.error(friendlyMsg);
      setCooldown(0);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-md" dir="rtl">
          <div className="absolute inset-0" onClick={onClose} />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="bg-white w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden relative z-10 border border-neutral-100"
          >
            <button 
              onClick={onClose}
              type="button"
              className="absolute top-6 left-6 p-2 bg-neutral-50 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-neutral-600 transition-colors z-20"
              aria-label="إغلاق"
            >
              <X size={18} />
            </button>
            
            <div className="bg-purple p-8 text-white text-center relative overflow-hidden">
              <div className="absolute inset-0 z-0 islamic-pattern opacity-10" />
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4 relative z-10 backdrop-blur-sm">
                <ShieldCheck size={32} />
              </div>
              <h2 className="text-2xl font-black relative z-10 mb-2">تفعيل الحساب</h2>
              <p className="text-purple-light text-sm relative z-10 font-bold leading-relaxed">
                أدخل الرمز المكون من 6 أرقام المرسل إلى <br/>
                <span className="font-bold text-white tracking-wide" dir="ltr">{email}</span>
              </p>
            </div>

            <form onSubmit={handleVerify} className="p-8">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="mb-6 p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold border border-red-100 text-center"
                >
                  {error}
                </motion.div>
              )}

              <motion.div 
                animate={error ? "shake" : "idle"}
                variants={shakeVariants}
                custom={shakeCount}
                className="flex gap-2 justify-center mb-8" 
                dir="ltr"
              >
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => { inputRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    className={`w-12 h-14 text-center text-2xl font-black bg-neutral-50/70 border-2 rounded-xl focus:outline-none focus:bg-white transition-all ${
                      error
                        ? "border-red-400 focus:border-red-500 focus:ring-4 focus:ring-red-100"
                        : "border-neutral-200/80 focus:border-purple focus:ring-4 focus:ring-purple/10"
                    }`}
                  />
                ))}
              </motion.div>

              <AnimatedButton 
                type="submit"
                loading={loading}
                disabled={otp.join("").length < 6}
                className="w-full bg-purple hover:bg-purple-dark text-white shadow-purple/20 font-black"
              >
                تحقق وتفعيل
              </AnimatedButton>

              <div className="mt-6 text-center">
                <p className="text-sm text-neutral-500 font-medium">
                  لم يصلك الرمز؟{" "}
                  <button 
                    type="button" 
                    onClick={handleResend}
                    disabled={cooldown > 0}
                    className={`font-bold transition-colors ${cooldown > 0 ? 'text-neutral-400 cursor-not-allowed' : 'text-purple hover:underline'}`}
                  >
                    إعادة الإرسال {cooldown > 0 && `(${cooldown} ثانية)`}
                  </button>
                </p>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
