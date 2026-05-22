from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from django.conf import settings
from celery import chain

from students.models import Student
from students.tasks import generate_student_pdf, send_confirmation_email

import jwt
from datetime import datetime, timezone as dt_timezone


class VerifyEmailTokenView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get('token', '').strip()
        if not token:
            return Response(
                {'error': 'رمز التحقق مفقود.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Decode and validate JWT
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return Response(
                {'error': 'انتهت صلاحية رابط التفعيل. يرجى التسجيل مجدداً.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        except jwt.InvalidTokenError:
            return Response(
                {'error': 'رابط التفعيل غير صالح.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        email = payload.get('email')
        if not email:
            return Response(
                {'error': 'رمز التحقق غير صالح.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            student = Student.objects.get(email=email)
        except Student.DoesNotExist:
            return Response(
                {'error': 'البريد الإلكتروني غير مسجّل.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Idempotent: if already verified, return success without re-generating PDF
        if student.email_verified and student.candidate_code:
            safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
            filename = f"{safe_name} - {student.candidate_code}.pdf"
            from urllib.parse import quote
            pdf_url = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
            return Response({
                'verified': True,
                'already_verified': True,
                'candidate_code': student.candidate_code,
                'pdf_url': pdf_url,
            }, status=status.HTTP_200_OK)

        # Mark as verified — triggers candidate_code generation in model.save()
        student.email_verified = True
        student.status = 'verified'
        student.save()
        student.refresh_from_db()

        # Chain: generate PDF → send confirmation email with PDF attached
        chain(
            generate_student_pdf.s(str(student.id)),
            send_confirmation_email.s(str(student.id)),
        ).delay()

        # Build expected PDF URL for the frontend
        safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
        filename = f"{safe_name} - {student.candidate_code}.pdf"
        from urllib.parse import quote
        pdf_url = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"

        return Response({
            'verified': True,
            'already_verified': False,
            'candidate_code': student.candidate_code,
            'pdf_url': pdf_url,
        }, status=status.HTTP_200_OK)
