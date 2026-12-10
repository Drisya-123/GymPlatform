from rest_framework import serializers

from accounts.models import Role, User
from scheduling.models import GymClass

from .models import CheckIn


class CheckInSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    member_email = serializers.CharField(source="member.email", read_only=True)
    class_title = serializers.CharField(source="gym_class.title", read_only=True, default=None)

    class Meta:
        model = CheckIn
        fields = ("id", "member", "member_name", "member_email", "date", "checked_in_at", "gym_class", "class_title")
        read_only_fields = fields


class CheckInRequestSerializer(serializers.Serializer):
    member = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role=Role.MEMBER, is_active=True), required=False
    )
    gym_class = serializers.PrimaryKeyRelatedField(queryset=GymClass.objects.all(), required=False, allow_null=True)
