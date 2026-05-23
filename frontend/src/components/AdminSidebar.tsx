"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Users, BookOpen, Settings, LogOut, X, UserCog } from "lucide-react";

const adminNav = [
  { href: "/admin/dashboard", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/admin/programs", label: "البرامج", icon: BookOpen },
  { href: "/admin/students", label: "الطلاب", icon: Users },
  { href: "/admin/users", label: "الأئمة", icon: UserCog },
  { href: "/admin/settings", label: "إعدادات البريد", icon: Settings },
];

export function AdminSidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const handleLogout = () => { localStorage.removeItem("admin_token"); router.push("/admin/login"); };

  return (
    <aside className="w-72 bg-white border-l border-neutral-200 p-8 flex flex-col h-full overflow-y-auto" dir="rtl">
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-purple rounded-lg flex items-center justify-center text-white font-bold text-xl">إ</div>
          <span className="font-bold text-xl text-purple">لوحة الإدارة</span>
        </div>
        {onClose && <button onClick={onClose} className="lg:hidden p-2 text-neutral-400 hover:text-red-500 rounded-xl"><X size={20} /></button>}
      </div>
      <nav className="space-y-2 flex-1">
        {adminNav.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} onClick={onClose}
            className={`flex items-center gap-3 p-3.5 rounded-2xl font-bold transition-all text-sm ${
              pathname.startsWith(href) ? "bg-purple/10 text-purple" : "text-neutral-500 hover:bg-neutral-50"
            }`}>
            <Icon size={18} />{label}
          </Link>
        ))}
      </nav>
      <button onClick={handleLogout} className="flex items-center gap-3 p-3.5 text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all text-sm mt-auto">
        <LogOut size={18} />تسجيل الخروج
      </button>
    </aside>
  );
}
