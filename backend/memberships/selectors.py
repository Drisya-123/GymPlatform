from datetime import timedelta

from django.conf import settings
from django.db.models import Count, Exists, Max, OuterRef
from django.utils import timezone

from .models import Subscription


def with_reminder_stats(qs):
    return qs.annotate(reminder_count=Count("reminders", distinct=True), last_reminder_at=Max("reminders__sent_at"))


def active_subscriptions():
    today = timezone.localdate()
    return Subscription.objects.filter(
        status=Subscription.Status.ACTIVE, start_date__lte=today, end_date__gte=today
    )


def has_active_subscription(user):
    return active_subscriptions().filter(member=user).exists()


def expiring_subscriptions(days=None):
    """Subscriptions ending within `days` days (inclusive) that have NOT been renewed."""
    days = settings.EXPIRING_SOON_DAYS if days is None else days
    today = timezone.localdate()
    renewed = Subscription.objects.filter(
        member=OuterRef("member"), end_date__gt=OuterRef("end_date")
    ).exclude(status=Subscription.Status.CANCELLED)
    return (
        Subscription.objects.filter(
            status=Subscription.Status.ACTIVE,
            end_date__gte=today,
            end_date__lte=today + timedelta(days=days),
        )
        .annotate(is_renewed=Exists(renewed))
        .filter(is_renewed=False)
    )


def filter_by_status(qs, status):
    today = timezone.localdate()
    soon = today + timedelta(days=settings.EXPIRING_SOON_DAYS)
    status = (status or "").upper()
    if status == "CANCELLED":
        return qs.filter(status=Subscription.Status.CANCELLED)
    qs = qs.exclude(status=Subscription.Status.CANCELLED)
    if status == "EXPIRED":
        return qs.filter(end_date__lt=today)
    if status == "UPCOMING":
        return qs.filter(start_date__gt=today)
    if status == "EXPIRING_SOON":
        return qs.filter(start_date__lte=today, end_date__gte=today, end_date__lte=soon)
    if status == "ACTIVE":
        return qs.filter(start_date__lte=today, end_date__gt=soon)
    return qs
