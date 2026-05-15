"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, Loader2, X } from "lucide-react";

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
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        if (!isOpen) return;
        
        // Reset state on open
        setOtp(["", "", "", "", "", ""]);
        setError(null);
        setCooldown(60);
        
        // Focus first input after slight delay for animation
        setTimeout(() => {
            inputRefs.current[0]?.focus();
        }, 100);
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
            const response = await fetch("http://localhost:8000/api/auth/verify-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, otp: code }),
            });

            const data = await response.json();

            if (response.ok) {
                onSuccess(data.candidate_code, data.pdf_url);
            } else {
                setError(data.error || "رمز التحقق غير صحيح");
                setOtp(["", "", "", "", "", ""]);
                inputRefs.current[0]?.focus();
            }
        } catch {
            setError("حدث خطأ أثناء الاتصال بالخادم");
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (cooldown > 0) return;
        
        setCooldown(60);
        setError(null);
        
        try {
            const response = await fetch("http://localhost:8000/api/auth/send-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            const data = await response.json();
            if (!response.ok) {
                setError(data.error || "فشل إرسال الرمز");
                setCooldown(0);
            }
        } catch {
            setError("حدث خطأ أثناء الاتصال بالخادم");
            setCooldown(0);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-sm" dir="rtl">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="bg-white w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden relative"
                    >
                        <button 
                            onClick={onClose}
                            className="absolute top-4 left-4 p-2 bg-white/20 text-white rounded-full hover:bg-white/30 transition-colors z-10"
                        >
                            <X size={20} />
                        </button>
                        
                        <div className="bg-purple p-8 text-white text-center">
                            <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <ShieldCheck size={32} />
                            </div>
                            <h2 className="text-2xl font-black mb-2">تفعيل الحساب</h2>
                            <p className="text-purple-light text-sm">أدخل الرمز المكون من 6 أرقام المرسل إلى <br/><span className="font-bold text-white" dir="ltr">{email}</span></p>
                        </div>

                        <form onSubmit={handleVerify} className="p-8">
                            {error && (
                                <motion.div 
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    className="mb-6 p-4 bg-red-50 text-red-600 rounded-xl text-sm font-bold border border-red-100 text-center"
                                >
                                    {error}
                                </motion.div>
                            )}

                            <div className="flex gap-2 justify-center mb-8" dir="ltr">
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
                                        className="w-12 h-14 text-center text-2xl font-black bg-neutral-50 border-2 border-neutral-200 rounded-xl focus:outline-none focus:border-purple focus:bg-white transition-all"
                                    />
                                ))}
                            </div>

                            <button 
                                type="submit"
                                disabled={loading || otp.join("").length < 6}
                                className={`w-full py-4 rounded-2xl font-black text-lg transition-all shadow-lg ${
                                    loading || otp.join("").length < 6
                                    ? "bg-neutral-200 text-neutral-400 cursor-not-allowed shadow-none"
                                    : "bg-purple text-white hover:bg-purple-dark shadow-purple/20"
                                }`}
                            >
                                {loading ? <Loader2 className="animate-spin mx-auto" /> : "تحقق وتفعيل"}
                            </button>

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
