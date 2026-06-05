"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, CheckCircle2 } from "lucide-react";
import { StudentSidebar } from "@/components/StudentSidebar";
import { PageShell } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

const BOOL_OPTS = ['نعم', 'لا'];

const F = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <label className="block text-xs font-black text-neutral-500 mb-1">{label}</label>
    {children}
  </div>
);
const I = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} className="w-full border border-neutral-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300/50 focus:border-indigo-400 transition" />
);
const Sel = (props: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} className="w-full border border-neutral-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300/50 focus:border-indigo-400 transition bg-white" />
);

export default function StudentProfilePage() {
  const router = useRouter();
  const [form, setForm] = useState<any>(null);
  const [original, setOriginal] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const token = () => localStorage.getItem("student_token") || '';

  useEffect(() => {
    if (!token()) { router.push("/student/login"); return; }
    apiClient.get("/api/student/me/", { headers: { Authorization: `Student ${token()}` } })
      .then(r => {
        const s = r.data;
        const data = {
          full_name: s.full_name || '',
          phone: s.phone || '',
          birth_date: s.birth_date || '',
          birth_place: s.birth_place || '',
          current_address: s.current_address || '',
          social_status: s.social_status || '',
          professional_status: s.professional_status || '',
          profession_detail: s.profession_detail || '',
          education_level: s.education_level || '',
          university_major: s.university_major || '',
          quran_hizbs: s.quran_hizbs ?? 0,
          center_programs: s.center_programs || 'لا',
          previous_batches: s.previous_batches || 'لا',
          active_member: s.active_member || 'لا',
          memorized_texts: s.memorized_texts || 'لا',
        };
        setForm(data);
        setOriginal(data);
      })
      .catch(() => router.push("/student/login"));
  }, []);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((prev: any) => ({ ...prev, [field]: e.target.value }));

  const handleSave = async () => {
    setSaving(true); setError(''); setSaved(false);
    const changed: any = {};
    for (const key of Object.keys(form)) {
      if (String(form[key]) !== String(original[key])) changed[key] = form[key];
    }
    if (Object.keys(changed).length === 0) { setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 3000); return; }
    try {
      await apiClient.patch("/api/student/profile/", changed, { headers: { Authorization: `Student ${token()}` } });
      setOriginal({ ...form });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e: any) {
      setError('حدث خطأ أثناء الحفظ. يرجى المحاولة مجدداً.');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
      <Loader2 size={28} className="animate-spin text-indigo-500" />
    </div>
  );

  return (
    <PageShell sidebar={<StudentSidebar />} title="تعديل الملف الشخصي">
      <div className="max-w-2xl space-y-6" dir="rtl">
        <div>
          <h1 className="text-2xl font-black text-neutral-900">الملف الشخصي</h1>
          <p className="text-neutral-500 text-sm mt-1">يمكنك تعديل بياناتك الشخصية هنا. سيتم تسجيل جميع التغييرات.</p>
        </div>

        <div className="bg-white rounded-[20px] border border-neutral-200 p-6 space-y-4">
          <h2 className="text-sm font-black text-neutral-700 border-b border-neutral-100 pb-3">المعلومات الأساسية</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <F label="الاسم واللقب"><I value={form.full_name} onChange={set('full_name')} /></F>
            <F label="رقم الهاتف"><I value={form.phone} onChange={set('phone')} /></F>
            <F label="تاريخ الازدياد"><I type="date" value={form.birth_date} onChange={set('birth_date')} /></F>
            <F label="مكان الازدياد"><I value={form.birth_place} onChange={set('birth_place')} /></F>
          </div>
          <F label="عنوان الإقامة الحالي">
            <textarea value={form.current_address} onChange={set('current_address')} rows={2}
              className="w-full border border-neutral-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300/50 focus:border-indigo-400 transition resize-none" />
          </F>
        </div>

        <div className="bg-white rounded-[20px] border border-neutral-200 p-6 space-y-4">
          <h2 className="text-sm font-black text-neutral-700 border-b border-neutral-100 pb-3">الوضع الاجتماعي والمهني</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <F label="الحالة الاجتماعية">
              <Sel value={form.social_status} onChange={set('social_status')}>
                {['', 'أعزب', 'متزوج', 'مطلق', 'أرمل'].map(o => <option key={o} value={o}>{o || '—'}</option>)}
              </Sel>
            </F>
            <F label="الحالة المهنية">
              <Sel value={form.professional_status} onChange={set('professional_status')}>
                {['', 'طالب', 'موظف', 'عامل حر', 'بدون عمل', 'متقاعد', 'غير ذلك'].map(o => <option key={o} value={o}>{o || '—'}</option>)}
              </Sel>
            </F>
            <F label="تفاصيل المهنة"><I value={form.profession_detail} onChange={set('profession_detail')} /></F>
          </div>
        </div>

        <div className="bg-white rounded-[20px] border border-neutral-200 p-6 space-y-4">
          <h2 className="text-sm font-black text-neutral-700 border-b border-neutral-100 pb-3">المستوى العلمي والقرآني</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <F label="المستوى العلمي">
              <Sel value={form.education_level} onChange={set('education_level')}>
                {['', 'ابتدائي', 'متوسط', 'ثانوي', 'جامعي', 'دراسات عليا'].map(o => <option key={o} value={o}>{o || '—'}</option>)}
              </Sel>
            </F>
            <F label="التخصص الجامعي"><I value={form.university_major} onChange={set('university_major')} /></F>
            <F label="عدد أحزاب القرآن المحفوظة">
              <I type="number" min={0} max={60} value={form.quran_hizbs} onChange={set('quran_hizbs')} />
            </F>
          </div>
        </div>

        <div className="bg-white rounded-[20px] border border-neutral-200 p-6 space-y-4">
          <h2 className="text-sm font-black text-neutral-700 border-b border-neutral-100 pb-3">معلومات إضافية</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { field: 'center_programs', label: 'مشارك في برامج المركز' },
              { field: 'previous_batches', label: 'مشارك في دفعات سابقة' },
              { field: 'active_member', label: 'عضو ناشط في مؤسسة' },
              { field: 'memorized_texts', label: 'يحفظ شيئاً من المتون' },
            ].map(({ field, label }) => (
              <F key={field} label={label}>
                <Sel value={form[field]} onChange={set(field)}>
                  {BOOL_OPTS.map(o => <option key={o} value={o}>{o}</option>)}
                </Sel>
              </F>
            ))}
          </div>
        </div>

        {error && <p className="text-red-500 text-sm font-bold bg-red-50 px-4 py-3 rounded-xl">{error}</p>}
        {saved && (
          <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 border border-emerald-200 px-4 py-3 rounded-xl text-sm font-bold">
            <CheckCircle2 size={16} /> تم حفظ التغييرات بنجاح.
          </div>
        )}

        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-6 py-3 rounded-xl font-black text-sm transition shadow-sm">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
        </button>
      </div>
    </PageShell>
  );
}
