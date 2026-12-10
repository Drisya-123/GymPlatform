from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import Role
from accounts.rbac import has_perm
from memberships.selectors import has_active_subscription

from .models import CheckIn
from .serializers import CheckInRequestSerializer, CheckInSerializer


class AttendanceViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    GET  /api/attendance/?date=YYYY-MM-DD&member=<id>  Trainer/Admin: all, Member: own
    POST /api/attendance/check-in/ {member?, gym_class?} Member: self, Trainer/Admin: any member
    """

    serializer_class = CheckInSerializer

    def list(self, request, *args, **kwargs):
        if request.user.role == Role.TRAINER and not has_perm(request.user, "mark_attendance"):
            return Response({"detail": "The Admin has disabled attendance for trainers."}, status=status.HTTP_403_FORBIDDEN)
        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        user = self.request.user
        qs = CheckIn.objects.select_related("member", "gym_class")
        p = self.request.query_params
        if user.role == Role.MEMBER:
            qs = qs.filter(member=user)
        elif user.role == Role.TRAINER:
            qs = qs.filter(member__member_profile__assigned_trainer=user)
        if user.role != Role.MEMBER and p.get("member"):
            qs = qs.filter(member_id=p["member"])
        if p.get("date"):
            qs = qs.filter(date=p["date"])
        return qs

    @action(detail=False, methods=["post"], url_path="check-in")
    def check_in(self, request):
        req = CheckInRequestSerializer(data=request.data)
        req.is_valid(raise_exception=True)
        user = request.user

        if user.role == Role.MEMBER:
            if not has_perm(user, "self_check_in"):
                return Response({"detail": "Self check-in is disabled. Please check in at the front desk."}, status=status.HTTP_403_FORBIDDEN)
            member = user
        else:
            member = req.validated_data.get("member")
            if member is None:
                return Response({"member": ["Select a member to check in."]}, status=status.HTTP_400_BAD_REQUEST)
            if user.role == Role.TRAINER:
                if not has_perm(user, "mark_attendance"):
                    return Response({"detail": "The Admin has disabled attendance for trainers."}, status=status.HTTP_403_FORBIDDEN)
                if member.member_profile.assigned_trainer_id != user.id:
                    return Response({"detail": "This member is not assigned to you."}, status=status.HTTP_403_FORBIDDEN)

        if not has_active_subscription(member):
            return Response(
                {"detail": f"{member.full_name} has no active membership."}, status=status.HTTP_400_BAD_REQUEST
            )
        try:
            with transaction.atomic():  # keeps the outer transaction usable after a duplicate
                check_in = CheckIn.objects.create(
                    member=member,
                    date=timezone.localdate(),
                    gym_class=req.validated_data.get("gym_class"),
                    checked_in_by=user if user.id != member.id else None,
                )
        except IntegrityError:
            return Response(
                {"detail": f"{member.full_name} is already checked in today."}, status=status.HTTP_400_BAD_REQUEST
            )
        return Response(CheckInSerializer(check_in).data, status=status.HTTP_201_CREATED)
