from django.db import models
import uuid
from django.utils import timezone
from django.contrib.auth.models import User
from django.contrib.auth.hashers import make_password, check_password as django_check_password
import secrets


class Program(models.Model):
    name = models.CharField(max_length=255, verbose_name="اسم البرنامج")
    description = models.TextField(blank=True, verbose_name="الوصف")
    registration_start = models.DateTimeField(verbose_name="بداية التسجيل")
    registration_end = models.DateTimeField(verbose_name="نهاية التسجيل")
    interview_start = models.DateTimeField(null=True, blank=True, verbose_name="بداية فترة المقابلات")
    interview_end = models.DateTimeField(null=True, blank=True, verbose_name="نهاية فترة المقابلات")
    max_registrations = models.IntegerField(default=100, verbose_name="الحد الأقصى للتسجيلات")
    max_waiting_list = models.IntegerField(default=50, verbose_name="الحد الأقصى لقائمة الانتظار")
    max_interviews_per_day = models.IntegerField(default=10, verbose_name="الحد الأقصى للمقابلات في الساعة الواحدة")
    imams = models.ManyToManyField(User, blank=True, related_name='managed_programs', verbose_name="الأئمة المسؤولون")
    is_active = models.BooleanField(default=True, verbose_name="نشط")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "برنامج"
        ordering = ['-created_at']

    def registered_count(self):
        return self.enrollments.filter(status__in=['verified', 'review', 'interview', 'accepted']).count()

    def waiting_count(self):
        return self.enrollments.filter(status='waiting').count()

    def accepted_count(self):
        return self.enrollments.filter(status='accepted').count()

    def is_registration_open(self):
        now = timezone.now()
        return self.is_active and self.registration_start <= now <= self.registration_end

    def interviews_on_date(self, date):
        return self.enrollments.filter(interview_date__date=date).count()

    def interviews_in_hour(self, dt):
        """Count enrollments whose interview falls in the same calendar hour as dt."""
        return self.enrollments.filter(
            interview_date__year=dt.year,
            interview_date__month=dt.month,
            interview_date__day=dt.day,
            interview_date__hour=dt.hour,
        ).count()

    def __str__(self):
        return self.name


class UserProfile(models.Model):
    ROLE_CHOICES = [('admin', 'مدير'), ('imam', 'إمام'), ('examiner', 'فاحص')]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='imam')
    phone = models.CharField(max_length=20, blank=True)

    class Meta:
        verbose_name = "ملف المستخدم"

    def __str__(self):
        return f"{self.user.get_full_name()} ({self.get_role_display()})"


class Student(models.Model):
    GENDER_CHOICES = [('ذكر', 'ذكر'), ('أنثى', 'أنثى')]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    full_name = models.CharField(max_length=255, verbose_name="الاسم واللقب")
    email = models.EmailField(verbose_name="البريد الإلكتروني", unique=True)
    password = models.CharField(max_length=255, blank=True, verbose_name="كلمة المرور")
    phone = models.CharField(max_length=20, verbose_name="رقم الهاتف")
    gender = models.CharField(max_length=10, choices=GENDER_CHOICES, verbose_name="الجنس")
    birth_date = models.DateField(verbose_name="تاريخ الازدياد")
    birth_place = models.CharField(max_length=255, null=True, blank=True, verbose_name="مكان الازدياد")
    current_address = models.TextField(null=True, blank=True, verbose_name="عنوان الإقامة الحالي")
    social_status = models.CharField(max_length=50, null=True, blank=True, verbose_name="الحالة الاجتماعية")
    professional_status = models.CharField(max_length=100, null=True, blank=True, verbose_name="الحالة المهنية")
    profession_detail = models.CharField(max_length=255, null=True, blank=True, verbose_name="تفاصيل المهنة")
    education_level = models.CharField(max_length=100, verbose_name="المستوى العلمي")
    university_major = models.CharField(max_length=255, null=True, blank=True, verbose_name="التخصص الجامعي")
    quran_hizbs = models.IntegerField(default=0, verbose_name="عدد الأحزاب المحفوظة")
    center_programs = models.CharField(max_length=10, default="لا", verbose_name="مشارك في برامج المركز")
    previous_batches = models.CharField(max_length=10, default="لا", verbose_name="المشاركة في الدفعات السابقة")
    active_member = models.CharField(max_length=10, default="لا", verbose_name="عضو ناشط في مؤسسة")
    memorized_texts = models.CharField(max_length=10, default="لا", verbose_name="يحفظ شيئاً من المتون")

    email_verified = models.BooleanField(default=False, verbose_name="البريد الإلكتروني مفعل")
    document = models.FileField(upload_to='documents/', null=True, blank=True, verbose_name="الوثائق")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def set_password(self, raw_password):
        self.password = make_password(raw_password)

    def check_password(self, raw_password):
        return django_check_password(raw_password, self.password)

    def __str__(self):
        return self.full_name


STATUS_CHOICES = [
    ('pending',   'قيد التحقق'),
    ('verified',  'تم التحقق من البريد'),
    ('waiting',   'قائمة الانتظار'),
    ('interview', 'تم تحديد المقابلة'),
    ('absent',    'غائب عن المقابلة'),
    ('review',    'قيد المعالجة'),
    ('accepted',  'مقبول'),
    ('rejected',  'غير مقبول'),
]


