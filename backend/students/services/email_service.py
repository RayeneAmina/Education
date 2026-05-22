import resend
import base64
from django.conf import settings


class EmailService:

    @classmethod
    def send_verification_email(cls, to_email: str, full_name: str, verification_link: str) -> bool:
        """Send the email verification link to the student."""
        if not resend.api_key:
            print(f"\n[DEV] Verification link for {to_email}:\n{verification_link}\n")
            return True

        subject = "تأكيد البريد الإلكتروني — برنامج اليوم الواحد"
        html_content = f"""
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="UTF-8"></head>
        <body style="margin:0;padding:0;background:#F9FAFB;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:40px auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;box-shadow:0 4px 24px rgba(0,0,0,0.06);">

            <!-- Header -->
            <div style="background:linear-gradient(135deg,#4F1D95 0%,#7C3AED 100%);padding:40px 32px;text-align:center;">
              <h1 style="color:#FFFFFF;margin:0;font-size:22px;font-weight:900;letter-spacing:-0.5px;">المركز الثقافي الإسلامي لولاية سطيف</h1>
              <p style="color:#DDD6FE;margin-top:8px;font-size:15px;font-weight:bold;">برنامج اليوم الواحد · تسجيلات 2026</p>
            </div>

            <!-- Body -->
            <div style="padding:40px 32px;text-align:right;">
              <p style="font-size:17px;color:#111827;line-height:1.8;margin:0 0 12px;">السلام عليكم ورحمة الله وبركاته،</p>
              <p style="font-size:15px;color:#374151;line-height:1.9;margin:0 0 24px;">
                أخي/أختي الكريم(ة) <strong style="color:#4F1D95;">{full_name}</strong>،<br>
                شكراً لتقديم طلب التسجيل في برنامج اليوم الواحد. لإتمام عملية التسجيل، يرجى الضغط على الزر أدناه لتأكيد بريدكم الإلكتروني.
              </p>

              <!-- CTA Button -->
              <div style="text-align:center;margin:36px 0;">
                <a href="{verification_link}"
                   style="background:linear-gradient(135deg,#4F1D95,#7C3AED);color:#FFFFFF;text-decoration:none;padding:16px 40px;border-radius:12px;font-size:16px;font-weight:900;display:inline-block;letter-spacing:0.3px;">
                  ✉️ تأكيد البريد الإلكتروني وإتمام التسجيل
                </a>
              </div>

              <!-- Warning -->
              <div style="background:#FEF9EC;border-right:4px solid #D4AF37;border-radius:8px;padding:16px;margin-top:24px;">
                <p style="color:#92400E;font-size:13px;margin:0;line-height:1.7;">
                  ⚠️ <strong>تنبيه:</strong> هذا الرابط صالح لمدة <strong>24 ساعة</strong> فقط من وقت الإرسال.
                  إذا لم تقوموا بطلب هذا التسجيل، يمكنكم تجاهل هذا البريد بأمان.
                </p>
              </div>

              <p style="font-size:13px;color:#9CA3AF;margin-top:32px;line-height:1.6;">
                إذا لم يعمل الزر، يمكنكم نسخ الرابط التالي ولصقه في متصفحكم:<br>
                <span style="color:#7C3AED;word-break:break-all;">{verification_link}</span>
              </p>
            </div>

            <!-- Footer -->
            <div style="background:#F3F4F6;padding:20px 32px;text-align:center;border-top:1px solid #E5E7EB;">
              <p style="color:#6B7280;font-size:12px;margin:0;">إدارة برنامج اليوم الواحد — المركز الثقافي الإسلامي لولاية سطيف</p>
            </div>
          </div>
        </body>
        </html>
        """
        try:
            resend.Emails.send({
                "from": settings.DEFAULT_FROM_EMAIL,
                "to": to_email,
                "subject": subject,
                "html": html_content,
            })
            return True
        except Exception as e:
            print(f"[EmailService] Error sending verification email: {e}")
            return False

    @classmethod
    def send_confirmation_email(cls, to_email: str, full_name: str, candidate_code: str, pdf_path: str | None = None) -> bool:
        """Send the official confirmation email with the registration PDF attached."""
        if not resend.api_key:
            print(f"\n[DEV] Confirmation email for {to_email} | Code: {candidate_code} | PDF: {pdf_path}\n")
            return True

        subject = "تأكيد التسجيل النهائي وإرسال استمارة التسجيل"
        html_content = f"""
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="UTF-8"></head>
        <body style="margin:0;padding:0;background:#F9FAFB;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:40px auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;box-shadow:0 4px 24px rgba(0,0,0,0.06);">

            <!-- Header -->
            <div style="background:linear-gradient(135deg,#065F46 0%,#059669 100%);padding:40px 32px;text-align:center;">
              <div style="font-size:48px;margin-bottom:12px;">✅</div>
              <h1 style="color:#FFFFFF;margin:0;font-size:22px;font-weight:900;">تم تأكيد تسجيلكم بنجاح</h1>
              <p style="color:#A7F3D0;margin-top:8px;font-size:14px;">برنامج اليوم الواحد · 2026</p>
            </div>

            <!-- Body -->
            <div style="padding:40px 32px;text-align:right;">
              <p style="font-size:17px;color:#111827;line-height:1.8;margin:0 0 8px;">السلام عليكم ورحمة الله وبركاته،</p>

              <p style="font-size:15px;color:#374151;line-height:1.9;margin:0 0 20px;">
                أخي/أختي الكريم(ة) <strong style="color:#065F46;">{full_name}</strong>،
              </p>

              <p style="font-size:15px;color:#374151;line-height:1.9;margin:0 0 20px;">
                يسرّنا إعلامكم بأنه تم تأكيد تسجيلكم بنجاح في برنامج <strong>"اليوم الواحد"</strong>.
                نبارك لكم قبول طلب التسجيل الأولي، ونرفق لكم استمارة التسجيل الخاصة بكم بصيغة PDF،
                والتي تحتوي على معلوماتكم الشخصية ورقم التسجيل الخاص بكم.
              </p>

              <!-- Candidate Code Box -->
              <div style="background:#F0FDF4;border:2px solid #6EE7B7;border-radius:12px;padding:24px;text-align:center;margin:28px 0;">
                <p style="color:#065F46;font-size:13px;font-weight:bold;margin:0 0 10px;text-transform:uppercase;letter-spacing:1px;">رقم المترشح الخاص بكم</p>
                <div style="font-size:34px;font-weight:900;color:#065F46;letter-spacing:3px;font-family:monospace;">{candidate_code}</div>
                <p style="color:#6B7280;font-size:12px;margin:10px 0 0;">احتفظوا بهذا الرقم للمتابعة والاستفسار</p>
              </div>

              <!-- Important Notice -->
              <div style="background:#FEF9EC;border-right:4px solid #D4AF37;border-radius:8px;padding:18px;margin:24px 0;">
                <p style="color:#92400E;font-size:14px;margin:0;line-height:1.8;font-weight:bold;">
                  📌 يرجى الاحتفاظ بهذه الاستمارة وإحضارها يوم المقابلة.
                </p>
              </div>

              <!-- Interview Reminder -->
              <div style="background:#FEF2F2;border-right:4px solid #EF4444;border-radius:8px;padding:18px;margin:24px 0;">
                <p style="color:#991B1B;font-size:14px;margin:0;line-height:1.8;">
                  <strong>⚠️ تذكير مهم:</strong><br>
                  يرجى الحضور في نفس التاريخ والتوقيت المحددين في الاستمارة المرفقة.
                </p>
              </div>

              <!-- Required Documents -->
              <div style="margin:28px 0;">
                <p style="font-size:15px;font-weight:bold;color:#111827;margin:0 0 14px;">
                  كما نرجو منكم إحضار الوثائق التالية يوم المقابلة:
                </p>
                <ul style="list-style:none;padding:0;margin:0;">
                  <li style="padding:10px 16px;background:#F9FAFB;border-radius:8px;margin-bottom:8px;color:#374151;font-size:14px;border-right:3px solid #7C3AED;">
                    📄 بطاقة التعريف الوطني
                  </li>
                  <li style="padding:10px 16px;background:#F9FAFB;border-radius:8px;margin-bottom:8px;color:#374151;font-size:14px;border-right:3px solid #7C3AED;">
                    📋 استمارة التسجيل المطبوعة
                  </li>
                  <li style="padding:10px 16px;background:#F9FAFB;border-radius:8px;margin-bottom:8px;color:#374151;font-size:14px;border-right:3px solid #7C3AED;">
                    🎓 ورقة تثبت المستوى الدراسي
                  </li>
                  <li style="padding:10px 16px;background:#F9FAFB;border-radius:8px;margin-bottom:8px;color:#374151;font-size:14px;border-right:3px solid #7C3AED;">
                    📜 الإجازات والشهادات (إن وجدت)
                  </li>
                </ul>
              </div>

              <p style="font-size:15px;color:#374151;line-height:1.9;margin:24px 0 0;">
                نسأل الله لكم التوفيق والسداد، ونسعد بانضمامكم إلى برنامجنا.
              </p>
              <p style="font-size:15px;color:#374151;line-height:1.9;margin:4px 0 0;font-weight:bold;">
                مع خالص التحية والتقدير،<br>
                <span style="color:#4F1D95;">إدارة برنامج اليوم الواحد</span>
              </p>
            </div>

            <!-- Footer -->
            <div style="background:#F3F4F6;padding:20px 32px;text-align:center;border-top:1px solid #E5E7EB;">
              <p style="color:#6B7280;font-size:12px;margin:0;">المركز الثقافي الإسلامي لولاية سطيف — جميع الحقوق محفوظة 2026</p>
            </div>
          </div>
        </body>
        </html>
        """

        params: dict = {
            "from": settings.DEFAULT_FROM_EMAIL,
            "to": to_email,
            "subject": subject,
            "html": html_content,
        }

        # Attach PDF if the file exists on disk
        if pdf_path:
            try:
                import os
                if os.path.exists(pdf_path):
                    with open(pdf_path, "rb") as f:
                        pdf_bytes = f.read()
                    pdf_b64 = base64.b64encode(pdf_bytes).decode()
                    filename = os.path.basename(pdf_path)
                    params["attachments"] = [{
                        "filename": filename,
                        "content": pdf_b64,
                    }]
            except Exception as e:
                print(f"[EmailService] Could not attach PDF: {e}")

        try:
            resend.Emails.send(params)
            return True
        except Exception as e:
            print(f"[EmailService] Error sending confirmation email: {e}")
            return False
