"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, X, BookOpen, UserPen } from "lucide-react";

const studentNav = [
  { href: "/student/dashboard", label: "لوحة الطالب",       icon: LayoutDashboard },
  { href: "/student/programs",  label: "برامجي",             icon: BookOpen        },
  { href: "/student/profile",   label: "تعديل الملف الشخصي", icon: UserPen         },
];

export function StudentSidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const handleLogout = () => {
    localStorage.removeItem("student_token");
    router.push("/student/login");
  };

  return (
    <aside className="w-72 bg-white border-l border-neutral-200 p-8 flex flex-col h-full overflow-y-auto" dir="rtl">
      {/* Logo */}
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">ط</div>
          <span className="font-bold text-xl text-indigo-600">فضاء الطالب</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="lg:hidden p-2 text-neutral-400 hover:text-red-500 rounded-xl">
            <X size={20} />
          </button>
        )}
      </div>

      {/* Main nav */}
      <nav className="space-y-2">
        {studentNav.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} onClick={onClose}
            className={`flex items-center gap-3 p-3.5 rounded-2xl font-bold transition-all text-sm ${
              pathname.startsWith(href)
                ? "bg-indigo-50 text-indigo-600"
                : "text-neutral-500 hover:bg-neutral-50"
            }`}>
            <Icon size={18} />{label}
          </Link>
        ))}
      </nav>

      {/* Logout */}
      <button onClick={handleLogout}
        className="flex items-center gap-3 p-3.5 text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all text-sm mt-auto">
        <LogOut size={18} />تسجيل الخروج
      </button>
    </aside>
  );
}
