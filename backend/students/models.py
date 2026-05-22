from django.db import models
import uuid
from django.utils import timezone
import random
import string

class Student(models.Model):
    GENDER_CHOICES = [
        ('ذكر', 'ذكر'),
        ('أنثى', 'أنثى'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'قيد التحقق'),
        ('verified', 'تم التحقق من البريد'),
        ('review', 'قيد المراجعة'),
        ('interview', 'تم تحديد المقابلة'),
        ('accepted', 'مقبول'),
        ('rejected', 'مرفوض'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    full_name = models.CharField(max_length=255, verbose_name="الاسم واللقب")
    email = models.EmailField(verbose_name="البريد الإلكتروني")
    phone = models.CharField(max_length=20, verbose_name="رقم الهاتف")
    gender = models.CharField(max_length=10, choices=GENDER_CHOICES, verbose_name="الجنس")
    birth_date = models.DateField(verbose_name="تاريخ الازدياد")
    birth_place = models.CharField(max_length=255, null=True, blank=True, verbose_name="مكان الازدياد")
    current_address = models.TextField(null=True, blank=True, verbose_name="عنوان الإقامة الحالي")
    social_status = models.CharField(max_length=50, null=True, blank=True, verbose_name="الحالة الاجتماعية")
    professional_status = models.CharField(max_length=100, null=True, blank=True, verbose_name="الحالة المهنية")
    education_level = models.CharField(max_length=100, verbose_name="المستوى العلمي")
    university_major = models.CharField(max_length=255, null=True, blank=True, verbose_name="التخصص الجامعي")
    quran_hizbs = models.IntegerField(default=0, verbose_name="عدد الأحزاب المحفوظة")
    center_programs = models.JSONField(default=list, verbose_name="البرامج المشارك فيها")
    previous_batches = models.JSONField(default=list, verbose_name="المشاركة في الدفعات السابقة")

    
    email_verified = models.BooleanField(default=False, verbose_name="البريد الإلكتروني مفعل")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', verbose_name="الحالة")
    interview_date = models.DateTimeField(null=True, blank=True, verbose_name="موعد المقابلة")
    candidate_code = models.CharField(max_length=20, unique=True, null=True, blank=True, verbose_name="رمز المترشح")
    score = models.IntegerField(null=True, blank=True, verbose_name="النتيجة")
    document = models.FileField(upload_to='documents/', null=True, blank=True, verbose_name="الوثائق")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


    def generate_candidate_code(self):
        import secrets
        year = timezone.now().strftime("%y")
        # Use unambiguous characters only (no 0/O, I/1 confusion)
        charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        for _ in range(10):  # retry up to 10 times to guarantee uniqueness
            suffix = "".join(secrets.choice(charset) for _ in range(5))
            code = f"YW{year}-{suffix}"
            if not Student.objects.filter(candidate_code=code).exists():
                return code
        # Extremely unlikely fallback — extend suffix length
        suffix = "".join(secrets.choice(charset) for _ in range(8))
        return f"YW{year}-{suffix}"

    def save(self, *args, **kwargs):
        if self.email_verified and not self.candidate_code and self.status == 'verified':
            self.candidate_code = self.generate_candidate_code()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.full_name
