from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from django.utils import timezone
from datetime import timedelta
from students.models import UserProfile, Program


class Command(BaseCommand):
    help = 'Seed initial imam users and demo program'

    def handle(self, *args, **kwargs):
        # ── Superuser: admin ──
        self._create_superuser('admin', 'Admin', '', 'admin@centre-setif.dz', 'Admin@hsntech2025')

        # ── Imam: ybrihmat ──
        self._create_imam('ybrihmat', 'يونس', 'بريهمات', 'brihmat.info@gmail.com', 'Imam@hsntech2025', '0555000001')

        # ── Imam: demo ──
        self._create_imam('imam_demo', 'أحمد', 'بن علي', 'imam.demo@centre-setif.dz', 'Imam@demo2025', '0555123456')

        # ── Demo program ──
        now = timezone.now()
        prog, created = Program.objects.get_or_create(
            name='برنامج اليوم الواحد - دفعة 2026',
            defaults={
                'description': 'برنامج تعليمي مكثف مدته يوم كامل، يهدف إلى تطوير المهارات القرآنية والعلمية.',
                'registration_start': now - timedelta(days=5),
                'registration_end': now + timedelta(days=60),
                'max_registrations': 50,
                'max_waiting_list': 15,
                'max_interviews_per_day': 5,
                'is_active': True,
            }
        )
        imam_demo = User.objects.filter(username='imam_demo').first()
        ybrihmat  = User.objects.filter(username='ybrihmat').first()
        if imam_demo: prog.imams.add(imam_demo)
        if ybrihmat:  prog.imams.add(ybrihmat)
        prog.save()
        action = 'Created' if created else 'Exists'
        self.stdout.write(f'  Program [{action}]: {prog.name}')

    def _create_superuser(self, username, first, last, email, password):
        user, created = User.objects.get_or_create(username=username, defaults={
            'first_name': first, 'last_name': last, 'email': email,
            'is_active': True, 'is_staff': True, 'is_superuser': True,
        })
        if not created:
            user.is_staff = True
            user.is_superuser = True
        user.set_password(password)
        user.save()
        action = 'Created' if created else 'Updated'
        self.stdout.write(f'  Superuser [{action}]: {username} / {password}')

    def _create_imam(self, username, first, last, email, password, phone):
        user, created = User.objects.get_or_create(username=username, defaults={
            'first_name': first, 'last_name': last, 'email': email, 'is_active': True,
        })
        user.set_password(password)
        user.save()
        profile, _ = UserProfile.objects.get_or_create(user=user, defaults={'role': 'imam', 'phone': phone})
        profile.role = 'imam'
        profile.save()
        action = 'Created' if created else 'Updated'
        self.stdout.write(f'  Imam [{action}]: {username} / {password}')
