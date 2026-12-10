from django.db.models import Count, ProtectedError, Prefetch, Q
from rest_framework import status, viewsets
from rest_framework.response import Response

from memberships.models import Subscription

from .models import Role, User
from .people_serializers import MemberSerializer, TrainerSerializer
from .permissions import IsAdmin, IsTrainerOrAdmin
from .rbac import has_perm


class TrainerViewSet(viewsets.ModelViewSet):
    """Admin-only CRUD for trainers (including their login credentials)."""

    serializer_class = TrainerSerializer
    permission_classes = [IsAdmin]

    def get_queryset(self):
        qs = (
            User.objects.filter(role=Role.TRAINER)
            .select_related("trainer_profile")
            .annotate(members_count=Count("assigned_members", distinct=True))
            .order_by("full_name")
        )
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(full_name__icontains=search) | Q(email__icontains=search) | Q(trainer_profile__specialization__icontains=search)
            )
        return qs

    def destroy(self, request, *args, **kwargs):
        trainer = self.get_object()
        try:
            trainer.delete()  # members are un-assigned (SET_NULL)
        except ProtectedError:
            return Response(
                {"detail": "This trainer still has scheduled classes. Cancel or reassign them first, or deactivate the trainer instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class MemberViewSet(viewsets.ModelViewSet):
    """
    Admin: full CRUD on every member.
    Trainer: only members assigned to them; create/edit depend on the Admin's Access-Control toggles; no delete.
    """

    serializer_class = MemberSerializer

    def get_permissions(self):
        return [IsAdmin()] if self.action == "destroy" else [IsTrainerOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = (
            User.objects.filter(role=Role.MEMBER)
            .select_related("member_profile__assigned_trainer")
            .prefetch_related(Prefetch("subscriptions", queryset=Subscription.objects.select_related("plan")))
            .order_by("-date_joined")
        )
        if user.role == Role.TRAINER:
            qs = qs.filter(member_profile__assigned_trainer=user)
        p = self.request.query_params
        if p.get("search"):
            s = p["search"]
            qs = qs.filter(Q(full_name__icontains=s) | Q(email__icontains=s) | Q(phone__icontains=s))
        if p.get("trainer") and user.role == Role.ADMIN:
            qs = qs.filter(member_profile__assigned_trainer_id=p["trainer"])
        return qs

    def _require(self, key, message):
        user = self.request.user
        if user.role == Role.TRAINER and not has_perm(user, key):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(message)

    def perform_create(self, serializer):
        self._require("add_members", "The Admin has disabled member onboarding for trainers.")
        serializer.save()

    def perform_update(self, serializer):
        self._require("edit_members", "The Admin has disabled member editing for trainers.")
        serializer.save()
