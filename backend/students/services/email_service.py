import resend
from django.conf import settings

class EmailService:
    @classmethod
    def send_otp_email(cls, to_email, full_name, otp_code):
        if not resend.api_key:
            print(f"RESEND_API_KEY not set. OTP for {to_email}: {otp_code}")
            return False

        subject = 'رمز التحقق الخاص بك'
        html_content = f"""
        <div style="font-family: Arial, sans-serif; text-align: right; direction: rtl; padding: 20px; max-width: 600px; margin: auto; border: 1px solid #E5E7EB; border-radius: 12px; background-color: #FFFFFF;">
            <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #D4AF37; padding-bottom: 15px;">
                <h1 style="color: #4F1D95; margin: 0; font-size: 24px; font-weight: 900;">المركز الثقافي الإسلامي لولاية سطيف</h1>
                <p style="color: #D4AF37; font-weight: bold; margin-top: 5px;">برنامج اليوم الواحد</p>
            </div>

            
            <h2 style="color: #4F1D95; font-size: 18px;">مرحباً {full_name},</h2>
            <p style="font-size: 16px; color: #374151; line-height: 1.6;">
                شكراً لتسجيلك في برنامج اليوم الواحد. يرجى استخدام رمز التحقق التالي لتأكيد بريدك الإلكتروني.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
                <div style="background-color: #F3F4F6; padding: 20px; border-radius: 10px; display: inline-block; font-size: 36px; font-weight: 900; color: #4F1D95; letter-spacing: 8px;">
                    {otp_code}
                </div>
            </div>
            
            <div style="background-color: #FEF2F2; border-right: 4px solid #EF4444; padding: 15px; margin-top: 20px;">
                <p style="color: #991B1B; font-size: 14px; margin: 0; font-weight: bold;">
                    ملاحظة هامة: هذا الرمز صالح لمدة 10 دقائق فقط. لا تقم بمشاركته مع أي شخص.
                </p>
            </div>
        </div>
        """
        
        try:
            resend.Emails.send({
                "from": settings.DEFAULT_FROM_EMAIL,
                "to": to_email,
                "subject": subject,
                "html": html_content
            })
            return True
        except Exception as e:
            print(f"Error sending Resend OTP: {e}")
            return False

    @classmethod
    def send_confirmation_email(cls, to_email, full_name, candidate_code):
        if not resend.api_key:
            print(f"RESEND_API_KEY not set. Confirmation for {to_email}: {candidate_code}")
            return False

        subject = 'تم تأكيد تسجيلك بنجاح'
        html_content = f"""
        <div style="font-family: Arial, sans-serif; text-align: right; direction: rtl; padding: 20px; max-width: 600px; margin: auto; border: 1px solid #E5E7EB; border-radius: 12px; background-color: #FFFFFF;">
            <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #D4AF37; padding-bottom: 15px;">
                <h1 style="color: #4F1D95; margin: 0; font-size: 24px; font-weight: 900;">المركز الثقافي الإسلامي لولاية سطيف</h1>
                <p style="color: #D4AF37; font-weight: bold; margin-top: 5px;">برنامج اليوم الواحد</p>
            </div>
            
            <h2 style="color: #4F1D95; font-size: 18px;">مرحباً {full_name},</h2>
            <p style="font-size: 16px; color: #374151; line-height: 1.6;">
                تهانينا! لقد تم التحقق من بريدك الإلكتروني بنجاح وتأكيد تسجيلك في برنامج اليوم الواحد.
            </p>
            
            <div style="background-color: #F0F9FF; border-right: 4px solid #0EA5E9; padding: 20px; border-radius: 8px; margin: 25px 0; text-align: center;">
                <p style="color: #0369A1; font-size: 14px; margin-bottom: 10px; font-weight: bold;">رمز المترشح الخاص بك:</p>
                <div style="font-size: 32px; font-weight: 900; color: #0369A1; letter-spacing: 2px;">
                    {candidate_code}
                </div>
            </div>

            <p style="font-size: 16px; color: #374151; line-height: 1.6;">
                يرجى الاحتفاظ بهذا الرمز. يمكنك استخدامه للعودة إلى الموقع في أي وقت للاطلاع على حالة طلبك وتحميل وصل التسجيل الخاص بك.
            </p>
            
            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #E5E7EB; color: #6B7280; font-size: 14px;">
                <p>إذا كان لديك أي استفسار، لا تتردد في الاتصال بنا.</p>
            </div>
        </div>
        """
        
        try:
            resend.Emails.send({
                "from": settings.DEFAULT_FROM_EMAIL,
                "to": to_email,
                "subject": subject,
                "html": html_content
            })
            return True
        except Exception as e:
            print(f"Error sending Resend Confirmation: {e}")
            return False
