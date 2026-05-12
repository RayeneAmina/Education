from rest_framework import serializers
from .models import Student, OTPVerification

class StudentRegistrationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = [
            'full_name', 'email', 'phone', 'gender', 
            'birth_date', 'wilaya', 'education_level', 'document'
        ]

class StudentPublicSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    
    class Meta:
        model = Student
        fields = [
            'full_name', 'email', 'status', 'status_display', 
            'interview_date', 'candidate_code'
        ]

class StudentAdminSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    
    class Meta:
        model = Student
        fields = '__all__'
