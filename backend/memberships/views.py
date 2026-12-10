from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsAdmin

from .models import MembershipPlan, Subscription
from .selectors import expiring_subscriptions, filter_by_status, with_reminder_stats
from .serializers import MembershipPlanSerializer, SubscriptionSerializer
from .services import send_expiry_reminder


class MembershipPlanViewSet(viewsets.ModelViewSet):
    """Admin CRUD. Activate/deactivate by PATCHing {"is_active": true|false}.
    Plans are never hard-deleted once used (PROTECT) — deactivate instead."""

    queryset = MembershipPlan.objects.all()
    serializer_class = MembershipPlanSerializer
    permission_classes = [IsAdmin]

    def get_queryset(self):
        qs = super().get_queryset()
        active = self.request.query_params.get("is_active")
        if active in ("true", "false"):
            qs = qs.filter(is_active=(active == "true"))
        return qs

    def destroy(self, request, *args, **kwargs):
        plan = self.get_object()
        if plan.subscriptions.exists():
            return Response(
                {"detail": "This plan has subscriptions. Deactivate it instead of deleting."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class SubscriptionViewSet(
    mixins.ListModelMixin, mixins.CreateModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    serializer_class = SubscriptionSerializer
    permission_classes = [IsAdmin]

    def get_queryset(self):
        qs = with_reminder_stats(Subscription.objects.select_related("member", "plan"))
        p = self.request.query_params
        if p.get("member"):
            qs = qs.filter(member_id=p["member"])
        if p.get("status"):
            qs = filter_by_status(qs, p["status"])
        return qs.order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        sub = self.get_object()
        sub.status = Subscription.Status.CANCELLED
        sub.save(update_fields=["status"])
        return Response(self.get_serializer(self.get_queryset().get(pk=sub.pk)).data)

    @action(detail=True, methods=["post"], url_path="send-reminder")
    def send_reminder(self, request, pk=None):
        sub = self.get_object()
        if sub.status == Subscription.Status.CANCELLED or sub.end_date < timezone.localdate():
            return Response(
                {"detail": "Reminders can only be sent for subscriptions that have not yet ended."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            send_expiry_reminder(sub, sent_by=request.user)
        except Exception as exc:  # SMTP/network errors
            return Response({"detail": f"Could not send reminder: {exc}"}, status=status.HTTP_502_BAD_GATEWAY)
        return Response(self.get_serializer(self.get_queryset().get(pk=sub.pk)).data)

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def mine(self, request):
        """The logged-in member's own subscriptions (latest first)."""
        qs = with_reminder_stats(
            Subscription.objects.filter(member=request.user).select_related("member", "plan")
        ).order_by("-end_date")
        return Response(self.get_serializer(qs, many=True).data)


class ExpiringSoonView(ListAPIView):
    """GET /api/memberships/expiring-soon/?days=7"""

    serializer_class = SubscriptionSerializer
    permission_classes = [IsAdmin]

    def get_queryset(self):
        try:
            days = max(0, min(int(self.request.query_params.get("days", 7)), 60))
        except ValueError:
            days = 7
        qs = expiring_subscriptions(days).select_related("member", "plan")
        return with_reminder_stats(qs).order_by("end_date")
