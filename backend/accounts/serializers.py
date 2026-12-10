from django.contrib.auth import password_validation
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .models import MemberProfile, Role, TrainerProfile, User
from .rbac import effective_permissions, has_perm, modules_for


class MemberProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = MemberProfile
        exclude = ("user",)


class TrainerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = TrainerProfile
        exclude = ("user",)


class UserSerializer(serializers.ModelSerializer):
    modules = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "email", "full_name", "phone", "role", "is_active", "date_joined", "modules", "permissions")
        read_only_fields = fields

    def get_permissions(self, obj):
        return effective_permissions(obj.role)

    def get_modules(self, obj):
        return modules_for(obj, effective_permissions(obj.role))


class MeSerializer(UserSerializer):
    """Used by /api/auth/me/ — includes the role profile; name/phone are editable."""

    profile = serializers.SerializerMethodField()

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ("profile",)
        read_only_fields = ("id", "email", "role", "is_active", "date_joined", "modules", "permissions", "profile")

    def get_profile(self, obj):
        if obj.role == Role.MEMBER and hasattr(obj, "member_profile"):
            data = MemberProfileSerializer(obj.member_profile).data
            trainer = obj.member_profile.assigned_trainer
            data["assigned_trainer"] = None
            if trainer and has_perm(obj, "view_trainer_info"):
                tp = getattr(trainer, "trainer_profile", None)
                data["assigned_trainer"] = {
                    "id": trainer.id, "full_name": trainer.full_name, "email": trainer.email, "phone": trainer.phone,
                    "specialization": tp.specialization if tp else "",
                    "experience_years": tp.experience_years if tp else 0,
                    "bio": tp.bio if tp else "",
                }
            return data
        if obj.role == Role.TRAINER and hasattr(obj, "trainer_profile"):
            return TrainerProfileSerializer(obj.trainer_profile).data
        return None


class _PasswordMixin:
    def validate_password(self, value):
        password_validation.validate_password(value)
        return value


class RegisterSerializer(_PasswordMixin, serializers.ModelSerializer):
    """Public self-registration. Always creates a MEMBER."""

    password = serializers.CharField(write_only=True, min_length=8, style={"input_type": "password"})

    class Meta:
        model = User
        fields = ("email", "full_name", "phone", "password")

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def create(self, validated_data):
        return User.objects.create_user(role=Role.MEMBER, **validated_data)

    def to_representation(self, instance):
        refresh = RefreshToken.for_user(instance)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": UserSerializer(instance).data,
            "modules": modules_for(instance),
        }


class AdminCreateUserSerializer(RegisterSerializer):
    """Admin-only: create a user with any role (e.g. a TRAINER)."""

    class Meta(RegisterSerializer.Meta):
        fields = RegisterSerializer.Meta.fields + ("role",)

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)

    def to_representation(self, instance):
        return UserSerializer(instance).data


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    """JWT login with email + password; response also carries user and modules."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["email"] = user.email
        return token

    def validate(self, attrs):
        data = super().validate(attrs)  # -> {"refresh", "access"}
        data["user"] = UserSerializer(self.user).data
        data["modules"] = modules_for(self.user)
        return data


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()
