"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertOctagon, AlertTriangle, Info, X } from "lucide-react";
import { toastVariants } from "@/lib/animations";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
}

interface ToastContextProps {
  toast: {
    success: (message: string, title?: string) => void;
    error: (message: string, title?: string) => void;
    warning: (message: string, title?: string) => void;
    info: (message: string, title?: string) => void;
  };
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextProps | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((type: ToastType, message: string, title?: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message, title }]);
    
    // Auto-remove toast after 4 seconds
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = React.useMemo(() => ({
    success: (msg: string, title?: string) => addToast("success", msg, title),
    error: (msg: string, title?: string) => addToast("error", msg, title),
    warning: (msg: string, title?: string) => addToast("warning", msg, title),
    info: (msg: string, title?: string) => addToast("info", msg, title),
  }), [addToast]);

  return (
    <ToastContext.Provider value={{ toast, removeToast }}>
      {children}
      
      {/* Toast Overlay Container */}
      <div 
        className="fixed top-6 left-6 z-[9999] flex flex-col gap-3 w-full max-w-sm pointer-events-none" 
        dir="rtl"
      >
        <AnimatePresence>
          {toasts.map((item) => (
            <ToastCard 
              key={item.id} 
              item={item} 
              onClose={() => removeToast(item.id)} 
            />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context.toast;
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const { type, message, title } = item;

  const styles = {
    success: {
      bg: "bg-emerald-50/90 border-emerald-200/60 shadow-emerald-100/40",
      text: "text-emerald-800",
      icon: <CheckCircle2 className="text-emerald-500 shrink-0" size={22} />,
    },
    error: {
      bg: "bg-red-50/90 border-red-200/60 shadow-red-100/40",
      text: "text-red-800",
      icon: <AlertOctagon className="text-red-500 shrink-0" size={22} />,
    },
    warning: {
      bg: "bg-amber-50/90 border-amber-200/60 shadow-amber-100/40",
      text: "text-amber-800",
      icon: <AlertTriangle className="text-amber-500 shrink-0" size={22} />,
    },
    info: {
      bg: "bg-blue-50/90 border-blue-200/60 shadow-blue-100/40",
      text: "text-blue-800",
      icon: <Info className="text-blue-500 shrink-0" size={22} />,
    },
  }[type];

  return (
    <motion.div
      variants={toastVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      layout
      role="alert"
      aria-live="assertive"
      className={`pointer-events-auto flex items-start gap-4 p-4 border rounded-3xl shadow-xl backdrop-blur-md transition-all ${styles.bg}`}
    >
      <div className="mt-0.5">{styles.icon}</div>
      <div className="flex-1 space-y-1">
        {title && (
          <h4 className={`font-black text-sm ${styles.text}`}>
            {title}
          </h4>
        )}
        <p className={`font-bold text-xs leading-relaxed ${title ? 'text-opacity-80' : styles.text}`}>
          {message}
        </p>
      </div>
      <button
        onClick={onClose}
        className="p-1 hover:bg-black/5 rounded-full transition-colors text-neutral-400 hover:text-neutral-600 shrink-0"
        aria-label="إغلاق التنبيه"
      >
        <X size={16} />
      </button>
    </motion.div>
  );
}
