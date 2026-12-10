from django.conf import settings
from django.db import models
from django.db.models import F, Q


class GymClass(models.Model):
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    trainer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="classes_taught",
        limit_choices_to={"role": "TRAINER"},
    )
    location = models.CharField(max_length=120, blank=True)
    starts_at = models.DateTimeField(db_index=True)
    ends_at = models.DateTimeField()
    capacity = models.PositiveIntegerField(default=20)
    is_cancelled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_at"]
        verbose_name_plural = "gym classes"
        constraints = [
            models.CheckConstraint(condition=Q(ends_at__gt=F("starts_at")), name="class_ends_after_start"),
            models.CheckConstraint(condition=Q(capacity__gte=1), name="class_capacity_gte_1"),
        ]

    def __str__(self):
        return f"{self.title} @ {self.starts_at:%Y-%m-%d %H:%M}"

    def booked_total(self):
        return self.bookings.filter(status=ClassBooking.Status.BOOKED).count()


class ClassBooking(models.Model):
    class Status(models.TextChoices):
        BOOKED = "BOOKED", "Booked"
        CANCELLED = "CANCELLED", "Cancelled"

    gym_class = models.ForeignKey(GymClass, on_delete=models.CASCADE, related_name="bookings")
    member = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="class_bookings")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.BOOKED)
    booked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["gym_class__starts_at"]
        constraints = [
            models.UniqueConstraint(fields=["gym_class", "member"], name="one_booking_per_member_per_class"),
        ]

    def __str__(self):
        return f"{self.member} → {self.gym_class} [{self.status}]"
