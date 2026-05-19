from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from .models import Student
from .services.otp_service import OTPService
from .serializers import (
    StudentRegistrationSerializer, 
    StudentPublicSerializer, 
    StudentAdminSerializer
)
from .tasks import send_otp_email, generate_student_pdf
from datetime import timedelta

class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.all()
    
    def get_serializer_class(self):
        if self.action == 'register':
            return StudentRegistrationSerializer
        if self.request.user.is_staff:
            return StudentAdminSerializer
        return StudentPublicSerializer

    def get_permissions(self):
        if self.action in ['register', 'verify_email', 'check_status']:
            return [permissions.AllowAny()]
        return [permissions.IsAdminUser()]

    @action(detail=False, methods=['post'])
    def register(self, request):
        # Check capacity
        MAX_STUDENTS = 500
        if Student.objects.filter(status='verified').count() >= MAX_STUDENTS:
            return Response({'error': 'تم إغلاق التسجيل بسبب اكتمال المقاعد.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data['email']

            # Upsert: handle multiple existing records gracefully
            student = Student.objects.filter(email=email).first()
            if not student:
                student = Student(email=email)
            else:
                # Clean up any accidental duplicates in the DB for this email
                Student.objects.filter(email=email).exclude(id=student.id).delete()

            for field, value in serializer.validated_data.items():
                setattr(student, field, value)

            # Always reset verification state for a fresh registration attempt
            student.email_verified = False
            student.status = 'pending'
            student.candidate_code = None
            student.save()

            # Generate OTP in Redis and send via email
            otp_code, error = OTPService.generate_otp(student.email)

            if error:
                # Cooldown active — registration succeeded but OTP not resent yet
                return Response({
                    'message': 'تم التسجيل. يرجى الانتظار قبل إعادة إرسال رمز التحقق.',
                    'email': student.email
                }, status=status.HTTP_201_CREATED)

            send_otp_email.delay(student.id, otp_code)

            return Response({
                'message': 'تم بدء التسجيل. يرجى التحقق من بريدك الإلكتروني.',
                'email': student.email
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


    @action(detail=False, methods=['post'], url_path='check-email')
    def check_email(self, request):
        email = request.data.get('email')
        if not email:
            return Response({'error': 'البريد الإلكتروني مطلوب.'}, status=status.HTTP_400_BAD_REQUEST)
        
        exists = Student.objects.filter(email=email).exists()
        return Response({'available': not exists, 'message': 'البريد الإلكتروني موجود مسبقاً.' if exists else ''})

    @action(detail=False, methods=['post'], url_path='check-status')
    def check_status(self, request):
        email = request.data.get('email')
        candidate_code = request.data.get('candidate_code')
        
        try:
            student = Student.objects.get(email=email, candidate_code=candidate_code)
            serializer = StudentPublicSerializer(student)
            data = serializer.data
            
            # If verified, provide the link to their PDF
            if student.status == 'verified' or student.status == 'accepted':
                safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
                filename = f"{safe_name} - {student.candidate_code}.pdf"
                # Encode filename for URL
                from urllib.parse import quote
                data['pdf_url'] = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
                
            return Response(data)
        except Student.DoesNotExist:
            return Response({'error': 'المعلومات المقدمة غير صحيحة.'}, status=status.HTTP_404_NOT_FOUND)

    def perform_update(self, serializer):
        if serializer.validated_data.get('status') == 'accepted':
            accepted_count = Student.objects.filter(status='accepted').count()
            if accepted_count >= 100:
                from rest_framework.exceptions import ValidationError
                raise ValidationError("تم الوصول للحد الأقصى للمقبولين (100 طالب).")
        serializer.save()

    @action(detail=False, methods=['get'])
    def stats(self, request):
        total = Student.objects.count()
        accepted = Student.objects.filter(status='accepted').count()
        pending = Student.objects.filter(status='review').count()
        
        return Response({
            'total': total,
            'accepted': accepted,
            'pending': pending,
            'limit': 100
        })
