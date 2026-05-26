"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import {
  Save, Send, Eye, EyeOff, Loader2, Users, X,
  Plus, Trash2, Shield, Mail, Pencil,
  Image, Video, ChevronUp, ChevronDown,
  Upload, Home, Link2, Film,
} from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

const EMPTY_ADMIN = { username: '', first_name: '', last_name: '', email: '', password: '' };

export default function SettingsPage() {
  const router = useRouter();
  const [tab, setTab]             = useState<'smtp' | 'admins' | 'homepage' | 'users'>('smtp');
  const [config, setConfig]       = useState({ host: '', port: 587, username: '', password: '', use_tls: true, from_email: '', updated_at: '' });
  const [testEmail, setTestEmail] = useState('');
  const [showPwd, setShowPwd]     = useState(false);
  const [saving, setSaving]       = useState(false);
  const [testing, setTesting]     = useState(false);

  // Admin users
  const [admins, setAdmins]         = useState<any[]>([]);
  const [adminForm, setAdminForm]   = useState({ ...EMPTY_ADMIN });
  const [adminPwd, setAdminPwd]     = useState(false);
  const [adminModal, setAdminModal] = useState<null | 'new' | any>(null);
  const [adminSaving, setAdminSaving] = useState(false);

  // Homepage state
  const imgRef   = useRef<HTMLInputElement>(null);
  const vidRef   = useRef<HTMLInputElement>(null);
  const [slides, setSlides]             = useState<any[]>([]);
  const [siteSettings, setSiteSettings] = useState({ video_url: '', video_file_url: '', video_title: 'كيفية التسجيل في الموقع', video_subtitle: 'شاهد خطوات التسجيل بالتفصيل' });
  const [videoSource, setVideoSource]   = useState<'url' | 'file'>('url');
  const [uploading, setUploading]       = useState(false);
  const [vidUploading, setVidUploading] = useState(false);
  const [siteSaving, setSiteSaving]     = useState(false);

  // All users
  const [allUsers, setAllUsers]         = useState<any[]>([]);
  const [userSearch, setUserSearch]     = useState('');
  const [editUser, setEditUser]         = useState<any>(null);
  const [editForm, setEditForm]         = useState<any>({});
  const [editSaving, setEditSaving]     = useState(false);
  const [editPwd, setEditPwd]           = useState(false);

  const [toast, setToast] = useState<any>(null);
  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message }); setTimeout(() => setToast(null), 4000);
  };

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) { router.push("/admin/login"); return; }
    apiClient.get("/api/settings/smtp/", auth()).then(r => { setConfig(r.data); setTestEmail(r.data.username || ''); }).catch(() => router.push("/admin/login"));
    loadAdmins();
    loadAllUsers();
    apiClient.get("/api/carousel/", auth()).then(r => setSlides(r.data)).catch(() => {});
    apiClient.get("/api/settings/site/", auth()).then(r => { setSiteSettings(r.data); if (r.data.video_file_url) setVideoSource('file'); }).catch(() => {});
  }, []);

  const loadAdmins = () =>
    apiClient.get("/api/users/admins/", auth()).then(r => setAdmins(r.data)).catch(() => {});

  const loadAllUsers = () =>
    apiClient.get("/api/users/all/", auth()).then(r => setAllUsers(r.data)).catch(() => {});

  const openEditUser = (u: any) => {
    setEditForm({
      first_name: u.first_name || '',
      last_name:  u.last_name  || '',
      full_name:  u.name       || '',
      email:      u.email      || '',
      phone:      u.phone      || '',
      password:   '',
    });
    setEditPwd(false);
    setEditUser(u);
  };

  const handleSaveUser = async () => {
    if (!editUser) return;
    setEditSaving(true);
    try {
      const payload: any = {};
      if (editUser.type === 'student') {
        if (editForm.full_name) payload.full_name = editForm.full_name;
        if (editForm.email)     payload.email     = editForm.email;
        if (editForm.phone)     payload.phone     = editForm.phone;
      } else {
        if (editForm.first_name !== undefined) payload.first_name = editForm.first_name;
        if (editForm.last_name  !== undefined) payload.last_name  = editForm.last_name;
        if (editForm.email)                    payload.email      = editForm.email;
        if (editUser.type === 'imam' && editForm.phone !== undefined) payload.phone = editForm.phone;
      }
      if (editForm.password) payload.password = editForm.password;
      await apiClient.patch(`/api/users/all/${editUser.type}/${editUser.id}/`, payload, auth());
      showToast('success', 'تم تحديث المستخدم.');
      setEditUser(null);
      loadAllUsers();
    } catch (e: any) {
      showToast('error', e?.response?.data?.error || 'فشل التحديث.');
    } finally { setEditSaving(false); }
  };

  const handleDeleteUser = async (u: any) => {
    if (!confirm(`حذف المستخدم "${u.name || u.username}"؟ لا يمكن التراجع عن هذا الإجراء.`)) return;
    try {
      await apiClient.delete(`/api/users/all/${u.type}/${u.id}/`, auth());
      showToast('success', 'تم حذف المستخدم.');
      loadAllUsers();
    } catch (e: any) {
      showToast('error', e?.response?.data?.error || 'فشل الحذف.');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.patch("/api/settings/smtp/", config, auth());
      showToast("success", "تم حفظ إعدادات البريد.");
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل الحفظ."); }
    finally { setSaving(false); }
  };

  const handleTest = async () => {
    if (!testEmail) { showToast("error", "أدخل بريدًا للاختبار."); return; }
    setTesting(true);
    try {
      const res = await apiClient.post("/api/settings/smtp/test/", { to_email: testEmail }, auth());
      showToast("success", res.data.message || "تم الإرسال!");
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل الإرسال."); }
    finally { setTesting(false); }
  };

  const openNew = () => { setAdminForm({ ...EMPTY_ADMIN }); setAdminPwd(false); setAdminModal('new'); };
  const openEdit = (a: any) => {
    setAdminForm({ username: a.username, first_name: a.first_name || '', last_name: a.last_name || '', email: a.email || '', password: '' });
    setAdminPwd(false);
    setAdminModal(a);
  };

  const handleSaveAdmin = async () => {
    setAdminSaving(true);
    try {
      if (adminModal === 'new') {
        if (!adminForm.username || adminForm.password.length < 6) {
          showToast("error", "اسم المستخدم وكلمة المرور (6 أحرف+) مطلوبان."); setAdminSaving(false); return;
        }
        await apiClient.post("/api/users/admins/", adminForm, auth());
        showToast("success", "تم إنشاء حساب المدير.");
      } else {
        const payload: any = { first_name: adminForm.first_name, last_name: adminForm.last_name, email: adminForm.email };
        if (adminForm.password) payload.password = adminForm.password;
        await apiClient.patch(`/api/users/admins/${adminModal.id}/`, payload, auth());
        showToast("success", "تم تحديث الحساب.");
      }
      setAdminModal(null); loadAdmins();
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشلت العملية."); }
    finally { setAdminSaving(false); }
  };

  const handleDeleteAdmin = async (id: number) => {
    if (!confirm("حذف هذا المدير؟")) return;
    try {
      await apiClient.delete(`/api/users/admins/${id}/`, auth());
      showToast("success", "تم الحذف."); loadAdmins();
    } catch (e: any) { showToast("error", e?.response?.data?.error || "فشل الحذف."); }
  };

  const af = (f: string) => (e: any) => setAdminForm(p => ({ ...p, [f]: e.target.value }));

  // ── Homepage handlers ──
  const loadSlides = () =>
    apiClient.get("/api/carousel/", auth()).then(r => setSlides(r.data)).catch(() => {});

  const handleImgUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("image", file);
        fd.append("alt_text", file.name.replace(/\.[^.]+$/, ""));
        fd.append("order", String(slides.length));
        await apiClient.post("/api/carousel/", fd, { headers: { ...auth().headers, "Content-Type": "multipart/form-data" } });
      }
      showToast("success", "تم رفع الصور بنجاح."); loadSlides();
    } catch { showToast("error", "فشل رفع الصورة."); }
    finally { setUploading(false); if (imgRef.current) imgRef.current.value = ""; }
  };

  const handleVideoUpload = async (file: File | null) => {
    if (!file) return;
    setVidUploading(true);
    try {
      const fd = new FormData();
      fd.append("video_file", file);
      const res = await apiClient.patch("/api/settings/site/", fd, { headers: { ...auth().headers, "Content-Type": "multipart/form-data" } });
      setSiteSettings(res.data);
      showToast("success", "تم رفع الفيديو بنجاح.");
    } catch { showToast("error", "فشل رفع الفيديو."); }
    finally { setVidUploading(false); if (vidRef.current) vidRef.current.value = ""; }
  };

  const deleteVideo = async () => {
    if (!confirm("هل تريد حذف الفيديو المرفوع؟")) return;
    try {
      await apiClient.delete("/api/settings/site/video/", auth());
      setSiteSettings(p => ({ ...p, video_file_url: "" }));
      showToast("success", "تم حذف الفيديو.");
    } catch { showToast("error", "فشل الحذف."); }
  };

  const toggleSlideActive = async (slide: any) => {
    try {
      await apiClient.patch(`/api/carousel/${slide.id}/`, { is_active: !slide.is_active }, auth());
      setSlides(prev => prev.map(s => s.id === slide.id ? { ...s, is_active: !s.is_active } : s));
    } catch { showToast("error", "فشل التحديث."); }
  };

  const updateAlt = async (slide: any, alt_text: string) => {
    try { await apiClient.patch(`/api/carousel/${slide.id}/`, { alt_text }, auth()); }
    catch { showToast("error", "فشل الحفظ."); }
  };

  const deleteSlide = async (id: number) => {
    if (!confirm("هل تريد حذف هذه الشريحة؟")) return;
    try {
      await apiClient.delete(`/api/carousel/${id}/`, auth());
      setSlides(prev => prev.filter(s => s.id !== id));
      showToast("success", "تم حذف الشريحة.");
    } catch { showToast("error", "فشل الحذف."); }
  };

  const moveSlide = async (idx: number, dir: -1 | 1) => {
    const next = [...slides]; const t = idx + dir;
    if (t < 0 || t >= next.length) return;
    [next[idx], next[t]] = [next[t], next[idx]];
    setSlides(next);
    try { await apiClient.post("/api/carousel/reorder/", { ids: next.map(s => s.id) }, auth()); }
    catch { showToast("error", "فشل الترتيب."); loadSlides(); }
  };

  const saveSiteSettings = async () => {
    setSiteSaving(true);
    try {
      const res = await apiClient.patch("/api/settings/site/", { video_url: siteSettings.video_url, video_title: siteSettings.video_title, video_subtitle: siteSettings.video_subtitle }, auth());
      setSiteSettings(res.data);
      showToast("success", "تم حفظ الإعدادات.");
    } catch { showToast("error", "فشل الحفظ."); }
    finally { setSiteSaving(false); }
  };

  const getYtId = (url: string) => {
    const m = url?.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([-\w]{11})/);
    return m ? m[1] : null;
  };

  return (
    <PageShell sidebar={<AdminSidebar />} title="الإعدادات">
      <Toast toast={toast} />
      <div className="mb-6">
        <h1 className="text-2xl font-black text-neutral-900">الإعدادات</h1>
        <p className="text-neutral-500 text-sm">إعدادات النظام وإدارة المديرين</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-neutral-100 rounded-2xl p-1 w-fit mb-6">
        {[
          { key: 'smtp',   label: 'إعدادات البريد', icon: Mail   },
          { key: 'admins', label: 'المديرون',        icon: Shield },
          { key: 'homepage', label: 'الصفحة الرئيسية', icon: Home   },
          { key: 'users',    label: 'المستخدمون',       icon: Users  },
        ].map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key as any)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition ${
              tab === key ? 'bg-white text-purple shadow-sm' : 'text-neutral-500 hover:text-neutral-700'
            }`}>
            <Icon size={15} />{label}
          </button>
        ))}
      </div>

      {/* ── SMTP tab ── */}
      {tab === 'smtp' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-[24px] border border-neutral-200 p-6 space-y-5">
            <h2 className="text-base font-black text-neutral-900">إعدادات الخادم</h2>
            {[
              { label: 'خادم SMTP', key: 'host', placeholder: 'smtp.gmail.com' },
              { label: 'اسم المستخدم', key: 'username', placeholder: 'you@gmail.com' },
              { label: 'عنوان المُرسِل', key: 'from_email', placeholder: 'Institut <you@gmail.com>' },
            ].map(({ label, key, placeholder }) => (
              <div key={key}>
                <label className="block text-sm font-bold text-neutral-600 mb-1.5">{label}</label>
                <input value={(config as any)[key]} onChange={e => setConfig({ ...config, [key]: e.target.value })}
                  placeholder={placeholder}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-neutral-600 mb-1.5">المنفذ</label>
                <input type="number" value={config.port} onChange={e => setConfig({ ...config, port: +e.target.value })}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <div onClick={() => setConfig({ ...config, use_tls: !config.use_tls })}
                    className={`w-10 h-5 rounded-full transition-colors ${config.use_tls ? 'bg-purple' : 'bg-neutral-300'} relative`}>
                    <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${config.use_tls ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </div>
                  <span className="text-sm font-bold text-neutral-600">TLS</span>
                </label>
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">كلمة المرور / App Password</label>
              <div className="relative">
                <input type={showPwd ? 'text' : 'password'} value={config.password}
                  onChange={e => setConfig({ ...config, password: e.target.value })}
                  placeholder="كلمة المرور أو App Password"
                  className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 pl-10" />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600">
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {config.updated_at && <p className="text-xs text-neutral-400">آخر تحديث: {new Date(config.updated_at).toLocaleString('ar')}</p>}
            <button onClick={handleSave} disabled={saving}
              className="w-full flex items-center justify-center gap-2 bg-purple text-white py-3 rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
            </button>
          </div>

          <div className="bg-white rounded-[24px] border border-neutral-200 p-6 space-y-5 self-start">
            <h2 className="text-base font-black text-neutral-900">اختبار الإعدادات</h2>
            <p className="text-sm text-neutral-500">أرسل رسالة اختبارية للتأكد من صحة إعدادات SMTP.</p>
            <div>
              <label className="block text-sm font-bold text-neutral-600 mb-1.5">إرسال اختبار إلى</label>
              <input type="email" value={testEmail} onChange={e => setTestEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full border border-neutral-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
            </div>
            <button onClick={handleTest} disabled={testing}
              className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-white py-3 rounded-xl font-bold text-sm hover:bg-emerald-600 disabled:opacity-60 transition">
              {testing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {testing ? 'جارٍ الإرسال...' : 'إرسال رسالة اختبار'}
            </button>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700 font-medium" dir="rtl">
              <p className="font-bold mb-1">ملاحظة Gmail:</p>
              <p>استخدم <strong>App Password</strong> وليس كلمة المرور العادية.</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Admins tab ── */}
      {tab === 'admins' && (
        <div>
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm text-neutral-500">حسابات المديرين تملك صلاحيات كاملة على النظام</p>
            <button onClick={openNew}
              className="flex items-center gap-2 bg-purple text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-purple/90 transition">
              <Plus size={16} />مدير جديد
            </button>
          </div>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {admins.map(a => (
              <div key={a.id} className="bg-white rounded-[20px] border border-neutral-200 p-5 flex items-center gap-4">
                <div className="w-12 h-12 bg-purple/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <Shield size={20} className="text-purple" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-neutral-900 truncate">{a.first_name} {a.last_name} {!a.first_name && a.username}</p>
                  <p className="text-xs text-neutral-500 truncate">{a.email || a.username}</p>
                  <p className="text-xs text-purple font-bold">مدير النظام</p>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <button onClick={() => openEdit(a)}
                    className="p-2 text-neutral-400 hover:text-purple hover:bg-purple/10 rounded-lg transition">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => handleDeleteAdmin(a.id)}
                    className="p-2 text-neutral-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            {admins.length === 0 && (
              <div className="col-span-3 text-center py-12 text-neutral-400 font-bold">لا يوجد مديرون.</div>
            )}
          </div>
        </div>
      )}


      {/* ── Homepage tab ── */}
      {tab === 'homepage' && (
        <div className="space-y-6">
          <input ref={imgRef} type="file" accept="image/*" multiple className="hidden"
            onChange={e => handleImgUpload(e.target.files)} />
          <input ref={vidRef} type="file" accept="video/*" className="hidden"
            onChange={e => handleVideoUpload(e.target.files?.[0] || null)} />

          {/* Carousel */}
          <div className="bg-white rounded-[24px] border border-neutral-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-black text-neutral-900 flex items-center gap-2"><Image size={16} />الكاروسيل</h2>
                <p className="text-xs text-neutral-400 mt-0.5">{slides.length} شريحة</p>
              </div>
              <button onClick={() => imgRef.current?.click()} disabled={uploading}
                className="flex items-center gap-2 px-4 py-2 bg-purple text-white rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}رفع صور
              </button>
            </div>
            {slides.length === 0 ? (
              <div onClick={() => imgRef.current?.click()}
                className="border-2 border-dashed border-neutral-200 rounded-2xl p-10 text-center cursor-pointer hover:border-purple/40 transition">
                <Image size={32} className="text-neutral-300 mx-auto mb-2" />
                <p className="text-neutral-400 font-bold text-sm">انقر لرفع الصور</p>
              </div>
            ) : (
              <div className="space-y-3">
                {slides.map((slide, idx) => (
                  <div key={slide.id}
                    className={`flex items-center gap-3 p-3 rounded-2xl border-2 transition ${slide.is_active ? "border-neutral-200" : "border-neutral-100 bg-neutral-50 opacity-60"}`}>
                    <img src={slide.image_url} alt={slide.alt_text} className="w-20 h-14 object-cover rounded-xl flex-shrink-0 bg-neutral-100" />
                    <input defaultValue={slide.alt_text} onBlur={e => updateAlt(slide, e.target.value)}
                      placeholder="النص البديل..." className="flex-1 text-sm font-bold border border-neutral-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-purple/30" />
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button onClick={() => moveSlide(idx, -1)} disabled={idx === 0} className="p-1.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 rounded-lg"><ChevronUp size={15} /></button>
                      <button onClick={() => moveSlide(idx, 1)} disabled={idx === slides.length - 1} className="p-1.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 rounded-lg"><ChevronDown size={15} /></button>
                      <button onClick={() => toggleSlideActive(slide)} className={`p-1.5 rounded-lg transition ${slide.is_active ? "text-emerald-600 hover:bg-emerald-50" : "text-neutral-400 hover:bg-neutral-100"}`}>
                        {slide.is_active ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                      <button onClick={() => deleteSlide(slide.id)} className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"><Trash2 size={15} /></button>
                    </div>
                  </div>
                ))}
                <button onClick={() => imgRef.current?.click()}
                  className="w-full py-3 border-2 border-dashed border-neutral-200 rounded-2xl text-neutral-400 font-bold text-sm hover:border-purple/40 hover:text-purple transition flex items-center justify-center gap-2">
                  <Plus size={14} />إضافة المزيد
                </button>
              </div>
            )}
          </div>

          {/* Video */}
          <div className="bg-white rounded-[24px] border border-neutral-200 p-6">
            <h2 className="text-base font-black text-neutral-900 flex items-center gap-2 mb-5"><Video size={16} />قسم الفيديو</h2>
            <div className="flex gap-2 mb-5 bg-neutral-100 rounded-2xl p-1 w-fit">
              <button onClick={() => setVideoSource("url")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition ${videoSource === "url" ? "bg-white shadow text-purple" : "text-neutral-500 hover:text-neutral-700"}`}>
                <Link2 size={14} />رابط YouTube
              </button>
              <button onClick={() => setVideoSource("file")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition ${videoSource === "file" ? "bg-white shadow text-purple" : "text-neutral-500 hover:text-neutral-700"}`}>
                <Film size={14} />رفع فيديو
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-5">
              <div className="space-y-4">
                {videoSource === "url" && (
                  <div>
                    <label className="block text-xs font-black text-neutral-500 mb-1.5">رابط YouTube</label>
                    <input value={siteSettings.video_url} onChange={e => setSiteSettings(p => ({ ...p, video_url: e.target.value }))}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                  </div>
                )}
                {videoSource === "file" && (
                  <div>
                    <label className="block text-xs font-black text-neutral-500 mb-1.5">ملف الفيديو</label>
                    {siteSettings.video_file_url ? (
                      <div className="border border-neutral-200 rounded-2xl p-3 space-y-2">
                        <video src={siteSettings.video_file_url} controls className="w-full rounded-xl max-h-36 bg-black" />
                        <div className="flex gap-2">
                          <button onClick={() => vidRef.current?.click()} disabled={vidUploading}
                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 border border-neutral-200 rounded-xl font-bold text-sm text-neutral-600 hover:bg-neutral-50 transition">
                            {vidUploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}استبدال
                          </button>
                          <button onClick={deleteVideo}
                            className="px-3 py-2 bg-red-50 text-red-500 rounded-xl font-bold text-sm hover:bg-red-100 transition flex items-center gap-1">
                            <Trash2 size={13} />حذف
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div onClick={() => vidRef.current?.click()}
                        className="border-2 border-dashed border-neutral-200 rounded-2xl p-8 text-center cursor-pointer hover:border-purple/40 transition">
                        {vidUploading ? (
                          <div className="flex flex-col items-center gap-2">
                            <Loader2 size={24} className="animate-spin text-purple" />
                            <p className="text-sm font-bold text-purple">جارٍ الرفع...</p>
                          </div>
                        ) : (
                          <>
                            <Upload size={24} className="text-neutral-300 mx-auto mb-2" />
                            <p className="text-neutral-400 font-bold text-sm">انقر لرفع فيديو</p>
                            <p className="text-neutral-300 text-xs mt-1">MP4 · WebM · MOV</p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1.5">عنوان القسم</label>
                  <input value={siteSettings.video_title} onChange={e => setSiteSettings(p => ({ ...p, video_title: e.target.value }))}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                </div>
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1.5">وصف القسم</label>
                  <textarea value={siteSettings.video_subtitle} onChange={e => setSiteSettings(p => ({ ...p, video_subtitle: e.target.value }))} rows={2}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 resize-none" />
                </div>
                <button onClick={saveSiteSettings} disabled={siteSaving}
                  className="flex items-center gap-2 px-5 py-2.5 bg-purple text-white rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
                  {siteSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}حفظ
                </button>
              </div>
              <div>
                <label className="block text-xs font-black text-neutral-500 mb-1.5">معاينة</label>
                <div className="aspect-video rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200 flex items-center justify-center">
                  {videoSource === "file" && siteSettings.video_file_url ? (
                    <video src={siteSettings.video_file_url} controls className="w-full h-full object-cover" />
                  ) : videoSource === "url" && getYtId(siteSettings.video_url) ? (
                    <img src={`https://img.youtube.com/vi/${getYtId(siteSettings.video_url)}/hqdefault.jpg`} alt="معاينة" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center text-neutral-400 p-4">
                      <Video size={28} className="mx-auto mb-2 opacity-40" />
                      <p className="text-xs font-bold">المعاينة ستظهر هنا</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* ── Users tab ── */}
      {tab === 'users' && (
        <div>
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm text-neutral-500">{allUsers.length} مستخدم</p>
            <div className="relative">
              <input
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                type="search" placeholder="بحث بالاسم أو البريد..."
                className="border border-neutral-200 rounded-xl px-4 py-2.5 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-purple/30 pr-9"
              />
              <Users size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            </div>
          </div>
          <div className="bg-white rounded-[24px] border border-neutral-200 overflow-hidden">
            <table className="w-full text-sm" dir="rtl">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50">
                  <th className="text-right px-5 py-3 font-black text-neutral-500 text-xs">الاسم</th>
                  <th className="text-right px-5 py-3 font-black text-neutral-500 text-xs">البريد</th>
                  <th className="text-right px-5 py-3 font-black text-neutral-500 text-xs">الدور</th>
                  <th className="text-right px-5 py-3 font-black text-neutral-500 text-xs">الحالة</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {allUsers
                  .filter(u => {
                    const q = userSearch.toLowerCase();
                    return !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.username?.toLowerCase().includes(q);
                  })
                  .map(u => (
                    <tr key={`${u.type}-${u.id}`} className="hover:bg-neutral-50 transition">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-black flex-shrink-0 ${
                            u.type === 'admin' ? 'bg-purple' : u.type === 'imam' ? 'bg-emerald-500' : 'bg-blue-500'
                          }`}>
                            {(u.name || u.username || '?')[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-neutral-900 text-sm">{u.name || u.username}</p>
                            {u.username && <p className="text-xs text-neutral-400">@{u.username}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-neutral-600">{u.email || '—'}</td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-black ${
                          u.type === 'admin'   ? 'bg-purple/10 text-purple' :
                          u.type === 'imam'    ? 'bg-emerald-100 text-emerald-700' :
                                                 'bg-blue-100 text-blue-700'
                        }`}>
                          {u.role_label}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-bold ${u.is_active ? 'text-emerald-600' : 'text-neutral-400'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-500' : 'bg-neutral-300'}`} />
                          {u.is_active ? 'نشط' : 'غير نشط'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <button onClick={() => openEditUser(u)}
                            className="p-1.5 text-neutral-400 hover:text-purple hover:bg-purple/10 rounded-lg transition">
                            <Pencil size={14} />
                          </button>
                          <button onClick={() => handleDeleteUser(u)}
                            className="p-1.5 text-neutral-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                {allUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-neutral-400 font-bold">لا يوجد مستخدمون.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}


      {/* ── Edit user modal ── */}
      {editUser !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-neutral-900">تعديل المستخدم</h2>
              <button onClick={() => setEditUser(null)} className="text-neutral-400 hover:text-neutral-600">
                <X size={18} />
              </button>
            </div>
            <div className="flex items-center gap-3 mb-1">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-black ${
                editUser.type === 'admin' ? 'bg-purple' : editUser.type === 'imam' ? 'bg-emerald-500' : 'bg-blue-500'
              }`}>
                {(editUser.name || editUser.username || '?')[0].toUpperCase()}
              </div>
              <div>
                <p className="font-bold text-sm text-neutral-900">{editUser.name || editUser.username}</p>
                <span className={`text-xs font-black px-2 py-0.5 rounded-full ${
                  editUser.type === 'admin' ? 'bg-purple/10 text-purple' : editUser.type === 'imam' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                }`}>{editUser.role_label}</span>
              </div>
            </div>

            {editUser.type === 'student' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1">الاسم الكامل</label>
                  <input value={editForm.full_name} onChange={e => setEditForm((p: any) => ({ ...p, full_name: e.target.value }))}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                </div>
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1">البريد الإلكتروني</label>
                  <input type="email" value={editForm.email} onChange={e => setEditForm((p: any) => ({ ...p, email: e.target.value }))}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                </div>
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1">الهاتف</label>
                  <input value={editForm.phone} onChange={e => setEditForm((p: any) => ({ ...p, phone: e.target.value }))}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-black text-neutral-500 mb-1">الاسم الأول</label>
                    <input value={editForm.first_name} onChange={e => setEditForm((p: any) => ({ ...p, first_name: e.target.value }))}
                      className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-neutral-500 mb-1">اللقب</label>
                    <input value={editForm.last_name} onChange={e => setEditForm((p: any) => ({ ...p, last_name: e.target.value }))}
                      className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1">البريد الإلكتروني</label>
                  <input type="email" value={editForm.email} onChange={e => setEditForm((p: any) => ({ ...p, email: e.target.value }))}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                </div>
                {editUser.type === 'imam' && (
                  <div>
                    <label className="block text-xs font-black text-neutral-500 mb-1">الهاتف</label>
                    <input value={editForm.phone} onChange={e => setEditForm((p: any) => ({ ...p, phone: e.target.value }))}
                      className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-black text-neutral-500 mb-1">كلمة مرور جديدة (اختياري)</label>
              <div className="relative">
                <input type={editPwd ? 'text' : 'password'} value={editForm.password}
                  onChange={e => setEditForm((p: any) => ({ ...p, password: e.target.value }))}
                  placeholder="اتركها فارغة للإبقاء على الحالية"
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 pl-9" />
                <button type="button" onClick={() => setEditPwd(!editPwd)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400">
                  {editPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button onClick={handleSaveUser} disabled={editSaving}
                className="flex-1 bg-purple text-white py-3 rounded-xl font-bold text-sm disabled:opacity-60 hover:bg-purple/90 transition">
                {editSaving ? 'جارٍ الحفظ...' : 'حفظ'}
              </button>
              <button onClick={() => setEditUser(null)}
                className="flex-1 bg-neutral-100 text-neutral-700 py-3 rounded-xl font-bold text-sm hover:bg-neutral-200 transition">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Admin modal (new / edit) ── */}
      {adminModal !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-[24px] w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-black text-neutral-900">
              {adminModal === 'new' ? 'مدير جديد' : 'تعديل المدير'}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-neutral-500 mb-1">الاسم الأول</label>
                <input value={adminForm.first_name} onChange={af('first_name')}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
              <div>
                <label className="block text-xs font-black text-neutral-500 mb-1">اللقب</label>
                <input value={adminForm.last_name} onChange={af('last_name')}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-black text-neutral-500 mb-1">اسم المستخدم</label>
              <input value={adminForm.username} onChange={af('username')} disabled={adminModal !== 'new'}
                className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 disabled:bg-neutral-50 disabled:text-neutral-400" />
            </div>
            <div>
              <label className="block text-xs font-black text-neutral-500 mb-1">البريد الإلكتروني</label>
              <input type="email" value={adminForm.email} onChange={af('email')}
                className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
            </div>
            <div>
              <label className="block text-xs font-black text-neutral-500 mb-1">
                {adminModal === 'new' ? 'كلمة المرور (6 أحرف+)' : 'كلمة المرور الجديدة (اتركها فارغة للإبقاء)'}
              </label>
              <div className="relative">
                <input type={adminPwd ? 'text' : 'password'} value={adminForm.password} onChange={af('password')}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 pl-9" />
                <button type="button" onClick={() => setAdminPwd(!adminPwd)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400">
                  {adminPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            {adminModal === 'new' && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 font-bold">
                تحذير: حسابات المديرين تملك صلاحيات كاملة. شارك بيانات الدخول بحذر.
              </div>
            )}
            <div className="flex gap-3 pt-1">
              <button onClick={handleSaveAdmin} disabled={adminSaving}
                className="flex-1 bg-purple text-white py-3 rounded-xl font-bold text-sm disabled:opacity-60 hover:bg-purple/90 transition">
                {adminSaving ? 'جارٍ الحفظ...' : 'حفظ'}
              </button>
              <button onClick={() => setAdminModal(null)}
                className="flex-1 bg-neutral-100 text-neutral-700 py-3 rounded-xl font-bold text-sm hover:bg-neutral-200 transition">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
