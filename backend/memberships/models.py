from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class MembershipPlan(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    duration_days = models.PositiveIntegerField(help_text="Plan length in days (e.g. 30, 90, 365)")
    price = models.DecimalField(max_digits=10, decimal_places=2)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["duration_days", "name"]

    def __str__(self):
        return f"{self.name} ({self.duration_days}d)"


class Subscription(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        CANCELLED = "CANCELLED", "Cancelled"

    member = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscriptions")
    plan = models.ForeignKey(MembershipPlan, on_delete=models.PROTECT, related_name="subscriptions")
    start_date = models.DateField(default=timezone.localdate)
    end_date = models.DateField(editable=False)
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-end_date", "-id"]
        indexes = [models.Index(fields=["status", "end_date"])]

    def __str__(self):
        return f"{self.member} - {self.plan.name} ({self.start_date} → {self.end_date})"

    def save(self, *args, **kwargs):
        # end_date is always derived from the plan's duration_days
        if self._state.adding:
            self.end_date = self.start_date + timedelta(days=self.plan.duration_days)
        if self.amount_paid is None:
            self.amount_paid = self.plan.price
        super().save(*args, **kwargs)

    @property
    def days_left(self):
        return (self.end_date - timezone.localdate()).days

    @property
    def current_status(self):
        """ACTIVE | EXPIRING_SOON | UPCOMING | EXPIRED | CANCELLED (computed from dates)."""
        if self.status == self.Status.CANCELLED:
            return "CANCELLED"
        today = timezone.localdate()
        if self.end_date < today:
            return "EXPIRED"
        if self.start_date > today:
            return "UPCOMING"
        if (self.end_date - today).days <= settings.EXPIRING_SOON_DAYS:
            return "EXPIRING_SOON"
        return "ACTIVE"


class ExpiryReminder(models.Model):
    subscription = models.ForeignKey(Subscription, on_delete=models.CASCADE, related_name="reminders")
    sent_at = models.DateTimeField(default=timezone.now)
    sent_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    channel = models.CharField(max_length=10, default="EMAIL")
    message = models.TextField(blank=True)

    class Meta:
        ordering = ["-sent_at"]
