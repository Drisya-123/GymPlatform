from rest_framework.permissions import BasePermission

from .models import Role


class _RolePermission(BasePermission):
    allowed_roles = ()

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in self.allowed_roles)


class IsAdmin(_RolePermission):
    message = "Admin access required."
    allowed_roles = (Role.ADMIN,)


class IsTrainerOrAdmin(_RolePermission):
    message = "Trainer or Admin access required."
    allowed_roles = (Role.TRAINER, Role.ADMIN)


class IsMember(_RolePermission):
    message = "Member access required."
    allowed_roles = (Role.MEMBER,)


def has_feature(user, key):
    """Admin always passes; Trainer/Member need the Admin toggle `key` enabled."""
    from .rbac import has_perm
    return has_perm(user, key)
