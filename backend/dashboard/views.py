from datetime import datetime, time, timedelta
from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role, User
from accounts.permissions import IsTrainerOrAdmin
from attendance.models import CheckIn
from memberships.models import Subscription
from memberships.selectors import active_subscriptions, expiring_subscriptions
from memberships.services import summarize_subscription
from scheduling.models import ClassBooking, GymClass


def _aware(d):
    return timezone.make_aware(datetime.combine(d, time.min))


def _revenue_between(start_date, end_date):
    total = (
        Subscription.objects.exclude(status=Subscription.Status.CANCELLED)
        .filter(created_at__gte=_aware(start_date), created_at__lt=_aware(end_date))
        .aggregate(t=Sum("amount_paid"))["t"]
    )
    return Decimal(total or 0)


def _today_classes(qs):
    today = timezone.localdate()
    out = []
    for c in qs.filter(starts_at__date=today, is_cancelled=False).select_related("trainer").order_by("starts_at"):
        out.append({
            "id": c.id, "title": c.title, "trainer_name": c.trainer.full_name, "location": c.location,
            "starts_at": c.starts_at, "ends_at": c.ends_at, "capacity": c.capacity,
            "booked_count": c.bookings.filter(status=ClassBooking.Status.BOOKED).count(),
        })
    return out


class DashboardStatsView(APIView):
    """GET /api/dashboard/stats/ — role-aware.
    Admin: gym-wide metrics + revenue. Trainer: only their assigned members & today's schedule (no finance)."""

    permission_classes = [IsTrainerOrAdmin]

    def get(self, request):
        return self.trainer(request) if request.user.role == Role.TRAINER else self.admin(request)

    # ---------------------------------------------------------------- admin
    def admin(self, request):
        today = timezone.localdate()
        month_start = today.replace(day=1)
        next_month = (month_start + timedelta(days=32)).replace(day=1)

        trend, cursor = [], month_start
        months = []
        for _ in range(6):
            months.append(cursor)
            cursor = (cursor - timedelta(days=1)).replace(day=1)
        for m in reversed(months):
            nxt = (m + timedelta(days=32)).replace(day=1)
            trend.append({"month": m.strftime("%b"), "revenue": f"{_revenue_between(m, nxt):.2f}"})

        expiring = expiring_subscriptions().select_related("member", "plan").order_by("end_date")[:5]
        recent = User.objects.filter(role=Role.MEMBER).prefetch_related("subscriptions__plan").order_by("-date_joined")[:5]

        return Response({
            "role": "ADMIN",
            "total_members": User.objects.filter(role=Role.MEMBER).count(),
            "active_trainers": User.objects.filter(role=Role.TRAINER, is_active=True).count(),
            "active_subscriptions": active_subscriptions().count(),
            "total_active_members": active_subscriptions().values("member").distinct().count(),
            "expiring_soon_count": expiring_subscriptions().count(),
            "monthly_revenue": f"{_revenue_between(month_start, next_month):.2f}",
            "todays_checkins": CheckIn.objects.filter(date=today).count(),
            "classes_today": GymClass.objects.filter(starts_at__date=today, is_cancelled=False).count(),
            "revenue_trend": trend,
            "expiring_soon": [
                {"id": s.id, "member_name": s.member.full_name, "plan_name": s.plan.name,
                 "end_date": s.end_date, "days_left": s.days_left} for s in expiring
            ],
            "recent_members": [
                {"id": u.id, "full_name": u.full_name, "email": u.email, "joined": u.date_joined,
                 "subscription": summarize_subscription(u.subscriptions.all())} for u in recent
            ],
            "as_of": timezone.now().isoformat(),
        })

    # -------------------------------------------------------------- trainer
    def trainer(self, request):
        user = request.user
        today = timezone.localdate()
        members = (
            User.objects.filter(role=Role.MEMBER, member_profile__assigned_trainer=user)
            .prefetch_related("subscriptions__plan").order_by("full_name")
        )
        brief = []
        for m in members:
            sub = summarize_subscription(m.subscriptions.all())
            brief.append({"id": m.id, "full_name": m.full_name, "fitness_goal": m.member_profile.fitness_goal, "subscription": sub})
        active = sum(1 for b in brief if b["subscription"] and b["subscription"]["status"] in ("ACTIVE", "EXPIRING_SOON"))
        expiring = sum(1 for b in brief if b["subscription"] and b["subscription"]["status"] == "EXPIRING_SOON")
        schedule = _today_classes(GymClass.objects.filter(trainer=user))
        return Response({
            "role": "TRAINER",
            "assigned_members_count": len(brief),
            "active_members_count": active,
            "expiring_soon_count": expiring,
            "todays_checkins": CheckIn.objects.filter(date=today, member__member_profile__assigned_trainer=user).count(),
            "classes_today": len(schedule),
            "members": brief,
            "todays_schedule": schedule,
            "as_of": timezone.now().isoformat(),
        })
