from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Student, Program, UserProfile, StudentEnrollment, CarouselSlide, SiteSettings, StudentActivityLog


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
            'interview_start', 'interview_end',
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
        return obj.enrollments.filter(status='interview').count()

    def get_review_count(self, obj):
        return obj.enrollments.filter(status='review').count()

    def get_rejected_count(self, obj):
        return obj.enrollments.filter(status='rejected').count()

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


# ── Enrollment serializer (admin/imam) ────────────────────────────────────────

STUDENT_FIELDS = [
    'full_name', 'email', 'phone', 'gender', 'birth_date',
    'birth_place', 'current_address', 'social_status', 'professional_status',
    'profession_detail', 'education_level', 'university_major', 'quran_hizbs',
    'center_programs', 'previous_batches', 'active_member', 'memorized_texts',
    'email_verified', 'document',
]


class StudentEnrollmentSerializer(serializers.ModelSerializer):
    # Enrollment fields
    status_display = serializers.SerializerMethodField()
    exam_examiner_name = serializers.SerializerMethodField()
    program_name = serializers.CharField(source='program.name', read_only=True)
    program_registration_start = serializers.DateTimeField(source='program.registration_start', read_only=True)
    program_registration_end = serializers.DateTimeField(source='program.registration_end', read_only=True)
    program_interview_start = serializers.DateTimeField(source='program.interview_start', read_only=True, allow_null=True, default=None)
    program_interview_end = serializers.DateTimeField(source='program.interview_end', read_only=True, allow_null=True, default=None)

    # Student personal fields (read + write through)
    student_id = serializers.UUIDField(source='student.id', read_only=True)
    full_name = serializers.CharField(source='student.full_name', required=False)
    email = serializers.EmailField(source='student.email', required=False)
    phone = serializers.CharField(source='student.phone', required=False)
    gender = serializers.CharField(source='student.gender', required=False)
    birth_date = serializers.DateField(source='student.birth_date', required=False)
    birth_place = serializers.CharField(source='student.birth_place', required=False, allow_blank=True, allow_null=True)
    current_address = serializers.CharField(source='student.current_address', required=False, allow_blank=True, allow_null=True)
    social_status = serializers.CharField(source='student.social_status', required=False, allow_blank=True, allow_null=True)
    professional_status = serializers.CharField(source='student.professional_status', required=False, allow_blank=True, allow_null=True)
    profession_detail = serializers.CharField(source='student.profession_detail', required=False, allow_blank=True, allow_null=True)
    education_level = serializers.CharField(source='student.education_level', required=False)
    university_major = serializers.CharField(source='student.university_major', required=False, allow_blank=True, allow_null=True)
    quran_hizbs = serializers.IntegerField(source='student.quran_hizbs', required=False)
    center_programs = serializers.CharField(source='student.center_programs', required=False, allow_blank=True, allow_null=True)
    previous_batches = serializers.CharField(source='student.previous_batches', required=False, allow_blank=True, allow_null=True)
    active_member = serializers.CharField(source='student.active_member', required=False, allow_blank=True, allow_null=True)
    memorized_texts = serializers.CharField(source='student.memorized_texts', required=False, allow_blank=True, allow_null=True)
    email_verified = serializers.BooleanField(source='student.email_verified', required=False)
    document = serializers.FileField(source='student.document', required=False, allow_null=True)
    student_created_at = serializers.DateTimeField(source='student.created_at', read_only=True)

    class Meta:
        model = StudentEnrollment
        fields = [
            'id', 'student_id',
            'full_name', 'email', 'phone', 'gender', 'birth_date',
            'birth_place', 'current_address', 'social_status', 'professional_status',
            'profession_detail', 'education_level', 'university_major', 'quran_hizbs',
            'center_programs', 'previous_batches', 'active_member', 'memorized_texts',
            'email_verified', 'document', 'student_created_at',
            'program', 'program_name', 'program_registration_start', 'program_registration_end',
            'program_interview_start', 'program_interview_end',
            'status', 'status_display', 'interview_date', 'candidate_code', 'score', 'notes',
            'rejection_reason', 'result_notified',
            'exam_score', 'exam_passed', 'exam_notes', 'exam_date',
            'exam_examiner_name',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['program', 'candidate_code', 'student_id', 'student_created_at']

    def get_status_display(self, obj):
        return obj.get_status_display()

    def get_exam_examiner_name(self, obj):
        if obj.exam_examiner:
            return obj.exam_examiner.get_full_name() or obj.exam_examiner.username
        return None

    def update(self, instance, validated_data):
        student_data = validated_data.pop('student', {})
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if student_data:
            student = instance.student
            for attr, value in student_data.items():
                setattr(student, attr, value)
            student.save()
        return instance


class ExaminerUserSerializer(serializers.ModelSerializer):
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
        UserProfile.objects.create(user=user, role='examiner', phone=profile_data.get('phone', ''))
        return user

    def update(self, instance, validated_data):
        profile_data = validated_data.pop('profile', {})
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        profile, _ = UserProfile.objects.get_or_create(user=instance, defaults={'role': 'examiner'})
        if 'phone' in profile_data:
            profile.phone = profile_data['phone']
            profile.save()
        return instance


# ── Registration serializer ───────────────────────────────────────────────────

INTERVIEW_MIN_DATE = '2026-05-19'
INTERVIEW_MAX_DATE = '2026-07-23'
VALID_INTERVIEW_HOURS = [8, 9, 10, 11, 13]

class StudentRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    program_id = serializers.IntegerField(write_only=True)
    interview_date = serializers.DateTimeField(write_only=True, required=True)

    class Meta:
        model = Student
        fields = [
            'full_name', 'email', 'phone', 'gender', 'birth_date',
            'birth_place', 'current_address', 'social_status',
            'professional_status', 'profession_detail', 'education_level', 'university_major',
            'quran_hizbs', 'center_programs', 'previous_batches',
            'active_member', 'memorized_texts', 'document',
            'password', 'program_id', 'interview_date',
        ]
        extra_kwargs = {
            'email': {'validators': []},
            'profession_detail': {'required': False, 'allow_blank': True, 'allow_null': True},
        }

    def validate_birth_date(self, value):
        from datetime import date
        today = date.today()
        age = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
        if not (18 <= age <= 40):
            raise serializers.ValidationError("يجب أن يكون العمر بين 18 و 40 سنة.")
        return value

    def validate_interview_date(self, value):
        from datetime import date as date_type
        min_date = date_type.fromisoformat(INTERVIEW_MIN_DATE)
        max_date = date_type.fromisoformat(INTERVIEW_MAX_DATE)
        slot_date = value.date()
        if not (min_date <= slot_date <= max_date):
            raise serializers.ValidationError(
                "يرجى اختيار موعد ضمن فترة المقابلات المتاحة "
                f"({INTERVIEW_MIN_DATE} — {INTERVIEW_MAX_DATE})."
            )
        if value.hour not in VALID_INTERVIEW_HOURS:
            raise serializers.ValidationError(
                "يجب اختيار ساعة صحيحة (08:30 — 12:30 أو 13:30 — 14:30)."
            )
        return value


# ── Public status check ───────────────────────────────────────────────────────

class EnrollmentPublicSerializer(serializers.ModelSerializer):
    status_display = serializers.SerializerMethodField()
    program_name = serializers.CharField(source='program.name', read_only=True)
    full_name = serializers.CharField(source='student.full_name', read_only=True)
    email = serializers.EmailField(source='student.email', read_only=True)

    class Meta:
        model = StudentEnrollment
        fields = [
            'id', 'full_name', 'email', 'status', 'status_display',
            'interview_date', 'candidate_code', 'program_name', 'created_at',
        ]

    def get_status_display(self, obj):
        return obj.get_status_display()


# ── Student self-view ─────────────────────────────────────────────────────────

class EnrollmentSelfSerializer(serializers.ModelSerializer):
    status_display = serializers.SerializerMethodField()
    program_name = serializers.CharField(source='program.name', read_only=True)
    program_description = serializers.CharField(source='program.description', read_only=True)
    program_registration_start = serializers.DateTimeField(source='program.registration_start', read_only=True)
    program_registration_end = serializers.DateTimeField(source='program.registration_end', read_only=True)
    program_max_interviews_per_day = serializers.IntegerField(source='program.max_interviews_per_day', read_only=True)
    program_interview_start = serializers.DateTimeField(source='program.interview_start', read_only=True, allow_null=True, default=None)
    program_interview_end = serializers.DateTimeField(source='program.interview_end', read_only=True, allow_null=True, default=None)
    is_registration_open = serializers.SerializerMethodField()

    class Meta:
        model = StudentEnrollment
        fields = [
            'id', 'program', 'program_name', 'program_description',
            'program_registration_start', 'program_registration_end',
            'program_interview_start', 'program_interview_end',
            'program_max_interviews_per_day', 'is_registration_open',
            'status', 'status_display', 'interview_date', 'candidate_code',
            'score', 'notes', 'rejection_reason', 'result_notified', 'created_at',
        ]

    def get_status_display(self, obj):
        return obj.get_status_display()

    def get_is_registration_open(self, obj):
        return obj.program.is_registration_open()

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Hide final decision from student until admin/imam notifies them
        if instance.status in ('accepted', 'rejected') and not instance.result_notified:
            data['status'] = 'review'
            data['status_display'] = 'قيد المعالجة'
        # Never expose rejection reason to student
        data['rejection_reason'] = ''
        # Never expose notes to student
        data['notes'] = ''
        return data


class StudentSelfSerializer(serializers.ModelSerializer):
    enrollments = EnrollmentSelfSerializer(many=True, read_only=True)

    class Meta:
        model = Student
        exclude = ['password', 'document']


class CarouselSlideSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = CarouselSlide
        fields = ['id', 'image', 'image_url', 'alt_text', 'order', 'is_active']

    def get_image_url(self, obj):
        request = self.context.get('request')
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return ''


class SiteSettingsSerializer(serializers.ModelSerializer):
    video_file_url = serializers.SerializerMethodField()

    class Meta:
        model = SiteSettings
        fields = ['video_url', 'video_file', 'video_file_url', 'video_title', 'video_subtitle']

    def get_video_file_url(self, obj):
        request = self.context.get('request')
        if obj.video_file and request:
            return request.build_absolute_uri(obj.video_file.url)
        return ''


class StudentActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentActivityLog
        fields = ['id', 'changed_by_name', 'changed_by_role', 'changes', 'timestamp']


EDITABLE_PROFILE_FIELDS = [
    'full_name', 'phone', 'birth_date', 'birth_place', 'current_address',
    'social_status', 'professional_status', 'profession_detail',
    'education_level', 'university_major', 'quran_hizbs',
    'center_programs', 'previous_batches', 'active_member', 'memorized_texts',
]


class StudentProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = EDITABLE_PROFILE_FIELDS
        extra_kwargs = {f: {'required': False} for f in EDITABLE_PROFILE_FIELDS}

