"use client";
import { useState } from "react";
import { Menu, X } from "lucide-react";

export function PageShell({ sidebar, children, title }: {
  sidebar: React.ReactNode; children: React.ReactNode; title?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-neutral-100 flex flex-col lg:flex-row">
      <header className="lg:hidden bg-white border-b border-neutral-200 px-6 py-4 flex items-center justify-between sticky top-0 z-30 shadow-sm" dir="rtl">
        <span className="font-bold text-lg text-purple">{title}</span>
        <button onClick={() => setOpen(!open)} className="p-2 text-neutral-500 hover:text-purple bg-neutral-50 rounded-xl border border-neutral-200 transition-all">
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>
      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 bg-black/40 z-40 lg:hidden" />}
      {open && (
        <div className="fixed inset-y-0 right-0 z-50 lg:hidden">
          {typeof sidebar === 'function' ? (sidebar as any)({ onClose: () => setOpen(false) }) : sidebar}
        </div>
      )}
      <div className="hidden lg:flex flex-shrink-0 h-screen sticky top-0">{sidebar}</div>
      <main className="flex-1 p-6 lg:p-10 overflow-y-auto" dir="rtl">{children}</main>
    </div>
  );
}

export function StatCard({ icon, value, label, color = "blue" }: { icon: React.ReactNode; value: number | string; label: string; color?: string }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-500", green: "bg-emerald-50 text-emerald-500",
    purple: "bg-purple/10 text-purple", amber: "bg-amber-50 text-amber-500", red: "bg-red-50 text-red-500",
  };
  return (
    <div className="bg-white p-6 rounded-[24px] shadow-sm border border-neutral-200">
      <div className={`w-12 h-12 ${colors[color] || colors.blue} rounded-xl flex items-center justify-center mb-4`}>{icon}</div>
      <div className="text-3xl font-black text-neutral-900 mb-1">{value}</div>
      <div className="text-neutral-400 font-bold text-sm">{label}</div>
    </div>
  );
}

export function Toast({ toast }: { toast: { type: "success" | "error"; message: string } | null }) {
  if (!toast) return null;
  return (
    <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-6 py-3 rounded-2xl shadow-lg font-bold text-sm ${
      toast.type === "success" ? "bg-emerald-500 text-white" : "bg-red-500 text-white"
    }`} dir="rtl">{toast.message}</div>
  );
}
