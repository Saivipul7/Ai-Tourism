"""Idempotent management command to create a demo user for testing."""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()


class Command(BaseCommand):
    help = "Create or update the demo user (demo / demo12345)."

    def handle(self, *args, **options):
        user, created = User.objects.get_or_create(
            username="demo",
            defaults={"email": "demo@tripwise.local"},
        )
        user.email = "demo@tripwise.local"
        user.set_password("demo12345")
        user.save()
        action = "Created" if created else "Updated"
        self.stdout.write(self.style.SUCCESS(f"{action} demo user: demo / demo12345"))
