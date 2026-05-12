from django.db import models
import uuid
from django.utils import timezone
import random
import string

class Student(models.Model):
    GENDER_CHOICES = [
        ('M', 'ذكر'),
        ('F', 'أنثى'),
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
    full_name = models.CharField(max_length=255, verbose_name="الاسم الكامل")
    email = models.EmailField(verbose_name="البريد الإلكتروني")
    phone = models.CharField(max_length=20, verbose_name="رقم الهاتف")
    gender = models.CharField(max_length=1, choices=GENDER_CHOICES, verbose_name="الجنس")
    birth_date = models.DateField(verbose_name="تاريخ الميلاد")
    wilaya = models.CharField(max_length=50, verbose_name="الولاية")
    education_level = models.CharField(max_length=100, verbose_name="المستوى الدراسي")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', verbose_name="الحالة")
    interview_date = models.DateTimeField(null=True, blank=True, verbose_name="موعد المقابلة")
    candidate_code = models.CharField(max_length=20, unique=True, null=True, blank=True, verbose_name="رمز المترشح")
    score = models.IntegerField(null=True, blank=True, verbose_name="النتيجة")
    document = models.FileField(upload_to='documents/', null=True, blank=True, verbose_name="الوثائق")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def generate_candidate_code(self):
        year = timezone.now().year
        # Count only verified students to get sequential numbers
        count = Student.objects.filter(status='verified', created_at__year=year).count() + 1
        return f"ST{year}-{str(count).zfill(6)}"

    def save(self, *args, **kwargs):
        if not self.candidate_code and self.status == 'verified':
            self.candidate_code = self.generate_candidate_code()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.full_name

class OTPVerification(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='otps')
    otp_code = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    is_used = models.BooleanField(default=False)

    def is_valid(self):
        return not self.is_used and timezone.now() < self.expires_at

    @staticmethod
    def generate_otp():
        return ''.join(random.choices(string.digits, k=6))
