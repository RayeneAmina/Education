from django.db import migrations, models
import django.db.models.deletion


def migrate_enrollments(apps, schema_editor):
    Student = apps.get_model('students', 'Student')
    StudentEnrollment = apps.get_model('students', 'StudentEnrollment')
    for student in Student.objects.select_related('program').all():
        if student.program_id:
            try:
                StudentEnrollment.objects.get_or_create(
                    student=student,
                    program_id=student.program_id,
                    defaults={
                        'status': student.status or 'pending',
                        'interview_date': student.interview_date,
                        'candidate_code': student.candidate_code or None,
                        'score': student.score,
                        'notes': student.notes or '',
                    },
                )
            except Exception:
                pass


class Migration(migrations.Migration):

    dependencies = [
        ('students', '0008_student_email_unique'),
    ]

    operations = [
        migrations.CreateModel(
            name='StudentEnrollment',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('status', models.CharField(
                    choices=[
                        ('pending', 'قيد التحقق'),
                        ('verified', 'تم التحقق من البريد'),
                        ('waiting', 'قائمة الانتظار'),
                        ('review', 'قيد المراجعة'),
                        ('interview', 'تم تحديد المقابلة'),
                        ('accepted', 'مقبول'),
                        ('rejected', 'مرفوض'),
                    ],
                    default='pending',
                    max_length=20,
                    verbose_name='الحالة',
                )),
                ('interview_date', models.DateTimeField(blank=True, null=True, verbose_name='موعد المقابلة')),
                ('candidate_code', models.CharField(blank=True, max_length=20, null=True, unique=True, verbose_name='رمز المترشح')),
                ('score', models.IntegerField(blank=True, null=True, verbose_name='النتيجة')),
                ('notes', models.TextField(blank=True, verbose_name='ملاحظات')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('program', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='enrollments', to='students.program', verbose_name='البرنامج')),
                ('student', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='enrollments', to='students.student', verbose_name='الطالب')),
            ],
            options={
                'verbose_name': 'تسجيل',
                'ordering': ['-created_at'],
                'unique_together': {('student', 'program')},
            },
        ),
        migrations.RunPython(migrate_enrollments, migrations.RunPython.noop),
        migrations.RemoveField(model_name='student', name='program'),
        migrations.RemoveField(model_name='student', name='status'),
        migrations.RemoveField(model_name='student', name='interview_date'),
        migrations.RemoveField(model_name='student', name='candidate_code'),
        migrations.RemoveField(model_name='student', name='score'),
        migrations.RemoveField(model_name='student', name='center_programs'),
        migrations.RemoveField(model_name='student', name='notes'),
    ]
