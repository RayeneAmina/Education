from celery import shared_task
from django.conf import settings
from .models import Student
from django.template.loader import render_to_string
from weasyprint import HTML
import os
import resend
import qrcode
import io
import base64

# Configure Resend
resend.api_key = os.getenv('RESEND_API_KEY')

from .services.email_service import EmailService

@shared_task
def send_otp_email(student_id, otp_code):
    try:
        student = Student.objects.get(id=student_id)
        # Always log to stdout/logs for development & inspection purposes
        print(f"\n========================================\n[OTP EMAIL LOG] Student: {student.full_name} ({student.email}) | OTP: {otp_code}\n========================================\n")
        EmailService.send_otp_email(student.email, student.full_name, otp_code)
    except Exception as e:
        print(f"Error sending OTP task: {e}")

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
        
        # Clean the name to be a safe filename
        safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
        filename = f"{safe_name} - {student.candidate_code}.pdf"
        
        pdf_path = os.path.join(settings.MEDIA_ROOT, 'pdfs', filename)
        os.makedirs(os.path.dirname(pdf_path), exist_ok=True)
        
        HTML(string=html_content).write_pdf(pdf_path)
            
        return pdf_path
    except Exception as e:
        print(f"Error generating PDF with QR: {e}")
        return None

@shared_task
def send_confirmation_email(student_id):
    try:
        student = Student.objects.get(id=student_id)
        if student.candidate_code:
            EmailService.send_confirmation_email(student.email, student.full_name, student.candidate_code)
    except Exception as e:
        print(f"Error sending confirmation email task: {e}")
