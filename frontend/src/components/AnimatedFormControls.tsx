"use client";

import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UseFormRegisterReturn, FieldError } from "react-hook-form";
import { ChevronDown, Loader2, X } from "lucide-react";
import { shakeVariants, fadeErrorVariants, modalVariants, pulseVariants } from "@/lib/animations";

// Input interface supporting custom icons, live validations, and premium animation parameters
interface AnimatedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  register: UseFormRegisterReturn;
  error?: FieldError;
  icon?: React.ReactNode;
  shakeTrigger?: number;
  autoComplete?: string;
}

export const AnimatedInput = React.forwardRef<HTMLInputElement, AnimatedInputProps>(
  ({ label, register, error, icon, shakeTrigger = 0, className = "", autoComplete, ...props }, ref) => {
    const inputRef = useRef<HTMLInputElement | null>(null);
    // Derive a stable id from the field name so <label htmlFor> works correctly
    const inputId = `field-${register.name}`;



    const combinedRef = (el: HTMLInputElement | null) => {
      inputRef.current = el;
      register.ref(el);
      if (typeof ref === "function") {
        ref(el);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLInputElement | null>).current = el;
      }
    };

    return (
      <motion.div
        animate={error ? "shake" : "idle"}
        variants={shakeVariants}
        custom={shakeTrigger}
        className="space-y-2 w-full"
      >
        {/* htmlFor links this label to the input — fixes "No label associated" warning */}
        <label
          htmlFor={inputId}
          className="text-sm font-bold text-neutral-600 block transition-colors duration-200"
        >
          {label}
        </label>
        
        <div className="relative">
          {icon && (
            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none transition-colors">
              {icon}
            </div>
          )}
          <input
            {...register}
            {...props}
            id={inputId}
            ref={combinedRef}
            autoComplete={autoComplete ?? "off"}
            aria-invalid={error ? "true" : "false"}
            className={`w-full bg-neutral-50/70 border-2 rounded-2xl p-4 pr-12 focus:outline-none focus:bg-white transition-all font-sans text-neutral-800 ${
              error
                ? "border-red-400 focus:border-red-500 focus:ring-4 focus:ring-red-100 shadow-sm shadow-red-100/50"
                : "border-neutral-200/80 focus:border-purple focus:ring-4 focus:ring-purple/10"
            } ${icon ? "pr-12" : "pr-4"} ${className}`}
          />
        </div>

        <AnimatePresence>
          {error && (
            <motion.p
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={fadeErrorVariants}
              className="text-red-500 text-xs font-bold mt-1 pr-2 leading-relaxed"
            >
              {error.message}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }
);

AnimatedInput.displayName = "AnimatedInput";

// Select input interface supporting RTL animations and premium glow
interface AnimatedSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  register: UseFormRegisterReturn;
  error?: FieldError;
  shakeTrigger?: number;
}

export const AnimatedSelect = React.forwardRef<HTMLSelectElement, AnimatedSelectProps>(
  ({ label, register, error, shakeTrigger = 0, className = "", children, ...props }, ref) => {
    const selectRef = useRef<HTMLSelectElement | null>(null);
    // Derive a stable id from the field name so <label htmlFor> works correctly
    const selectId = `field-${register.name}`;



    const combinedRef = (el: HTMLSelectElement | null) => {
      selectRef.current = el;
      register.ref(el);
      if (typeof ref === "function") {
        ref(el);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLSelectElement | null>).current = el;
      }
    };

    return (
      <motion.div
        animate={error ? "shake" : "idle"}
        variants={shakeVariants}
        custom={shakeTrigger}
        className="space-y-2 w-full"
      >
        {/* htmlFor links this label to the select — fixes "No label associated" warning */}
        <label
          htmlFor={selectId}
          className="text-sm font-bold text-neutral-600 block"
        >
          {label}
        </label>
        
        <div className="relative">
          <select
            {...register}
            {...props}
            id={selectId}
            ref={combinedRef}
            autoComplete="off"
            aria-invalid={error ? "true" : "false"}
            className={`w-full bg-neutral-50/70 border-2 rounded-2xl p-4 pl-12 pr-4 focus:outline-none focus:bg-white appearance-none transition-all text-neutral-800 font-bold ${
              error
                ? "border-red-400 focus:border-red-500 focus:ring-4 focus:ring-red-100 shadow-sm shadow-red-100/50"
                : "border-neutral-200/80 focus:border-purple focus:ring-4 focus:ring-purple/10"
            } ${className}`}
          >
            {children}
          </select>
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none">
            <ChevronDown size={20} />
          </div>
        </div>

        <AnimatePresence>
          {error && (
            <motion.p
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={fadeErrorVariants}
              className="text-red-500 text-xs font-bold mt-1 pr-2 leading-relaxed"
            >
              {error.message}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }
);

AnimatedSelect.displayName = "AnimatedSelect";

// Premium Animated Multi-Selection Option Container
interface AnimatedCheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  id?: string;
  className?: string;
}

export const AnimatedCheckbox: React.FC<AnimatedCheckboxProps> = ({ checked, onChange, label, id, className = "" }) => {
  // Generate a stable id from label text when not explicitly provided
  const checkboxId = id ?? `checkbox-${label.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9\u0600-\u06FF-]/g, "")}`;
  return (
    // Wrapping <label> + explicit htmlFor gives the browser two association paths
    <label
      htmlFor={checkboxId}
      className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer select-none ${
        checked
          ? "border-purple bg-purple/5 shadow-sm shadow-purple/10 scale-[1.01]"
          : "border-neutral-100 bg-neutral-50/70 hover:border-neutral-200"
      } ${className}`}
    >
      <input
        type="checkbox"
        id={checkboxId}
        checked={checked}
        onChange={onChange}
        autoComplete="off"
        className="w-5 h-5 accent-purple rounded transition-transform cursor-pointer"
      />
      <span className="font-bold text-neutral-700 text-sm leading-relaxed">{label}</span>
    </label>
  );
};

// Interactive Animated Action Button
interface AnimatedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
}

export const AnimatedButton: React.FC<AnimatedButtonProps> = ({ children, loading, className = "", ...props }) => {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      disabled={loading || props.disabled}
      className={`w-full py-5 rounded-[24px] font-black text-xl hover:bg-purple-dark transition-all flex items-center justify-center gap-3 shadow-xl ${
        loading || props.disabled
          ? "bg-neutral-200 text-neutral-400 cursor-not-allowed shadow-none"
          : "bg-purple text-white shadow-purple/20"
      } ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="animate-spin" size={24} />
      ) : (
        children
      )}
    </motion.button>
  );
};

