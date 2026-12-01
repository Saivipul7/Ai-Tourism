"""UserProfile model for role-based access (Tourist, Business Owner, Admin)."""

from django.conf import settings
from django.db import models


class UserProfile(models.Model):
    """Stores role and profile preferences for each user."""

    ROLE_CHOICES = [
        ("tourist", "Tourist"),
        ("business_owner", "Business Owner"),
        ("admin", "Admin"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="tourist")
    phone = models.CharField(max_length=30, blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="")
    bio = models.TextField(blank=True, default="")
    business_name = models.CharField(max_length=160, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username} ({self.role})"


def get_or_create_profile(user) -> UserProfile:
    """Safely retrieve or create a UserProfile for an existing or newly created user."""
    profile, _ = UserProfile.objects.get_or_create(
        user=user,
        defaults={"role": "admin" if (user.is_superuser or user.is_staff) else "tourist"},
    )
    return profile


def get_effective_role(user) -> str:
    """Resolve effective role, honoring Django superuser/staff status."""
    if not user or not user.is_authenticated:
        return "guest"
    if user.is_superuser or user.is_staff:
        return "admin"
    profile = get_or_create_profile(user)
    return profile.role
