from celery import shared_task
from django.conf import settings
from .models import Student, StudentEnrollment
from django.template.loader import render_to_string
from weasyprint import HTML
import os
import resend
import qrcode
import io
import base64

resend.api_key = os.getenv('RESEND_API_KEY')

from .services.email_service import EmailService


@shared_task(bind=True, max_retries=3)
def send_verification_email(self, student_id, verification_link):
    try:
        student = Student.objects.get(id=student_id)
        print(f"\n[VERIFICATION EMAIL] {student.full_name} ({student.email})\nLink: {verification_link}\n")
        success = EmailService.send_verification_email(student.email, student.full_name, verification_link)
        if not success:
            raise Exception("EmailService returned False")
    except Exception as e:
        print(f"[send_verification_email] Error: {e}")
        raise self.retry(exc=e, countdown=60)


@shared_task(bind=True, max_retries=3)
def generate_student_pdf(self, student_id, enrollment_id=None) -> str | None:
    try:
        student = Student.objects.get(id=student_id)
        if enrollment_id:
            enrollment = StudentEnrollment.objects.select_related('program').get(id=enrollment_id)
        else:
            enrollment = student.enrollments.select_related('program').first()

        if not enrollment or not enrollment.candidate_code:
            return None

        qr_data = f"https://elyawmelwahed.hsntech.org/status?candidate_code={enrollment.candidate_code}"
        qr = qrcode.QRCode(version=1, box_size=10, border=4)
        qr.add_data(qr_data)
        qr.make(fit=True)
        img = qr.make_image(fill_color="#4F1D95", back_color="white")

        buffer = io.BytesIO()
        img.save(buffer, format="PNG")
        qr_base64 = base64.b64encode(buffer.getvalue()).decode()

        html_content = render_to_string('pdf/candidate_slip.html', {
            'student': student,
            'enrollment': enrollment,
            'qr_code': qr_base64,
        })

        safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
        filename = f"{safe_name} - {enrollment.candidate_code}.pdf"
        pdf_path = os.path.join(settings.MEDIA_ROOT, 'pdfs', filename)
        os.makedirs(os.path.dirname(pdf_path), exist_ok=True)
        HTML(string=html_content).write_pdf(pdf_path)
        print(f"[generate_student_pdf] PDF generated: {pdf_path}")
        return pdf_path

    except Exception as e:
        print(f"[generate_student_pdf] Error: {e}")
        raise self.retry(exc=e, countdown=30)


@shared_task(bind=True, max_retries=3)
def send_confirmation_email(self, pdf_path, student_id, enrollment_id=None):
    try:
        student = Student.objects.get(id=student_id)
        if enrollment_id:
            enrollment = StudentEnrollment.objects.get(id=enrollment_id)
        else:
            enrollment = student.enrollments.first()
        candidate_code = enrollment.candidate_code if enrollment else ''
        print(f"[send_confirmation_email] Sending to {student.email} with PDF: {pdf_path}")
        success = EmailService.send_confirmation_email(student.email, student.full_name, candidate_code, pdf_path)
        if not success:
            raise Exception("EmailService returned False")
    except Exception as e:
        print(f"[send_confirmation_email] Error: {e}")
        raise self.retry(exc=e, countdown=60)


@shared_task(bind=True, max_retries=3)
def send_interview_notification(self, student_id, enrollment_id=None):
    try:
        student = Student.objects.get(id=student_id)
        if enrollment_id:
            enrollment = StudentEnrollment.objects.select_related('program').get(id=enrollment_id)
        else:
            enrollment = student.enrollments.select_related('program').first()
        EmailService.send_interview_notification(
            student.email, student.full_name,
            enrollment.interview_date if enrollment else None,
            enrollment.program.name if enrollment else '',
        )
    except Exception as e:
        print(f'[send_interview_notification] Error: {e}')
        raise self.retry(exc=e, countdown=60)


@shared_task
def mark_absent_students():
    """
    Run periodically. Enrollments with status='interview' whose interview_date
    has passed get rejected automatically (absent).
    """
    from django.utils import timezone as tz
    now = tz.now()
    absent = StudentEnrollment.objects.filter(
        status='interview',
        interview_date__lt=now,
    )
    count = absent.update(status='rejected', notes='غائب عن المقابلة')
    print(f'[mark_absent_students] Marked {count} enrollments as rejected (absent).')
    return count


@shared_task(bind=True, max_retries=3)
def send_rejection_email(self, student_id, enrollment_id=None):
    try:
        student = Student.objects.get(id=student_id)
        if enrollment_id:
            enrollment = StudentEnrollment.objects.select_related('program').get(id=enrollment_id)
        else:
            enrollment = student.enrollments.first()
        reason = enrollment.rejection_reason if enrollment else ''
        program_name = enrollment.program.name if enrollment else ''
        success = EmailService.send_rejection_email(student.email, student.full_name, program_name, reason)
        if not success:
            raise Exception("EmailService returned False")
    except Exception as e:
        print(f"[send_rejection_email] Error: {e}")
        raise self.retry(exc=e, countdown=60)
