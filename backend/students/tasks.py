from celery import shared_task
from django.conf import settings
from .models import Student, OTPVerification
from django.template.loader import render_to_string
from weasyprint import HTML
import os
import resend
import qrcode
import io
import base64

# Configure Resend
resend.api_key = os.getenv('RESEND_API_KEY')

@shared_task
def send_otp_email(student_id, otp_code):
    try:
        student = Student.objects.get(id=student_id)
        subject = 'رمز التحقق - برنامج اليوم الواحد'
        html_content = f"""
        <div style="font-family: Arial, sans-serif; text-align: right; direction: rtl; padding: 20px;">
            <h2 style="color: #4F1D95;">مرحباً {student.full_name},</h2>
            <p style="font-size: 16px;">شكراً لتسجيلك في برنامج اليوم الواحد. يرجى استخدام رمز التحقق التالي لتأكيد بريدك الإلكتروني:</p>
            <div style="background-color: #F3F4F6; padding: 20px; border-radius: 10px; display: inline-block; font-size: 32px; font-weight: bold; color: #4F1D95; letter-spacing: 5px;">
                {otp_code}
            </div>
            <p style="color: #6B7280; font-size: 14px; margin-top: 20px;">هذا الرمز صالح لمدة 10 دقائق فقط.</p>
        </div>
        """
        
        if resend.api_key:
            resend.Emails.send({
                "from": "onboarding@resend.dev",
                "to": student.email,
                "subject": subject,
                "html": html_content
            })
    except Exception as e:
        print(f"Error sending OTP: {e}")

@shared_task
def generate_student_pdf(student_id):
    try:
        student = Student.objects.get(id=student_id)
        
        # Generate QR Code
        qr_data = f"https://demo-inscription.dz/verify/{student.candidate_code}"
        qr = qrcode.QRCode(version=1, box_size=10, border=5)
        qr.add_data(qr_data)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        
        # Convert QR to base64 for HTML
        buffer = io.BytesIO()
        img.save(buffer)
        qr_base64 = base64.b64encode(buffer.getvalue()).decode()

        html_content = render_to_string('pdf/candidate_slip.html', {
            'student': student,
            'qr_code': qr_base64
        })
        
        pdf_path = os.path.join(settings.MEDIA_ROOT, 'pdfs', f'{student.candidate_code}.pdf')
        os.makedirs(os.path.dirname(pdf_path), exist_ok=True)
        
        HTML(string=html_content).write_pdf(pdf_path)
        
        # Also email the PDF as requested in the full logic
        if resend.api_key:
            with open(pdf_path, 'rb') as f:
                pdf_data = f.read()
                pdf_base64 = base64.b64encode(pdf_data).decode()

            resend.Emails.send({
                "from": "onboarding@resend.dev",
                "to": student.email,
                "subject": 'تم تأكيد تسجيلك - وصل الترشيح',
                "html": f'<strong>مرحباً {student.full_name},</strong><p>تم تأكيد تسجيلك بنجاح. برفقته تجد وصل التسجيل الخاص بك.</p><p>رمز المترشح: <b>{student.candidate_code}</b></p>',
                "attachments": [
                    {
                        "filename": f"{student.candidate_code}.pdf",
                        "content": pdf_base64,
                    }
                ]
            })
            
        return pdf_path
    except Exception as e:
        print(f"Error generating PDF with QR: {e}")
        return None