// Shimmering Skeleton Loader Card
export const SkeletonLoader: React.FC<{ className?: string }> = ({ className = "" }) => {
  return (
    <motion.div
      variants={pulseVariants}
      animate="pulse"
      className={`bg-neutral-200 rounded-3xl ${className}`}
    />
  );
};

// Stripe/Linear-grade Premium spring modal component with backdrop blur
interface PremiumModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  headerIcon?: React.ReactNode;
  children: React.ReactNode;
}

export const PremiumModal: React.FC<PremiumModalProps> = ({ isOpen, onClose, title, headerIcon, children }) => {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-md" dir="rtl">
          {/* Backdrop Click Dismiss */}
          <div className="absolute inset-0" onClick={onClose} />
          
          <motion.div
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="bg-white w-full max-w-lg rounded-[32px] shadow-2xl overflow-hidden relative z-10 border border-neutral-100"
          >
            <button
              onClick={onClose}
              className="absolute top-6 left-6 p-2 bg-neutral-50 hover:bg-neutral-100 rounded-full text-neutral-400 hover:text-neutral-600 transition-colors z-20"
              aria-label="إغلاق النافذة"
            >
              <X size={18} />
            </button>
            
            <div className="bg-purple p-8 text-white text-center relative overflow-hidden">
              <div className="absolute inset-0 z-0 islamic-pattern opacity-10" />
              {headerIcon && (
                <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4 relative z-10 backdrop-blur-sm">
                  {headerIcon}
                </div>
              )}
              <h2 className="text-2xl font-black relative z-10">{title}</h2>
            </div>

            <div className="p-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
