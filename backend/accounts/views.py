from django.db.models import Q
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import PermissionSetting, Role, User
from .rbac import CATALOG, catalog_with_state
from .permissions import IsAdmin, IsTrainerOrAdmin
from .serializers import (
    AdminCreateUserSerializer,
    EmailTokenObtainPairSerializer,
    LogoutSerializer,
    MeSerializer,
    RegisterSerializer,
    UserSerializer,
)


class LoginView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = MeSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class LogoutView(APIView):
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            RefreshToken(serializer.validated_data["refresh"]).blacklist()
        except TokenError:
            pass  # already invalid/expired — nothing to revoke
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserListCreateView(generics.ListCreateAPIView):
    """GET  /api/auth/users/?role=MEMBER&search=ann  -> Trainer/Admin
       POST /api/auth/users/                         -> Admin only (any role)"""

    def get_permissions(self):
        return [IsAdmin()] if self.request.method == "POST" else [IsTrainerOrAdmin()]

    def get_serializer_class(self):
        return AdminCreateUserSerializer if self.request.method == "POST" else UserSerializer

    def get_queryset(self):
        qs = User.objects.all().order_by("full_name")
        role = self.request.query_params.get("role")
        search = self.request.query_params.get("search")
        if role:
            qs = qs.filter(role=role.upper())
        if search:
            qs = qs.filter(Q(full_name__icontains=search) | Q(email__icontains=search))
        # Trainers may only look up members
        if self.request.user.role == "TRAINER":
            qs = qs.filter(role="MEMBER", member_profile__assigned_trainer=self.request.user)
        return qs


class PermissionSettingsView(APIView):
    """Admin Access-Control page.
    GET   -> {"TRAINER": [{key,label,description,group,enabled}], "MEMBER": [...]}
    PATCH -> {"role": "TRAINER", "key": "add_members", "enabled": false}"""

    permission_classes = [IsAdmin]

    def get(self, request):
        return Response(catalog_with_state())

    def patch(self, request):
        role = request.data.get("role")
        key = request.data.get("key")
        enabled = request.data.get("enabled")
        valid = {row[0] for row in CATALOG.get(role, [])}
        if role not in (Role.TRAINER, Role.MEMBER) or key not in valid or not isinstance(enabled, bool):
            return Response({"detail": "Provide a valid role, key and boolean 'enabled'."}, status=status.HTTP_400_BAD_REQUEST)
        PermissionSetting.objects.update_or_create(role=role, key=key, defaults={"enabled": enabled})
        return Response(catalog_with_state())
