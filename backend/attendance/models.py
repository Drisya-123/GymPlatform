from django.conf import settings
from django.db import models
from django.utils import timezone


class CheckIn(models.Model):
    member = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="check_ins")
    date = models.DateField(default=timezone.localdate, db_index=True)
    checked_in_at = models.DateTimeField(default=timezone.now)
    gym_class = models.ForeignKey(
        "scheduling.GymClass", null=True, blank=True, on_delete=models.SET_NULL, related_name="check_ins"
    )
    checked_in_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-checked_in_at"]
        constraints = [models.UniqueConstraint(fields=["member", "date"], name="one_checkin_per_member_per_day")]

    def __str__(self):
        return f"{self.member} @ {self.checked_in_at:%Y-%m-%d %H:%M}"
