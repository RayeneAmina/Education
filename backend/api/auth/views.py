from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt

from students.models import Student
from students.services.otp_service import OTPService
from students.tasks import send_otp_email, generate_student_pdf, send_confirmation_email
from .serializers import SendOTPSerializer, VerifyOTPSerializer

class SendOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = SendOTPSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data['email']
            
            try:
                # Ensure student exists and is pending
                student = Student.objects.get(email=email)
            except Student.DoesNotExist:
                return Response({'error': 'البريد الإلكتروني غير مسجل.'}, status=status.HTTP_404_NOT_FOUND)
            
            # Generate OTP
            otp_code, error = OTPService.generate_otp(email)
            if error:
                return Response({'error': error}, status=status.HTTP_429_TOO_MANY_REQUESTS)
                
            # Queue Email Task
            send_otp_email.delay(student.id, otp_code)
            
            return Response({
                'success': True,
                'message': 'تم إرسال رمز التحقق'
            }, status=status.HTTP_200_OK)
            
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class VerifyOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VerifyOTPSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data['email']
            otp = serializer.validated_data['otp']
            
            try:
                student = Student.objects.get(email=email)
            except Student.DoesNotExist:
                return Response({'error': 'البريد الإلكتروني غير مسجل.'}, status=status.HTTP_404_NOT_FOUND)
                
            is_valid, message = OTPService.verify_otp(email, otp)
            if not is_valid:
                return Response({'error': message}, status=status.HTTP_400_BAD_REQUEST)
                
            student.email_verified = True
            student.status = 'verified'
            student.save() # Triggers candidate code generation
            
            # Reload to get the generated code
            student.refresh_from_db()
            
            # Trigger PDF and Confirmation Email tasks
            generate_student_pdf.delay(student.id)
            send_confirmation_email.delay(student.id)
            
            # Generate PDF URL
            safe_name = "".join([c for c in student.full_name if c.isalnum() or c in (' ', '-', '_')]).strip()
            filename = f"{safe_name} - {student.candidate_code}.pdf"
            from urllib.parse import quote
            pdf_url = f"{request.build_absolute_uri('/')}media/pdfs/{quote(filename)}"
            
            return Response({
                'verified': True,
                'candidate_code': student.candidate_code,
                'pdf_url': pdf_url
            }, status=status.HTTP_200_OK)
            
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
