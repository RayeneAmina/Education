from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.conf import settings
from celery import chain

from students.models import Student, StudentEnrollment
from students.tasks import generate_student_pdf, send_confirmation_email

import jwt
from datetime import datetime, timezone as dt_timezone


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = 'admin' if user.is_superuser else (
            user.profile.role if hasattr(user, 'profile') else 'imam'
        )
        token['full_name'] = user.get_full_name() or user.username
        token['email'] = user.email
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['role'] = 'admin' if self.user.is_superuser else (
            self.user.profile.role if hasattr(self.user, 'profile') else 'imam'
        )
        data['full_name'] = self.user.get_full_name() or self.user.username
        data['email'] = self.user.email
        return data


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class VerifyEmailTokenView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get('token', '').strip()
        if not token:
            return Response({'error': 'رمز التحقق مفقود.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return Response({'error': 'انتهت صلاحية رابط التفعيل.'}, status=status.HTTP_400_BAD_REQUEST)
        except jwt.InvalidTokenError:
            return Response({'error': 'رابط التفعيل غير صالح.'}, status=status.HTTP_400_BAD_REQUEST)

        email = payload.get('email')
        if not email:
            return Response({'error': 'رمز التحقق غير صالح.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            student = Student.objects.get(email=email)
        except Student.DoesNotExist:
            return Response({'error': 'البريد الإلكتروني غير مسجّل.'}, status=status.HTTP_404_NOT_FOUND)

        if student.email_verified:
            enrollment = student.enrollments.first()
            if enrollment and enrollment.candidate_code:
                safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
                filename = f"{safe_name} - {enrollment.candidate_code}.pdf"
                from urllib.parse import quote
                pdf_url = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
                return Response({'verified': True, 'already_verified': True,
                                 'candidate_code': enrollment.candidate_code, 'pdf_url': pdf_url})
            return Response({'verified': True, 'already_verified': True})

        student.email_verified = True
        student.save()

        # Update all pending enrollments to 'verified' and generate candidate codes
        first_enrollment = None
        for enrollment in student.enrollments.filter(status='pending'):
            enrollment.status = 'verified'
            enrollment.save()
            if first_enrollment is None:
                first_enrollment = enrollment

        if first_enrollment is None:
            first_enrollment = student.enrollments.first()

        if first_enrollment:
            first_enrollment.refresh_from_db()

        if first_enrollment and first_enrollment.candidate_code:
            chain(
                generate_student_pdf.s(str(student.id), first_enrollment.id),
                send_confirmation_email.s(str(student.id), first_enrollment.id),
            ).delay()

            safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
            filename = f"{safe_name} - {first_enrollment.candidate_code}.pdf"
            from urllib.parse import quote
            pdf_url = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
            return Response({'verified': True, 'already_verified': False,
                             'candidate_code': first_enrollment.candidate_code, 'pdf_url': pdf_url})

        return Response({'verified': True, 'already_verified': False, 'candidate_code': None})
