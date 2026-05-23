from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('students', '0009_studentenrollment'),
    ]

    operations = [
        migrations.AddField(
            model_name='program',
            name='interview_start',
            field=models.DateTimeField(blank=True, null=True, verbose_name='بداية فترة المقابلات'),
        ),
        migrations.AddField(
            model_name='program',
            name='interview_end',
            field=models.DateTimeField(blank=True, null=True, verbose_name='نهاية فترة المقابلات'),
        ),
    ]