class StudentEnrollment(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='enrollments',
                                verbose_name="الطالب")
    program = models.ForeignKey(Program, on_delete=models.CASCADE, related_name='enrollments',
                                verbose_name="البرنامج")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending',
                              verbose_name="الحالة")
    interview_date = models.DateTimeField(null=True, blank=True, verbose_name="موعد المقابلة")
    candidate_code = models.CharField(max_length=20, unique=True, null=True, blank=True,
                                      verbose_name="رمز المترشح")
    score = models.IntegerField(null=True, blank=True, verbose_name="النتيجة")
    notes = models.TextField(blank=True, verbose_name="ملاحظات")
    rejection_reason = models.TextField(blank=True, verbose_name="سبب الرفض")
    result_notified = models.BooleanField(default=False, verbose_name="تم إشعار الطالب بالنتيجة")

    # Quran exam fields
    exam_score = models.PositiveSmallIntegerField(null=True, blank=True, verbose_name="نتيجة الاختبار القرآني (/20)")
    exam_passed = models.BooleanField(null=True, blank=True, verbose_name="اجتاز الاختبار")
    exam_notes = models.TextField(blank=True, verbose_name="ملاحظات الاختبار")
    exam_examiner = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL,
                                      related_name='examined_enrollments', verbose_name="الفاحص")
    exam_date = models.DateTimeField(null=True, blank=True, verbose_name="تاريخ الاختبار")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "تسجيل"
        unique_together = [('student', 'program')]
        ordering = ['-created_at']

    def generate_candidate_code(self):
        year = timezone.now().strftime("%y")
        charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        for _ in range(10):
            suffix = "".join(secrets.choice(charset) for _ in range(5))
            code = f"YW{year}-{suffix}"
            if not StudentEnrollment.objects.filter(candidate_code=code).exists():
                return code
        suffix = "".join(secrets.choice(charset) for _ in range(8))
        return f"YW{year}-{suffix}"

    def save(self, *args, **kwargs):
        if self.student.email_verified and not self.candidate_code and self.status == 'verified':
            self.candidate_code = self.generate_candidate_code()
        super().save(*args, **kwargs)

    def get_status_display(self):
        return dict(STATUS_CHOICES).get(self.status, self.status)

    def __str__(self):
        return f"{self.student.full_name} — {self.program.name}"


class SMTPConfig(models.Model):
    host = models.CharField(max_length=255, default='smtp.gmail.com', verbose_name="الخادم")
    port = models.IntegerField(default=587, verbose_name="المنفذ")
    username = models.CharField(max_length=255, verbose_name="اسم المستخدم")
    password = models.CharField(max_length=255, verbose_name="كلمة المرور")
    use_tls = models.BooleanField(default=True, verbose_name="تشفير TLS")
    from_email = models.CharField(max_length=255, verbose_name="عنوان الإرسال")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'إعدادات البريد'

    @classmethod
    def get_active(cls):
        return cls.objects.first()

    @classmethod
    def seed_from_env(cls):
        import os
        if not cls.objects.exists():
            cls.objects.create(
                host=os.getenv('EMAIL_HOST', 'smtp.gmail.com'),
                port=int(os.getenv('EMAIL_PORT', 587)),
                username=os.getenv('EMAIL_HOST_USER', ''),
                password=os.getenv('EMAIL_HOST_PASSWORD', ''),
                use_tls=os.getenv('EMAIL_USE_TLS', 'True') == 'True',
                from_email=os.getenv('DEFAULT_FROM_EMAIL', ''),
            )

    def __str__(self):
        return f"SMTP: {self.host}:{self.port} ({self.username})"


class CarouselSlide(models.Model):
    image = models.ImageField(upload_to='carousel/', verbose_name='الصورة')
    alt_text = models.CharField(max_length=200, blank=True, verbose_name='النص البديل')
    order = models.PositiveIntegerField(default=0, verbose_name='الترتيب')
    is_active = models.BooleanField(default=True, verbose_name='نشط')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = 'شريحة الكاروسيل'

    def __str__(self):
        return self.alt_text or f'شريحة {self.id}'


class SiteSettings(models.Model):
    video_url = models.URLField(blank=True, verbose_name='رابط الفيديو (YouTube)')
    video_file = models.FileField(upload_to='videos/', blank=True, null=True, verbose_name='ملف الفيديو')
    video_title = models.CharField(max_length=200, blank=True, default='كيفية التسجيل في الموقع', verbose_name='عنوان الفيديو')
    video_subtitle = models.CharField(max_length=400, blank=True, default='شاهد خطوات التسجيل بالتفصيل', verbose_name='وصف الفيديو')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'إعدادات الموقع'

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(id=1)
        return obj

    def __str__(self):
        return 'إعدادات الموقع'


PROFILE_FIELD_LABELS = {
    'full_name': 'الاسم واللقب',
    'phone': 'رقم الهاتف',
    'birth_date': 'تاريخ الازدياد',
    'birth_place': 'مكان الازدياد',
    'current_address': 'عنوان الإقامة الحالي',
    'social_status': 'الحالة الاجتماعية',
    'professional_status': 'الحالة المهنية',
    'profession_detail': 'تفاصيل المهنة',
    'education_level': 'المستوى العلمي',
    'university_major': 'التخصص الجامعي',
    'quran_hizbs': 'أحزاب القرآن المحفوظة',
    'center_programs': 'مشارك في برامج المركز',
    'previous_batches': 'الدفعات السابقة',
    'active_member': 'عضو ناشط',
    'memorized_texts': 'يحفظ متوناً',
}


class StudentActivityLog(models.Model):
    enrollment = models.ForeignKey(
        'StudentEnrollment', on_delete=models.CASCADE,
        related_name='activity_logs', verbose_name='التسجيل'
    )
    changed_by_name = models.CharField(max_length=200, verbose_name='المُعدِّل')
    changed_by_role = models.CharField(max_length=20, verbose_name='الدور')
    changes = models.JSONField(default=list, verbose_name='التغييرات')
    timestamp = models.DateTimeField(auto_now_add=True, verbose_name='التوقيت')

    class Meta:
        ordering = ['-timestamp']
        verbose_name = 'سجل النشاط'
