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


@shared_task(bind=True, max_retries=3)
def send_verification_email(self, student_id, verification_link):
    """Send the email verification link to the student."""
    try:
        student = Student.objects.get(id=student_id)
        print(f"\n[VERIFICATION EMAIL] {student.full_name} ({student.email})\nLink: {verification_link}\n")
        success = EmailService.send_verification_email(
            student.email,
            student.full_name,
            verification_link
        )
        if not success:
            raise Exception("EmailService returned False")
    except Exception as e:
        print(f"[send_verification_email] Error: {e}")
        raise self.retry(exc=e, countdown=60)


@shared_task(bind=True, max_retries=3)
def generate_student_pdf(self, student_id) -> str | None:
    """Generate the official registration PDF. Returns the absolute file path."""
    try:
        student = Student.objects.get(id=student_id)

        # Generate QR Code
        qr_data = f"https://elyawmelwahed.hsntech.org/status?candidate_code={student.candidate_code}"
        qr = qrcode.QRCode(version=1, box_size=10, border=4)
        qr.add_data(qr_data)
        qr.make(fit=True)
        img = qr.make_image(fill_color="#4F1D95", back_color="white")

        # Convert QR to base64 for HTML embedding
        buffer = io.BytesIO()
        img.save(buffer, format="PNG")
        qr_base64 = base64.b64encode(buffer.getvalue()).decode()

        html_content = render_to_string('pdf/candidate_slip.html', {
            'student': student,
            'qr_code': qr_base64
        })

        # Safe filename from student name
        safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
        filename = f"{safe_name} - {student.candidate_code}.pdf"

        pdf_path = os.path.join(settings.MEDIA_ROOT, 'pdfs', filename)
        os.makedirs(os.path.dirname(pdf_path), exist_ok=True)

        HTML(string=html_content).write_pdf(pdf_path)

        print(f"[generate_student_pdf] PDF generated: {pdf_path}")
        return pdf_path

    except Exception as e:
        print(f"[generate_student_pdf] Error: {e}")
        raise self.retry(exc=e, countdown=30)


@shared_task(bind=True, max_retries=3)
def send_confirmation_email(self, pdf_path, student_id):
    """
    Send the official confirmation email with the PDF attached.
    Designed to be called as the second step in a Celery chain:
      generate_student_pdf.s(student_id) | send_confirmation_email.s(student_id)
    pdf_path is passed automatically by the chain from generate_student_pdf's return value.
    """
    try:
        student = Student.objects.get(id=student_id)
        print(f"[send_confirmation_email] Sending to {student.email} with PDF: {pdf_path}")
        success = EmailService.send_confirmation_email(
            student.email,
            student.full_name,
            student.candidate_code,
            pdf_path
        )
        if not success:
            raise Exception("EmailService returned False")
    except Exception as e:
        print(f"[send_confirmation_email] Error: {e}")
        raise self.retry(exc=e, countdown=60)


@shared_task(bind=True, max_retries=3)
def send_interview_notification(self, student_id):
    try:
        student = Student.objects.get(id=student_id)
        EmailService.send_interview_notification(
            student.email,
            student.full_name,
            student.interview_date,
            student.program.name if student.program else '',
        )
    except Exception as e:
        print(f'[send_interview_notification] Error: {e}')
        raise self.retry(exc=e, countdown=60)
