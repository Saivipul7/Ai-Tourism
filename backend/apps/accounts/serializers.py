"""Serializers for user registration, login, profile, and admin user management."""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import UserProfile, get_effective_role, get_or_create_profile

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Public representation of the authenticated user with role and profile details."""

    role = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField()
    city = serializers.SerializerMethodField()
    bio = serializers.SerializerMethodField()
    business_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "is_staff",
            "is_superuser",
            "is_active",
            "date_joined",
            "role",
            "phone",
            "city",
            "bio",
            "business_name",
        )

    def get_role(self, obj):
        return get_effective_role(obj)

    def get_phone(self, obj):
        return get_or_create_profile(obj).phone

    def get_city(self, obj):
        return get_or_create_profile(obj).city

    def get_bio(self, obj):
        return get_or_create_profile(obj).bio

    def get_business_name(self, obj):
        return get_or_create_profile(obj).business_name


class RegisterSerializer(serializers.Serializer):
    """Validates and creates a new user account (Tourist or Business Owner)."""

    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    password2 = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(
        choices=["tourist", "business_owner"],
        default="tourist",
        required=False,
    )
    business_name = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")

    def validate_username(self, value):
        cleaned = value.strip()
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("A user with this username already exists.")
        return cleaned

    def validate_email(self, value):
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return cleaned

    def validate(self, attrs):
        if attrs["password"] != attrs["password2"]:
            raise serializers.ValidationError({"password2": "Passwords do not match."})
        user = User(username=attrs["username"], email=attrs["email"])
        validate_password(attrs["password"], user=user)
        return attrs

    def create(self, validated_data):
        role = validated_data.get("role", "tourist")
        business_name = (validated_data.get("business_name") or "").strip()
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
        )
        UserProfile.objects.update_or_create(
            user=user,
            defaults={"role": role, "business_name": business_name},
        )
        return user


class LoginSerializer(serializers.Serializer):
    """Authenticates a user using either username or email (case-insensitive)."""

    username = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text="Username or email address",
    )
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identifier = (attrs.get("username") or attrs.get("email") or "").strip()
        password = attrs.get("password", "")

        if not identifier:
            raise serializers.ValidationError({"username": "Username or email is required."})

        candidates = []
        if "@" in identifier:
            candidates = list(User.objects.filter(email__iexact=identifier).order_by("id"))
        else:
            user_obj = User.objects.filter(username__iexact=identifier).first()
            if user_obj:
                candidates = [user_obj]

        matched_user = None
        inactive_match = False
        for candidate in candidates:
            if candidate.check_password(password):
                if not candidate.is_active:
                    inactive_match = True
                    continue
                matched_user = candidate
                break

        if not matched_user:
            if inactive_match:
                raise serializers.ValidationError({"detail": "This account is inactive."})
            raise serializers.ValidationError({"detail": "Invalid credentials."})

        attrs["user"] = matched_user
        return attrs


class ProfileUpdateSerializer(serializers.Serializer):
    """Allows an authenticated user to update profile fields or apply as business owner."""

    email = serializers.EmailField(required=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)
    business_name = serializers.CharField(max_length=160, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=["tourist", "business_owner"], required=False)

    def validate_email(self, value):
        cleaned = value.strip().lower()
        user = self.context["request"].user
        if User.objects.filter(email__iexact=cleaned).exclude(pk=user.pk).exists():
            raise serializers.ValidationError("This email address is already in use.")
        return cleaned

    def update(self, instance, validated_data):
        if "email" in validated_data:
            instance.email = validated_data["email"]
            instance.save(update_fields=["email"])

        profile = get_or_create_profile(instance)
        for field in ("phone", "city", "bio", "business_name"):
            if field in validated_data:
                setattr(profile, field, validated_data[field].strip())
        if "role" in validated_data and not (instance.is_staff or instance.is_superuser):
            profile.role = validated_data["role"]
        profile.save()
        return instance


class AdminUserUpdateSerializer(serializers.Serializer):
    """Allows admins to update user role or active status."""

    role = serializers.ChoiceField(choices=[c[0] for c in UserProfile.ROLE_CHOICES], required=False)
    is_active = serializers.BooleanField(required=False)
