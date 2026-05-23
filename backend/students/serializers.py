from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Student, Program, UserProfile


class ProgramSerializer(serializers.ModelSerializer):
    registered_count = serializers.SerializerMethodField()
    waiting_count = serializers.SerializerMethodField()
    accepted_count = serializers.SerializerMethodField()
    interview_count = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()
    rejected_count = serializers.SerializerMethodField()
    is_registration_open = serializers.SerializerMethodField()
    imam_ids = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), many=True, write_only=True, source='imams', required=False
    )
    imams_info = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Program
        fields = [
            'id', 'name', 'description',
            'registration_start', 'registration_end',
            'max_registrations', 'max_waiting_list', 'max_interviews_per_day',
            'is_active', 'imam_ids', 'imams_info',
            'registered_count', 'waiting_count', 'accepted_count',
            'interview_count', 'review_count', 'rejected_count',
            'is_registration_open', 'created_at',
        ]

    def get_registered_count(self, obj):
        return obj.registered_count()

    def get_waiting_count(self, obj):
        return obj.waiting_count()

    def get_accepted_count(self, obj):
        return obj.accepted_count()

    def get_interview_count(self, obj):
        return obj.students.filter(status='interview').count()

    def get_review_count(self, obj):
        return obj.students.filter(status='review').count()

    def get_rejected_count(self, obj):
        return obj.students.filter(status='rejected').count()

    def get_is_registration_open(self, obj):
        return obj.is_registration_open()

    def get_imams_info(self, obj):
        return [
            {'id': u.id, 'name': u.get_full_name() or u.username, 'email': u.email}
            for u in obj.imams.all()
        ]

    def create(self, validated_data):
        imams = validated_data.pop('imams', [])
        program = super().create(validated_data)
        if imams:
            program.imams.set(imams)
        return program

    def update(self, instance, validated_data):
        imams = validated_data.pop('imams', None)
        instance = super().update(instance, validated_data)
        if imams is not None:
            instance.imams.set(imams)
        return instance


class ImamUserSerializer(serializers.ModelSerializer):
    phone = serializers.CharField(source='profile.phone', required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'email', 'phone', 'password', 'is_active']

    def create(self, validated_data):
        profile_data = validated_data.pop('profile', {})
        password = validated_data.pop('password', None)
        user = User(**validated_data)
        if password:
            user.set_password(password)
        user.save()
        UserProfile.objects.create(user=user, role='imam', phone=profile_data.get('phone', ''))
        return user

    def update(self, instance, validated_data):
        profile_data = validated_data.pop('profile', {})
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        profile, _ = UserProfile.objects.get_or_create(user=instance, defaults={'role': 'imam'})
        if 'phone' in profile_data:
            profile.phone = profile_data['phone']
            profile.save()
        return instance


class StudentRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    program_id = serializers.IntegerField(write_only=True)
    interview_date = serializers.DateTimeField(write_only=True, required=True)

    class Meta:
        model = Student
        fields = [
            'full_name', 'email', 'phone', 'gender', 'birth_date',
            'birth_place', 'current_address', 'social_status',
            'professional_status', 'education_level', 'university_major',
            'quran_hizbs', 'center_programs', 'previous_batches', 'document',
            'password', 'program_id', 'interview_date',
        ]
        extra_kwargs = {
            'email': {'validators': []},
        }


class StudentPublicSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    program_name = serializers.CharField(source='program.name', read_only=True)

    class Meta:
        model = Student
        fields = [
            'id', 'full_name', 'email', 'status', 'status_display',
            'interview_date', 'candidate_code', 'program_name', 'created_at',
        ]


class StudentAdminSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    program_name = serializers.CharField(source='program.name', read_only=True)
    program_registration_start = serializers.DateTimeField(source='program.registration_start', read_only=True)
    program_registration_end = serializers.DateTimeField(source='program.registration_end', read_only=True)

    class Meta:
        model = Student
        exclude = ['password']


class StudentSelfSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    program_name = serializers.CharField(source='program.name', read_only=True, allow_null=True, default=None)
    program_description = serializers.CharField(source='program.description', read_only=True, allow_null=True, default=None)
    program_registration_start = serializers.DateTimeField(source='program.registration_start', read_only=True, allow_null=True, default=None)
    program_registration_end = serializers.DateTimeField(source='program.registration_end', read_only=True, allow_null=True, default=None)
    program_max_interviews_per_day = serializers.IntegerField(source='program.max_interviews_per_day', read_only=True, allow_null=True, default=None)

    class Meta:
        model = Student
        exclude = ['password', 'document']
