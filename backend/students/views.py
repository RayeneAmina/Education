from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from .models import Student, OTPVerification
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
            student = serializer.save()
            
            # Reset matching email to pending if it was verified before (allow re-registration)
            student.status = 'pending'
            student.candidate_code = None
            student.save()

            # Check if there is already a valid OTP sent in the last 60 seconds to avoid spam/duplicates
            existing_otp = OTPVerification.objects.filter(
                student=student, 
                created_at__gt=timezone.now() - timedelta(seconds=60)
            ).exists()
            
            if not existing_otp:
                # Generate OTP
                otp_code = OTPVerification.objects.filter(student=student, is_used=False).delete() # Clean old unused ones
                otp_code = OTPVerification.generate_otp()
                OTPVerification.objects.create(
                    student=student,
                    otp_code=otp_code,
                    expires_at=timezone.now() + timedelta(minutes=10)
                )
                
                # Send OTP email using Resend
                send_otp_email.delay(student.id, otp_code)
            
            return Response({
                'message': 'تم بدء التسجيل. يرجى التحقق من بريدك الإلكتروني.',
                'email': student.email
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'], url_path='verify-email')
    def verify_email(self, request):
        email = request.data.get('email')
        otp_code = request.data.get('otp_code')
        
        try:
            student = Student.objects.get(email=email)
            otp_obj = OTPVerification.objects.filter(
                student=student, 
                otp_code=otp_code, 
                is_used=False
            ).last()
            
            if otp_obj and otp_obj.is_valid():
                otp_obj.is_used = True
                otp_obj.save()
                
                student.status = 'verified'
                student.save() # Triggers candidate code generation
                
                # Generate PDF in background
                generate_student_pdf.delay(student.id)
                
                return Response({
                    'message': 'تم التحقق من البريد الإلكتروني بنجاح.',
                    'candidate_code': student.candidate_code,
                    'status': student.status
                })
            return Response({'error': 'رمز التحقق غير صحيح أو منتهي الصلاحية.'}, status=status.HTTP_400_BAD_REQUEST)
        except Student.DoesNotExist:
            return Response({'error': 'الطالب غير موجود.'}, status=status.HTTP_404_NOT_FOUND)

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
            return Response(serializer.data)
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
