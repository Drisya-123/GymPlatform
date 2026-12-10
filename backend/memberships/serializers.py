from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from accounts.models import Role, User

from .models import MembershipPlan, Subscription
from .services import find_overlap


class MembershipPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = MembershipPlan
        fields = ("id", "name", "description", "duration_days", "price", "is_active", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_duration_days(self, value):
        if value < 1:
            raise serializers.ValidationError("Duration must be at least 1 day.")
        return value

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Price cannot be negative.")
        return value


class _MemberBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "full_name", "email", "phone")


class _PlanBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = MembershipPlan
        fields = ("id", "name", "duration_days", "price")


class SubscriptionSerializer(serializers.ModelSerializer):
    member = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(role=Role.MEMBER))
    plan = serializers.PrimaryKeyRelatedField(queryset=MembershipPlan.objects.all())
    member_detail = _MemberBriefSerializer(source="member", read_only=True)
    plan_detail = _PlanBriefSerializer(source="plan", read_only=True)
    current_status = serializers.CharField(read_only=True)
    days_left = serializers.IntegerField(read_only=True)
    reminder_count = serializers.SerializerMethodField()
    last_reminder_at = serializers.SerializerMethodField()

    class Meta:
        model = Subscription
        fields = (
            "id", "member", "member_detail", "plan", "plan_detail",
            "start_date", "end_date", "amount_paid",
            "status", "current_status", "days_left",
            "reminder_count", "last_reminder_at", "created_at",
        )
        read_only_fields = ("id", "end_date", "status", "created_at")
        extra_kwargs = {"amount_paid": {"required": False}, "start_date": {"required": False}}

    def get_reminder_count(self, obj):
        value = getattr(obj, "reminder_count", None)
        return obj.reminders.count() if value is None else value

    def get_last_reminder_at(self, obj):
        if hasattr(obj, "last_reminder_at"):
            return obj.last_reminder_at
        last = obj.reminders.first()
        return last.sent_at if last else None

    def validate_plan(self, plan):
        if not plan.is_active:
            raise serializers.ValidationError("This plan is inactive and cannot be assigned.")
        return plan

    def validate(self, attrs):
        member, plan = attrs["member"], attrs["plan"]
        start = attrs.get("start_date") or timezone.localdate()
        overlap = find_overlap(member, plan, start)
        if overlap:
            raise serializers.ValidationError(
                f"{member.full_name} already has a subscription ({overlap.plan.name}) "
                f"covering {overlap.start_date} to {overlap.end_date}. "
                "Choose a start date after it ends, or cancel it first."
            )
        return attrs

    def create(self, validated_data):
        validated_data.setdefault("start_date", timezone.localdate())
        validated_data.setdefault("amount_paid", validated_data["plan"].price)
        return super().create(validated_data)
