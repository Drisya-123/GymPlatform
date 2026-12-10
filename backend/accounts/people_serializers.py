from django.contrib.auth import password_validation
from django.db import transaction
from rest_framework import serializers

from memberships.models import MembershipPlan
from memberships.services import assign_plan, summarize_subscription

from .models import MemberProfile, Role, TrainerProfile, User
from .rbac import has_perm


def _check_email(value, instance=None):
    value = value.lower()
    qs = User.objects.filter(email__iexact=value)
    if instance is not None:
        qs = qs.exclude(pk=instance.pk)
    if qs.exists():
        raise serializers.ValidationError("A user with this email already exists.")
    return value


class _BasePersonSerializer(serializers.ModelSerializer):
    profile_attr = None  # "member_profile" | "trainer_profile"
    role = None

    password = serializers.CharField(write_only=True, required=False, allow_blank=True, style={"input_type": "password"})

    def validate_email(self, value):
        return _check_email(value, self.instance)

    def validate_password(self, value):
        if value:
            password_validation.validate_password(value)
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": "Set a login password (min 8 characters)."})
        return attrs

    @staticmethod
    def _apply(instance, data):
        for k, v in data.items():
            setattr(instance, k, v)
        instance.save()


# ---------------------------------------------------------------- trainers
class TrainerSerializer(_BasePersonSerializer):
    role = Role.TRAINER
    profile_attr = "trainer_profile"

    specialization = serializers.CharField(source="trainer_profile.specialization", required=False, allow_blank=True)
    experience_years = serializers.IntegerField(source="trainer_profile.experience_years", required=False, min_value=0, max_value=70)
    bio = serializers.CharField(source="trainer_profile.bio", required=False, allow_blank=True)
    certifications = serializers.CharField(source="trainer_profile.certifications", required=False, allow_blank=True)
    members_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id", "email", "full_name", "phone", "is_active", "password", "date_joined",
            "specialization", "experience_years", "bio", "certifications", "members_count",
        )
        read_only_fields = ("id", "date_joined")

    def get_members_count(self, obj):
        value = getattr(obj, "members_count", None)
        return obj.assigned_members.count() if value is None else value

    @transaction.atomic
    def create(self, validated_data):
        profile = validated_data.pop("trainer_profile", {})
        password = validated_data.pop("password")
        user = User.objects.create_user(role=Role.TRAINER, password=password, **validated_data)
        self._apply(user.trainer_profile, profile)
        return user

    @transaction.atomic
    def update(self, instance, validated_data):
        profile = validated_data.pop("trainer_profile", {})
        password = validated_data.pop("password", "")
        for k, v in validated_data.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        instance.save()
        profile_obj = getattr(instance, "trainer_profile", None) or TrainerProfile.objects.create(user=instance)
        self._apply(profile_obj, profile)  # use the cached relation so the response reflects the change
        return instance


# ----------------------------------------------------------------- members
class MemberSerializer(_BasePersonSerializer):
    role = Role.MEMBER
    profile_attr = "member_profile"

    date_of_birth = serializers.DateField(source="member_profile.date_of_birth", required=False, allow_null=True)
    gender = serializers.ChoiceField(source="member_profile.gender", choices=MemberProfile.Gender.choices, required=False, allow_blank=True)
    address = serializers.CharField(source="member_profile.address", required=False, allow_blank=True)
    emergency_contact_name = serializers.CharField(source="member_profile.emergency_contact_name", required=False, allow_blank=True)
    emergency_contact_phone = serializers.CharField(source="member_profile.emergency_contact_phone", required=False, allow_blank=True)
    health_notes = serializers.CharField(source="member_profile.health_notes", required=False, allow_blank=True)
    fitness_goal = serializers.CharField(source="member_profile.fitness_goal", required=False, allow_blank=True)
    joined_on = serializers.DateField(source="member_profile.joined_on", read_only=True)
    assigned_trainer = serializers.PrimaryKeyRelatedField(
        source="member_profile.assigned_trainer", queryset=User.objects.filter(role=Role.TRAINER),
        required=False, allow_null=True,
    )
    assigned_trainer_name = serializers.CharField(source="member_profile.assigned_trainer.full_name", read_only=True, default=None)
    subscription = serializers.SerializerMethodField()
    # write-only helpers to assign a plan while creating/editing
    plan = serializers.PrimaryKeyRelatedField(queryset=MembershipPlan.objects.all(), write_only=True, required=False, allow_null=True)
    start_date = serializers.DateField(write_only=True, required=False, allow_null=True)

    class Meta:
        model = User
        fields = (
            "id", "email", "full_name", "phone", "is_active", "password", "date_joined",
            "date_of_birth", "gender", "address", "emergency_contact_name", "emergency_contact_phone",
            "health_notes", "fitness_goal", "joined_on",
            "assigned_trainer", "assigned_trainer_name", "subscription", "plan", "start_date",
        )
        read_only_fields = ("id", "date_joined")

    def get_subscription(self, obj):
        return summarize_subscription(obj.subscriptions.all())

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if request and request.user.role == Role.TRAINER and not has_perm(request.user, "view_member_contacts"):
            data["phone"] = None
            data["emergency_contact_phone"] = None
            data["contacts_hidden"] = True
        return data

    def _split(self, validated_data):
        profile = validated_data.pop("member_profile", {})
        plan = validated_data.pop("plan", None)
        start = validated_data.pop("start_date", None)
        return profile, plan, start

    @transaction.atomic
    def create(self, validated_data):
        profile, plan, start = self._split(validated_data)
        password = validated_data.pop("password")
        request = self.context["request"]
        if request.user.role == Role.TRAINER:  # trainers can only onboard into their own roster, without a plan
            profile["assigned_trainer"] = request.user
            plan = None
        user = User.objects.create_user(role=Role.MEMBER, password=password, **validated_data)
        self._apply(user.member_profile, profile)
        if plan:
            assign_plan(user, plan, start, created_by=request.user)
        return user

    @transaction.atomic
    def update(self, instance, validated_data):
        profile, plan, start = self._split(validated_data)
        password = validated_data.pop("password", "")
        request = self.context["request"]
        if request.user.role == Role.TRAINER:  # trainers can't re-assign, change plans or (de)activate
            profile.pop("assigned_trainer", None)
            validated_data.pop("is_active", None)
            plan = None
        for k, v in validated_data.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        instance.save()
        profile_obj = getattr(instance, "member_profile", None) or MemberProfile.objects.create(user=instance)
        self._apply(profile_obj, profile)
        if plan:
            assign_plan(instance, plan, start, created_by=request.user)
        return instance
