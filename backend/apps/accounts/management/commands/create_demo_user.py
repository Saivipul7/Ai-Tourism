"""Idempotent management command to create demo users for Tourist, Business Owner, and Admin roles."""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from apps.accounts.models import UserProfile

User = get_user_model()


class Command(BaseCommand):
    help = "Create or update demo users for Tourist, Business Owner, and Admin roles."

    def handle(self, *args, **options):
        accounts = [
            ("demo", "demo@tripwise.local", "demo12345", "tourist", False, ""),
            ("owner", "owner@tripwise.local", "owner12345", "business_owner", False, "Himalayan Heritage Stays"),
            ("admin_demo", "admin@tripwise.local", "admin12345", "admin", True, ""),
        ]
        for username, email, password, role, is_staff, biz_name in accounts:
            user, created = User.objects.get_or_create(
                username=username,
                defaults={"email": email, "is_staff": is_staff},
            )
            user.email = email
            user.is_staff = is_staff
            user.set_password(password)
            user.save()
            UserProfile.objects.update_or_create(
                user=user,
                defaults={"role": role, "business_name": biz_name},
            )
            action = "Created" if created else "Updated"
            self.stdout.write(self.style.SUCCESS(f"{action} {role} user: {username} / {password}"))
