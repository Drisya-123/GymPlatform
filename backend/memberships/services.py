from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from rest_framework import serializers

from .models import ExpiryReminder, Subscription


def send_expiry_reminder(subscription, sent_by=None):
    """Email the member about their expiring plan and log it."""
    days_left = (subscription.end_date - timezone.localdate()).days
    when = "today" if days_left == 0 else f"in {days_left} day{'s' if days_left != 1 else ''}"
    subject = f"Your {subscription.plan.name} membership expires {when}"
    body = (
        f"Hi {subscription.member.full_name},\n\n"
        f"Your {subscription.plan.name} membership ends on {subscription.end_date:%d %b %Y} ({when}).\n"
        "Please visit the front desk or contact us to renew and keep your access uninterrupted.\n\n"
        "See you at the gym!\n"
    )
    send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [subscription.member.email], fail_silently=False)
    return ExpiryReminder.objects.create(subscription=subscription, sent_by=sent_by, message=subject)


def find_overlap(member, plan, start):
    """An existing (non-cancelled) subscription that overlaps [start, start + plan.duration_days)."""
    end = start + timedelta(days=plan.duration_days)
    return (
        Subscription.objects.filter(member=member)
        .exclude(status=Subscription.Status.CANCELLED)
        .filter(start_date__lt=end, end_date__gt=start)
        .select_related("plan")
        .first()
    )


def assign_plan(member, plan, start_date=None, created_by=None):
    """Create a subscription (end_date derived from plan.duration_days). Raises ValidationError on problems."""
    start = start_date or timezone.localdate()
    if not plan.is_active:
        raise serializers.ValidationError({"plan": "This plan is inactive and cannot be assigned."})
    overlap = find_overlap(member, plan, start)
    if overlap:
        raise serializers.ValidationError(
            {"plan": f"{member.full_name} already has {overlap.plan.name} covering {overlap.start_date} → {overlap.end_date}. "
                     "Pick a later start date or cancel it first."}
        )
    return Subscription.objects.create(
        member=member, plan=plan, start_date=start, amount_paid=plan.price, created_by=created_by
    )


def summarize_subscription(subscriptions):
    """Pick the most relevant subscription from an iterable and return a small dict for the UI."""
    today = timezone.localdate()
    subs = [s for s in subscriptions if s.status != Subscription.Status.CANCELLED]
    if not subs:
        return None
    current = [s for s in subs if s.start_date <= today <= s.end_date]
    upcoming = sorted([s for s in subs if s.start_date > today], key=lambda s: s.start_date)
    pick = (max(current, key=lambda s: s.end_date) if current
            else upcoming[0] if upcoming
            else max(subs, key=lambda s: s.end_date))
    total = max((pick.end_date - pick.start_date).days, 1)
    days_left = (pick.end_date - today).days
    pct = 0 if days_left <= 0 else min(100, round(days_left / total * 100))
    return {
        "id": pick.id, "plan_id": pick.plan_id, "plan_name": pick.plan.name,
        "start_date": pick.start_date, "end_date": pick.end_date,
        "status": pick.current_status, "days_left": days_left, "total_days": total, "progress_pct": pct,
    }
