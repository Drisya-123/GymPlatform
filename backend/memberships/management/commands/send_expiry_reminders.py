from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from memberships.selectors import expiring_subscriptions
from memberships.services import send_expiry_reminder


class Command(BaseCommand):
    help = "Email members whose plan ends in 7, 3 or 1 day(s). Run daily via cron."

    def handle(self, *args, **options):
        today = timezone.localdate()
        targets = [today + timedelta(days=d) for d in (7, 3, 1)]
        sent = 0
        qs = expiring_subscriptions(7).filter(end_date__in=targets).select_related("member", "plan")
        for sub in qs:
            if sub.reminders.filter(sent_at__date=today).exists():
                continue  # already reminded today
            try:
                send_expiry_reminder(sub)
                sent += 1
            except Exception as exc:
                self.stderr.write(f"Failed for {sub.member.email}: {exc}")
        self.stdout.write(self.style.SUCCESS(f"Sent {sent} reminder(s)."))
