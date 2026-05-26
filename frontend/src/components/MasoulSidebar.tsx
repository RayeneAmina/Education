"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Users, LogOut, X, BookOpen } from "lucide-react";
import { useState, useEffect } from "react";

const nav = [
  { href: "/masoul/dashboard", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/masoul/programs",  label: "البرامج",    icon: BookOpen        },
  { href: "/masoul/students",  label: "الطلاب",     icon: Users           },
];

export function MasoulSidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router   = useRouter();
  const [info, setInfo] = useState<any>({});

  useEffect(() => {
    try { setInfo(JSON.parse(localStorage.getItem("masoul_info") || '{}')); } catch {}
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("masoul_token");
    localStorage.removeItem("masoul_info");
    router.push("/masoul/login");
  };

  return (
    <aside className="w-72 bg-white border-l border-neutral-200 p-5 flex flex-col h-full overflow-y-auto" dir="rtl">
      {/* Logo + close */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">م</div>
          <span className="font-bold text-xl text-emerald-700">لوحة المسؤول</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="lg:hidden p-2 text-neutral-400 hover:text-red-500 rounded-xl">
            <X size={20} />
          </button>
        )}
      </div>

      {/* User info */}
      {info.full_name && (
        <div className="bg-emerald-50 rounded-2xl p-3 mb-4 flex items-center gap-3">
          <div className="w-9 h-9 bg-emerald-600 rounded-xl flex items-center justify-center text-white font-black text-sm flex-shrink-0">
            {info.full_name[0]}
          </div>
          <div className="min-w-0">
            <p className="font-black text-neutral-900 text-sm truncate">{info.full_name}</p>
            <p className="text-xs text-emerald-600 font-bold">المسؤول</p>
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="space-y-2 flex-1">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} onClick={onClose}
            className={`flex items-center gap-3 p-3.5 rounded-2xl font-bold transition-all text-sm ${
              pathname === href || (href !== '/masoul/dashboard' && pathname.startsWith(href))
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-neutral-500 hover:bg-neutral-50'
            }`}>
            <Icon size={18} />{label}
          </Link>
        ))}
      </nav>

      {/* Logout */}
      <button onClick={handleLogout}
        className="flex items-center gap-3 p-3.5 text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all text-sm mt-4">
        <LogOut size={18} />تسجيل الخروج
      </button>
    </aside>
  );
}
