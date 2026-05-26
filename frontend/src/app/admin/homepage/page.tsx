"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Trash2, Loader2, Image, Video, ChevronUp, ChevronDown,
  Eye, EyeOff, Save, Upload, X, Link2, Film,
} from "lucide-react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PageShell, Toast } from "@/components/PageShell";
import { apiClient } from "@/lib/api";

function getYouTubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/))([-\w]{11})/);
  return m ? m[1] : null;
}

export default function AdminHomepagePage() {
  const router   = useRouter();
  const imgRef   = useRef<HTMLInputElement>(null);
  const vidRef   = useRef<HTMLInputElement>(null);

  const [slides, setSlides]         = useState<any[]>([]);
  const [settings, setSettings]     = useState({
    video_url: "", video_file_url: "", video_title: "كيفية التسجيل في الموقع",
    video_subtitle: "شاهد خطوات التسجيل بالتفصيل وإنشاء حسابك وإرسال طلب التسجيل بسهولة",
  });
  const [videoSource, setVideoSource] = useState<"url" | "file">("url");
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [vidUploading, setVidUploading] = useState(false);
  const [toast, setToast]           = useState<any>(null);

  const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("admin_token")}` } });
  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, message: msg }); setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!localStorage.getItem("admin_token")) { router.push("/admin/login"); return; }
    Promise.all([
      apiClient.get("/api/carousel/", auth()),
      apiClient.get("/api/settings/site/", auth()),
    ]).then(([c, s]) => {
      setSlides(c.data);
      setSettings(s.data);
      if (s.data.video_file_url) setVideoSource("file");
    }).catch(() => router.push("/admin/login"))
      .finally(() => setLoading(false));
  }, []);

  const loadSlides = () =>
    apiClient.get("/api/carousel/", auth()).then(r => setSlides(r.data)).catch(() => {});

  // ── Carousel upload ──
  const handleImgUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("image", file);
        fd.append("alt_text", file.name.replace(/\.[^.]+$/, ""));
        fd.append("order", String(slides.length));
        await apiClient.post("/api/carousel/", fd, {
          headers: { ...auth().headers, "Content-Type": "multipart/form-data" },
        });
      }
      showToast("success", "تم رفع الصور بنجاح."); loadSlides();
    } catch { showToast("error", "فشل رفع الصورة."); }
    finally { setUploading(false); if (imgRef.current) imgRef.current.value = ""; }
  };

  // ── Video file upload ──
  const handleVideoUpload = async (file: File | null) => {
    if (!file) return;
    setVidUploading(true);
    try {
      const fd = new FormData();
      fd.append("video_file", file);
      const res = await apiClient.patch("/api/settings/site/", fd, {
        headers: { ...auth().headers, "Content-Type": "multipart/form-data" },
      });
      setSettings(res.data);
      showToast("success", "تم رفع الفيديو بنجاح.");
    } catch { showToast("error", "فشل رفع الفيديو."); }
    finally { setVidUploading(false); if (vidRef.current) vidRef.current.value = ""; }
  };

  // ── Delete uploaded video ──
  const deleteVideo = async () => {
    if (!confirm("هل تريد حذف الفيديو المرفوع؟")) return;
    try {
      await apiClient.delete("/api/settings/site/video/", auth());
      setSettings(p => ({ ...p, video_file_url: "" }));
      showToast("success", "تم حذف الفيديو.");
    } catch { showToast("error", "فشل الحذف."); }
  };

  const toggleActive = async (slide: any) => {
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
    const newSlides = [...slides];
    const target = idx + dir;
    if (target < 0 || target >= newSlides.length) return;
    [newSlides[idx], newSlides[target]] = [newSlides[target], newSlides[idx]];
    setSlides(newSlides);
    try { await apiClient.post("/api/carousel/reorder/", { ids: newSlides.map(s => s.id) }, auth()); }
    catch { showToast("error", "فشل الترتيب."); loadSlides(); }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const res = await apiClient.patch("/api/settings/site/", {
        video_url: settings.video_url,
        video_title: settings.video_title,
        video_subtitle: settings.video_subtitle,
      }, auth());
      setSettings(res.data);
      showToast("success", "تم حفظ الإعدادات.");
    } catch { showToast("error", "فشل الحفظ."); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-purple border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const ytId = getYouTubeId(settings.video_url);

  return (
    <PageShell sidebar={<AdminSidebar />} title="الصفحة الرئيسية">
      <Toast toast={toast} />
      <div className="max-w-4xl mx-auto space-y-8" dir="rtl">

        {/* ── Carousel ── */}
        <div className="bg-white rounded-[24px] border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-black text-neutral-900 flex items-center gap-2">
                <Image size={18} />الكاروسيل
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">{slides.length} شريحة</p>
            </div>
            <button onClick={() => imgRef.current?.click()} disabled={uploading}
              className="flex items-center gap-2 px-4 py-2 bg-purple text-white rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
              {uploading ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              رفع صور
            </button>
            <input ref={imgRef} type="file" accept="image/*" multiple className="hidden"
              onChange={e => handleImgUpload(e.target.files)} />
          </div>

          {slides.length === 0 ? (
            <div onClick={() => imgRef.current?.click()}
              className="border-2 border-dashed border-neutral-200 rounded-2xl p-12 text-center cursor-pointer hover:border-purple/40 transition">
              <Image size={36} className="text-neutral-300 mx-auto mb-3" />
              <p className="text-neutral-400 font-bold text-sm">انقر لرفع الصور</p>
            </div>
          ) : (
            <div className="space-y-3">
              {slides.map((slide, idx) => (
                <div key={slide.id}
                  className={`flex items-center gap-3 p-3 rounded-2xl border-2 transition ${slide.is_active ? "border-neutral-200" : "border-neutral-100 bg-neutral-50 opacity-60"}`}>
                  <img src={slide.image_url} alt={slide.alt_text}
                    className="w-20 h-14 object-cover rounded-xl flex-shrink-0 bg-neutral-100" />
                  <input defaultValue={slide.alt_text} onBlur={e => updateAlt(slide, e.target.value)}
                    placeholder="النص البديل..."
                    className="flex-1 text-sm font-bold border border-neutral-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-purple/30" />
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => moveSlide(idx, -1)} disabled={idx === 0}
                      className="p-1.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 rounded-lg">
                      <ChevronUp size={16} /></button>
                    <button onClick={() => moveSlide(idx, 1)} disabled={idx === slides.length - 1}
                      className="p-1.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 rounded-lg">
                      <ChevronDown size={16} /></button>
                    <button onClick={() => toggleActive(slide)}
                      className={`p-1.5 rounded-lg transition ${slide.is_active ? "text-emerald-600 hover:bg-emerald-50" : "text-neutral-400 hover:bg-neutral-100"}`}>
                      {slide.is_active ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                    <button onClick={() => deleteSlide(slide.id)}
                      className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition">
                      <Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
              <button onClick={() => imgRef.current?.click()}
                className="w-full py-3 border-2 border-dashed border-neutral-200 rounded-2xl text-neutral-400 font-bold text-sm hover:border-purple/40 hover:text-purple transition flex items-center justify-center gap-2">
                <Plus size={15} />إضافة المزيد
              </button>
            </div>
          )}
        </div>

        {/* ── Video Section ── */}
        <div className="bg-white rounded-[24px] border border-neutral-200 p-6">
          <h2 className="text-lg font-black text-neutral-900 flex items-center gap-2 mb-5">
            <Video size={18} />قسم الفيديو
          </h2>

          {/* Source toggle */}
          <div className="flex gap-2 mb-5 bg-neutral-100 rounded-2xl p-1 w-fit">
            <button onClick={() => setVideoSource("url")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition ${videoSource === "url" ? "bg-white shadow text-purple" : "text-neutral-500 hover:text-neutral-700"}`}>
              <Link2 size={15} />رابط YouTube
            </button>
            <button onClick={() => setVideoSource("file")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition ${videoSource === "file" ? "bg-white shadow text-purple" : "text-neutral-500 hover:text-neutral-700"}`}>
              <Film size={15} />رفع فيديو
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div className="space-y-4">

              {/* YouTube URL */}
              {videoSource === "url" && (
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1.5">رابط YouTube</label>
                  <input value={settings.video_url}
                    onChange={e => setSettings(p => ({ ...p, video_url: e.target.value }))}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
                </div>
              )}

              {/* Video file upload */}
              {videoSource === "file" && (
                <div>
                  <label className="block text-xs font-black text-neutral-500 mb-1.5">ملف الفيديو</label>
                  {settings.video_file_url ? (
                    <div className="border border-neutral-200 rounded-2xl p-3 space-y-2">
                      <video src={settings.video_file_url} controls
                        className="w-full rounded-xl max-h-40 bg-black" />
                      <div className="flex gap-2">
                        <button onClick={() => vidRef.current?.click()} disabled={vidUploading}
                          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 border border-neutral-200 rounded-xl font-bold text-sm text-neutral-600 hover:bg-neutral-50 transition">
                          {vidUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                          استبدال
                        </button>
                        <button onClick={deleteVideo}
                          className="px-3 py-2 bg-red-50 text-red-500 rounded-xl font-bold text-sm hover:bg-red-100 transition flex items-center gap-1">
                          <Trash2 size={14} />حذف
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div onClick={() => vidRef.current?.click()}
                      className="border-2 border-dashed border-neutral-200 rounded-2xl p-8 text-center cursor-pointer hover:border-purple/40 transition">
                      {vidUploading ? (
                        <div className="flex flex-col items-center gap-2">
                          <Loader2 size={28} className="animate-spin text-purple" />
                          <p className="text-sm font-bold text-purple">جارٍ الرفع...</p>
                        </div>
                      ) : (
                        <>
                          <Upload size={28} className="text-neutral-300 mx-auto mb-2" />
                          <p className="text-neutral-400 font-bold text-sm">انقر لرفع ملف فيديو</p>
                          <p className="text-neutral-300 text-xs mt-1">MP4, WebM, MOV</p>
                        </>
                      )}
                    </div>
                  )}
                  <input ref={vidRef} type="file" accept="video/*" className="hidden"
                    onChange={e => handleVideoUpload(e.target.files?.[0] || null)} />
                </div>
              )}

              <div>
                <label className="block text-xs font-black text-neutral-500 mb-1.5">عنوان القسم</label>
                <input value={settings.video_title}
                  onChange={e => setSettings(p => ({ ...p, video_title: e.target.value }))}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30" />
              </div>
              <div>
                <label className="block text-xs font-black text-neutral-500 mb-1.5">وصف القسم</label>
                <textarea value={settings.video_subtitle}
                  onChange={e => setSettings(p => ({ ...p, video_subtitle: e.target.value }))}
                  rows={2}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple/30 resize-none" />
              </div>

              <button onClick={saveSettings} disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-purple text-white rounded-xl font-bold text-sm hover:bg-purple/90 disabled:opacity-60 transition">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                حفظ
              </button>
            </div>

            {/* Preview */}
            <div>
              <label className="block text-xs font-black text-neutral-500 mb-1.5">معاينة</label>
              <div className="aspect-video rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200 flex items-center justify-center">
                {videoSource === "file" && settings.video_file_url ? (
                  <video src={settings.video_file_url} controls className="w-full h-full object-cover" />
                ) : videoSource === "url" && ytId ? (
                  <img src={`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`}
                    alt="معاينة" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center text-neutral-400 p-4">
                    <Video size={32} className="mx-auto mb-2 opacity-40" />
                    <p className="text-xs font-bold">المعاينة ستظهر هنا</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
