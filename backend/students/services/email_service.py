import os
import base64
from django.core.mail import EmailMultiAlternatives
from django.conf import settings


class EmailService:

    @classmethod
    def send_verification_email(cls, to_email: str, full_name: str, verification_link: str) -> bool:
        subject = "تأكيد البريد الإلكتروني — برنامج اليوم الواحد"
        html_content = f"""
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="UTF-8"></head>
        <body style="margin:0;padding:0;background:#F9FAFB;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:40px auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
            <div style="background:linear-gradient(135deg,#4F1D95 0%,#7C3AED 100%);padding:40px 32px;text-align:center;">
              <h1 style="color:#FFFFFF;margin:0;font-size:22px;font-weight:900;">المركز الثقافي الإسلامي لولاية سطيف</h1>
              <p style="color:#DDD6FE;margin-top:8px;font-size:15px;font-weight:bold;">برنامج اليوم الواحد · تسجيلات 2026</p>
            </div>
            <div style="padding:40px 32px;text-align:right;">
              <p style="font-size:17px;color:#111827;line-height:1.8;margin:0 0 12px;">السلام عليكم ورحمة الله وبركاته،</p>
              <p style="font-size:15px;color:#374151;line-height:1.9;margin:0 0 24px;">
                أخي/أختي الكريم(ة) <strong style="color:#4F1D95;">{full_name}</strong>،<br>
                شكراً لتقديم طلب التسجيل. لإتمام عملية التسجيل، يرجى الضغط على الزر أدناه لتأكيد بريدكم الإلكتروني.
              </p>
              <div style="text-align:center;margin:36px 0;">
                <a href="{verification_link}"
                   style="background:linear-gradient(135deg,#4F1D95,#7C3AED);color:#FFFFFF;text-decoration:none;padding:16px 40px;border-radius:12px;font-size:16px;font-weight:900;display:inline-block;">
                  ✉️ تأكيد البريد الإلكتروني وإتمام التسجيل
                </a>
              </div>
              <div style="background:#FEF9EC;border-right:4px solid #D4AF37;border-radius:8px;padding:16px;margin-top:24px;">
                <p style="color:#92400E;font-size:13px;margin:0;line-height:1.7;">
                  ⚠️ <strong>تنبيه:</strong> هذا الرابط صالح لمدة <strong>15 دقيقة</strong> فقط.
                </p>
              </div>
              <p style="font-size:13px;color:#9CA3AF;margin-top:32px;line-height:1.6;">
                إذا لم يعمل الزر، انسخ الرابط التالي:<br>
                <span style="color:#7C3AED;word-break:break-all;">{verification_link}</span>
              </p>
            </div>
            <div style="background:#F3F4F6;padding:20px 32px;text-align:center;border-top:1px solid #E5E7EB;">
              <p style="color:#6B7280;font-size:12px;margin:0;">إدارة برنامج اليوم الواحد — المركز الثقافي الإسلامي لولاية سطيف</p>
            </div>
          </div>
        </body>
        </html>
        """
        try:
            msg = EmailMultiAlternatives(
                subject=subject,
                body=f"تأكيد البريد الإلكتروني\n{verification_link}",
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[to_email],
            )
            msg.attach_alternative(html_content, "text/html")
            msg.send()
            print(f"[EmailService] Verification email sent to {to_email}")
            return True
        except Exception as e:
            print(f"[EmailService] Error sending verification email: {e}")
            return False

    @classmethod
    def send_confirmation_email(cls, to_email: str, full_name: str, candidate_code: str, pdf_path: str = None) -> bool:
        subject = "تأكيد التسجيل النهائي وإرسال استمارة التسجيل"
        html_content = f"""
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="UTF-8"></head>
        <body style="margin:0;padding:0;background:#F9FAFB;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:40px auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
            <div style="background:linear-gradient(135deg,#065F46 0%,#059669 100%);padding:40px 32px;text-align:center;">
              <div style="font-size:48px;margin-bottom:12px;">✅</div>
              <h1 style="color:#FFFFFF;margin:0;font-size:22px;font-weight:900;">تم تأكيد تسجيلكم بنجاح</h1>
              <p style="color:#D1FAE5;margin-top:8px;font-size:15px;">برنامج اليوم الواحد · تسجيلات 2026</p>
            </div>
            <div style="padding:40px 32px;text-align:right;">
              <p style="font-size:15px;color:#374151;line-height:1.9;margin:0 0 20px;">
                أخي/أختي الكريم(ة) <strong style="color:#065F46;">{full_name}</strong>،<br>
                يسرّنا إعلامكم بأنه تم تأكيد تسجيلكم بنجاح في برنامج اليوم الواحد.
              </p>
              <div style="background:#F0FDF4;border:2px solid #6EE7B7;border-radius:12px;padding:24px;text-align:center;margin:28px 0;">
                <p style="color:#065F46;font-size:13px;font-weight:bold;margin:0 0 10px;">رقم المترشح الخاص بكم</p>
                <div style="font-size:34px;font-weight:900;color:#065F46;letter-spacing:3px;font-family:monospace;">{candidate_code}</div>
              </div>
              <div style="background:#FEF9EC;border-right:4px solid #D4AF37;border-radius:8px;padding:18px;margin:24px 0;">
                <p style="color:#92400E;font-size:14px;margin:0;line-height:1.8;font-weight:bold;">
                  📌 يرجى الاحتفاظ بهذه الاستمارة وإحضارها يوم المقابلة.
                </p>
              </div>
            </div>
            <div style="background:#F3F4F6;padding:20px 32px;text-align:center;border-top:1px solid #E5E7EB;">
              <p style="color:#6B7280;font-size:12px;margin:0;">المركز الثقافي الإسلامي لولاية سطيف — جميع الحقوق محفوظة 2026</p>
            </div>
          </div>
        </body>
        </html>
        """
        try:
            msg = EmailMultiAlternatives(
                subject=subject,
                body=f"تم تأكيد تسجيلكم. رقم المترشح: {candidate_code}",
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[to_email],
            )
            msg.attach_alternative(html_content, "text/html")
            if pdf_path and os.path.exists(pdf_path):
                with open(pdf_path, "rb") as f:
                    msg.attach(os.path.basename(pdf_path), f.read(), "application/pdf")
            msg.send()
            print(f"[EmailService] Confirmation email sent to {to_email}")
            return True
        except Exception as e:
            print(f"[EmailService] Error sending confirmation email: {e}")
            return False

    @classmethod
    def send_interview_notification(cls, to_email: str, full_name: str, interview_date, program_name: str = '') -> bool:
        from django.utils.formats import date_format
        date_str = interview_date.strftime('%A %d/%m/%Y الساعة %H:%M') if interview_date else '---'
        subject = 'تم تحديد موعد مقابلتكم'
        html_content = f"""
        <!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"></head>
        <body style="margin:0;padding:0;background:#F9FAFB;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:40px auto;background:#fff;border-radius:16px;border:1px solid #E5E7EB;">
            <div style="background:linear-gradient(135deg,#1D4ED8,#3B82F6);padding:36px;text-align:center;">
              <h1 style="color:#fff;margin:0;font-size:20px;">تم تحديد موعد مقابلتكم</h1>
            </div>
            <div style="padding:36px;text-align:right;">
              <p style="font-size:15px;color:#374151;">السلام عليكم ورحمة الله، <strong>{full_name}</strong></p>
              <p style="font-size:15px;color:#374151;">يسعدنا إعلامكم بأنه تم تحديد موعد مقابلتكم ضمن {program_name}:</p>
              <div style="background:#EFF6FF;border:2px solid #BFDBFE;border-radius:12px;padding:20px;text-align:center;margin:24px 0;">
                <p style="font-size:22px;font-weight:900;color:#1D4ED8;margin:0;">{date_str}</p>
              </div>
              <p style="font-size:13px;color:#6B7280;">يُرجى الحضور قبل موعد الاختبار بـ 15 دقيقة مصحوبًا بالوثائق المذكورة في هذا الوصل.</p>
            </div>
          </div>
        </body></html>"""
        try:
            msg = EmailMultiAlternatives(subject=subject, body=f'موعد المقابلة: {date_str}', from_email=settings.DEFAULT_FROM_EMAIL, to=[to_email])
            msg.attach_alternative(html_content, 'text/html')
            msg.send()
            return True
        except Exception as e:
            print(f'[EmailService] Error sending interview notification: {e}')
            return False

    @classmethod
    def send_password_reset(cls, student, reset_link: str) -> bool:
        subject = 'إعادة تعيين كلمة المرور — بوابة الطالب'
        html_content = f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"></head>
        <body style="margin:0;padding:0;background:#F9FAFB;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:40px auto;background:#fff;border-radius:16px;border:1px solid #E5E7EB;">
            <div style="background:linear-gradient(135deg,#3730A3,#4F46E5);padding:36px;text-align:center;">
              <h1 style="color:#fff;margin:0;font-size:20px;">إعادة تعيين كلمة المرور</h1>
              <p style="color:#C7D2FE;margin-top:8px;">بوابة الطالب — برنامج اليوم الواحد</p>
            </div>
            <div style="padding:36px;text-align:right;">
              <p style="font-size:15px;color:#374151;">السلام عليكم، <strong>{student.full_name}</strong></p>
              <p style="font-size:15px;color:#374151;line-height:1.8;">تلقّينا طلباً لإعادة تعيين كلمة المرور. اضغط على الزر أدناه لتعيين كلمة مرور جديدة.</p>
              <div style="text-align:center;margin:32px 0;">
                <a href="{reset_link}" style="background:linear-gradient(135deg,#3730A3,#4F46E5);color:#fff;text-decoration:none;padding:16px 36px;border-radius:12px;font-size:16px;font-weight:900;display:inline-block;">🔑 إعادة تعيين كلمة المرور</a>
              </div>
              <div style="background:#FEF3C7;border-right:4px solid #F59E0B;border-radius:8px;padding:14px;margin-top:20px;">
                <p style="color:#92400E;font-size:13px;margin:0;">⚠️ هذا الرابط صالح لمدة <strong>ساعتين</strong> فقط. إذا لم تطلب ذلك، تجاهل هذه الرسالة.</p>
              </div>
              <p style="font-size:12px;color:#9CA3AF;margin-top:24px;">أو انسخ الرابط: <span style="color:#4F46E5;word-break:break-all;">{reset_link}</span></p>
            </div>
            <div style="background:#F3F4F6;padding:16px 32px;text-align:center;border-top:1px solid #E5E7EB;">
              <p style="color:#6B7280;font-size:12px;margin:0;">المركز الثقافي الإسلامي لولاية سطيف</p>
            </div>
          </div>
        </body></html>"""
        try:
            from django.core.mail import EmailMultiAlternatives
            msg = EmailMultiAlternatives(
                subject=subject,
                body=f'إعادة تعيين كلمة المرور: {reset_link}',
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[student.email],
            )
            msg.attach_alternative(html_content, 'text/html')
            msg.send()
            return True
        except Exception as e:
            print(f'[EmailService] Error sending password reset email: {e}')
            return False

    @classmethod
    def send_rejection_email(cls, to_email: str, full_name: str, program_name: str = '', rejection_reason: str = '') -> bool:
        subject = "نتيجة طلب التسجيل — برنامج اليوم الواحد"
        reason_block = f"""
              <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:12px;padding:20px;margin:20px 0;">
                <p style="color:#991B1B;font-size:13px;font-weight:bold;margin:0 0 8px;">سبب الرفض:</p>
                <p style="color:#7F1D1D;font-size:14px;margin:0;line-height:1.7;">{rejection_reason}</p>
              </div>""" if rejection_reason else ""
        html_content = f"""
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="UTF-8"></head>
        <body style="margin:0;padding:0;background:#F9FAFB;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:40px auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
            <div style="background:linear-gradient(135deg,#7F1D1D 0%,#DC2626 100%);padding:40px 32px;text-align:center;">
              <div style="font-size:48px;margin-bottom:12px;">📋</div>
              <h1 style="color:#FFFFFF;margin:0;font-size:22px;font-weight:900;">نتيجة طلب التسجيل</h1>
              <p style="color:#FECACA;margin-top:8px;font-size:15px;">{program_name}</p>
            </div>
            <div style="padding:40px 32px;text-align:right;">
              <p style="font-size:15px;color:#374151;line-height:1.9;margin:0 0 20px;">
                أخي/أختي الكريم(ة) <strong style="color:#7F1D1D;">{full_name}</strong>،<br>
                شكراً لتقديم طلب التسجيل واهتمامكم بالبرنامج.
              </p>
              <div style="background:#FEF2F2;border:2px solid #FECACA;border-radius:12px;padding:24px;text-align:center;margin:24px 0;">
                <p style="color:#991B1B;font-size:16px;font-weight:900;margin:0;">نأسف لإعلامكم بعدم قبول طلبكم في هذه الدورة.</p>
              </div>
              {reason_block}
              <div style="background:#FEF9EC;border-right:4px solid #D4AF37;border-radius:8px;padding:16px;margin-top:24px;">
                <p style="color:#92400E;font-size:13px;margin:0;line-height:1.7;">
                  نتمنى لكم التوفيق، ونرحب بمشاركتكم في الدورات القادمة إن شاء الله.
                </p>
              </div>
            </div>
            <div style="background:#F3F4F6;padding:20px 32px;text-align:center;border-top:1px solid #E5E7EB;">
              <p style="color:#6B7280;font-size:12px;margin:0;">إدارة برنامج اليوم الواحد — المركز الثقافي الإسلامي لولاية سطيف</p>
            </div>
          </div>
        </body>
        </html>
        """
        try:
            msg = EmailMultiAlternatives(
                subject=subject,
                body=f"نتيجة طلب التسجيل: لم يتم قبول طلبكم في هذه الدورة.",
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[to_email],
            )
            msg.attach_alternative(html_content, "text/html")
            msg.send()
            print(f"[EmailService] Rejection email sent to {to_email}")
            return True
        except Exception as e:
            print(f"[EmailService] Error sending rejection email: {e}")
            return False
