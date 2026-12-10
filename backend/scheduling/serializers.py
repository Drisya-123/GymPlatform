from django.utils import timezone
from rest_framework import serializers

from accounts.models import Role, User

from .models import ClassBooking, GymClass


class GymClassSerializer(serializers.ModelSerializer):
    # Admin picks a trainer; for a Trainer it is forced to themselves in the view.
    trainer = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(role=Role.TRAINER), required=False)
    trainer_name = serializers.CharField(source="trainer.full_name", read_only=True)
    booked_count = serializers.SerializerMethodField()
    spots_left = serializers.SerializerMethodField()
    is_full = serializers.SerializerMethodField()
    is_booked = serializers.SerializerMethodField()

    class Meta:
        model = GymClass
        fields = (
            "id", "title", "description", "trainer", "trainer_name", "location",
            "starts_at", "ends_at", "capacity", "is_cancelled",
            "booked_count", "spots_left", "is_full", "is_booked",
        )
        read_only_fields = ("id",)

    def _booked(self, obj):
        value = getattr(obj, "booked_count", None)
        return obj.booked_total() if value is None else value

    def get_booked_count(self, obj):
        return self._booked(obj)

    def get_spots_left(self, obj):
        return max(obj.capacity - self._booked(obj), 0)

    def get_is_full(self, obj):
        return self._booked(obj) >= obj.capacity

    def get_is_booked(self, obj):
        return bool(getattr(obj, "is_booked", False))

    def validate(self, attrs):
        starts = attrs.get("starts_at", getattr(self.instance, "starts_at", None))
        ends = attrs.get("ends_at", getattr(self.instance, "ends_at", None))
        if starts and ends and ends <= starts:
            raise serializers.ValidationError({"ends_at": "End time must be after the start time."})
        if self.instance is None and starts and starts < timezone.now():
            raise serializers.ValidationError({"starts_at": "Class must start in the future."})
        if "capacity" in attrs and self.instance is not None:
            if attrs["capacity"] < self.instance.booked_total():
                raise serializers.ValidationError(
                    {"capacity": f"Capacity cannot be lower than current bookings ({self.instance.booked_total()})."}
                )
        return attrs


class ClassBookingSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    member_email = serializers.CharField(source="member.email", read_only=True)
    gym_class = GymClassSerializer(read_only=True)

    class Meta:
        model = ClassBooking
        fields = ("id", "gym_class", "member", "member_name", "member_email", "status", "booked_at")
