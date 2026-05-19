from rest_framework import serializers
from .models import Student

class StudentRegistrationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = [
            'full_name', 'email', 'phone', 'gender', 'birth_date', 
            'birth_place', 'current_address', 'social_status', 
            'professional_status', 'education_level', 'university_major', 
            'quran_hizbs', 'center_programs', 'previous_batches', 'document'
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
