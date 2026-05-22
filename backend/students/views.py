from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.conf import settings
from .models import Student
from .serializers import (
    StudentRegistrationSerializer,
    StudentPublicSerializer,
    StudentAdminSerializer
)
from .tasks import send_verification_email, generate_student_pdf
from datetime import datetime, timedelta, timezone as dt_timezone
import jwt

FRONTEND_BASE_URL = getattr(settings, 'FRONTEND_BASE_URL', 'https://elyawmelwahed.hsntech.org')
# FRONTEND_BASE_URL = getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost')

class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.all()

    def get_serializer_class(self):
        if self.action == 'register':
            return StudentRegistrationSerializer
        if self.request.user.is_staff:
            return StudentAdminSerializer
        return StudentPublicSerializer

    def get_permissions(self):
        if self.action in ['register', 'check_email', 'check_status']:
            return [permissions.AllowAny()]
        return [permissions.IsAdminUser()]

    @action(detail=False, methods=['post'])
    def register(self, request):
        # Capacity check
        MAX_STUDENTS = 500
        if Student.objects.filter(status='verified').count() >= MAX_STUDENTS:
            return Response(
                {'error': 'تم إغلاق التسجيل بسبب اكتمال المقاعد.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email']

        # One registration per email — upsert strategy
        student = Student.objects.filter(email=email).first()
        if not student:
            student = Student(email=email)
        else:
            # Clean up any accidental duplicates
            Student.objects.filter(email=email).exclude(id=student.id).delete()

        for field, value in serializer.validated_data.items():
            setattr(student, field, value)

        # Always reset verification state for a fresh attempt
        student.email_verified = False
        student.status = 'pending'
        student.candidate_code = None
        student.save()

        # Generate JWT verification token (24h expiry)
        payload = {
            'email': student.email,
            'student_id': str(student.id),
            'exp': datetime.now(tz=dt_timezone.utc) + timedelta(hours=24),
            'iat': datetime.now(tz=dt_timezone.utc),
        }
        token = jwt.encode(payload, settings.SECRET_KEY, algorithm='HS256')
        verification_link = f"{FRONTEND_BASE_URL}/verify-email?token={token}"

        # Queue verification email asynchronously
        send_verification_email.delay(str(student.id), verification_link)

        return Response({
            'message': 'تم استلام طلب التسجيل. يرجى مراجعة بريدكم الإلكتروني والضغط على رابط التفعيل.',
            'email': student.email,
        }, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'], url_path='check-email')
    def check_email(self, request):
        email = request.data.get('email')
        if not email:
            return Response({'error': 'البريد الإلكتروني مطلوب.'}, status=status.HTTP_400_BAD_REQUEST)

        exists = Student.objects.filter(email=email).exists()
        return Response({
            'available': not exists,
            'message': 'البريد الإلكتروني مسجّل مسبقاً.' if exists else ''
        })

    @action(detail=False, methods=['post'], url_path='check-status')
    def check_status(self, request):
        email = request.data.get('email')
        candidate_code = request.data.get('candidate_code')

        if not email and not candidate_code:
            return Response(
                {'error': 'يرجى إدخال البريد الإلكتروني أو رقم المترشح.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            if candidate_code:
                student = Student.objects.get(candidate_code=candidate_code)
            else:
                student = Student.objects.get(email=email, email_verified=True)
        except Student.DoesNotExist:
            return Response(
                {'error': 'لا يوجد تسجيل مطابق للمعلومات المقدمة.'},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = StudentPublicSerializer(student)
        data = serializer.data

        # Provide the PDF link for verified/accepted students
        if student.status in ('verified', 'review', 'interview', 'accepted'):
            safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
            filename = f"{safe_name} - {student.candidate_code}.pdf"
            from urllib.parse import quote
            data['pdf_url'] = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"

        return Response(data)

    def perform_update(self, serializer):
        if serializer.validated_data.get('status') == 'accepted':
            accepted_count = Student.objects.filter(status='accepted').count()
            if accepted_count >= 100:
                from rest_framework.exceptions import ValidationError
                raise ValidationError("تم الوصول للحد الأقصى للمقبولين (100 طالب).")
        serializer.save()

    @action(detail=False, methods=['get'])
    def stats(self, request):
        return Response({
            'total': Student.objects.count(),
            'verified': Student.objects.filter(email_verified=True).count(),
            'accepted': Student.objects.filter(status='accepted').count(),
            'pending': Student.objects.filter(status='review').count(),
            'limit': 100
        })
