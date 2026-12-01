"""Role-based DRF permission classes."""

from rest_framework.permissions import BasePermission

from .models import get_effective_role


class IsAdminRole(BasePermission):
    """Allow access only to admin role or Django staff/superuser accounts."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return get_effective_role(request.user) == "admin"


class IsBusinessOwnerOrAdmin(BasePermission):
    """Allow access to business owners and admins."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return get_effective_role(request.user) in ("business_owner", "admin")
