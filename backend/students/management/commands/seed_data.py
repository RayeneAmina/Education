from django.core.management.base import BaseCommand
from django.contrib.auth.models import User


class Command(BaseCommand):
    help = 'Ensure admin superuser exists'

    def handle(self, *args, **kwargs):
        user, created = User.objects.get_or_create(username='admin', defaults={
            'first_name': 'Admin', 'last_name': '', 'email': 'admin@centre-setif.dz',
            'is_active': True, 'is_staff': True, 'is_superuser': True,
        })
        if not created:
            user.is_staff = True
            user.is_superuser = True
        user.set_password('Admin@hsntech2025')
        user.save()
        action = 'Created' if created else 'OK'
        self.stdout.write(f'  Admin [{action}]: admin')
