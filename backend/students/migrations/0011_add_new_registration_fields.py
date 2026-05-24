from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('students', '0010_program_interview_dates'),
    ]

    operations = [
        migrations.AddField(
            model_name='student',
            name='center_programs',
            field=models.CharField(default='لا', max_length=10, verbose_name='مشارك في برامج المركز'),
        ),
        migrations.AlterField(
            model_name='student',
            name='previous_batches',
            field=models.CharField(default='لا', max_length=10, verbose_name='المشاركة في الدفعات السابقة'),
        ),
        migrations.AddField(
            model_name='student',
            name='active_member',
            field=models.CharField(default='لا', max_length=10, verbose_name='عضو ناشط في مؤسسة'),
        ),
        migrations.AddField(
            model_name='student',
            name='memorized_texts',
            field=models.CharField(default='لا', max_length=10, verbose_name='يحفظ شيئاً من المتون'),
        ),
        migrations.AddField(
            model_name='student',
            name='profession_detail',
            field=models.CharField(blank=True, max_length=255, null=True, verbose_name='تفاصيل المهنة'),
        ),
    ]
