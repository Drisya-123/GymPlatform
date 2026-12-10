from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import Role
from accounts.permissions import IsMember, IsTrainerOrAdmin
from accounts.rbac import has_perm
from memberships.selectors import has_active_subscription

from .models import ClassBooking, GymClass
from .serializers import ClassBookingSerializer, GymClassSerializer


class GymClassViewSet(viewsets.ModelViewSet):
    """
    list/retrieve ........ any authenticated user
    create/update/delete . Trainer (own classes) or Admin
    book / cancel-booking  Member
    bookings (attendees) . Trainer (own classes) or Admin
    my-bookings .......... Member
    """

    serializer_class = GymClassSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        if self.action in ("book", "cancel_booking", "my_bookings"):
            return [IsMember()]
        return [IsTrainerOrAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = GymClass.objects.select_related("trainer").annotate(
            booked_count=Count("bookings", filter=Q(bookings__status=ClassBooking.Status.BOOKED), distinct=True),
            is_booked=Exists(
                ClassBooking.objects.filter(
                    gym_class=OuterRef("pk"), member_id=user.id, status=ClassBooking.Status.BOOKED
                )
            ),
        )
        p = self.request.query_params
        if p.get("upcoming") == "true":
            qs = qs.filter(starts_at__gte=timezone.now())
        if p.get("date"):
            qs = qs.filter(starts_at__date=p["date"])
        if user.role == Role.MEMBER:
            qs = qs.filter(is_cancelled=False)
        elif user.role == Role.TRAINER and p.get("mine") == "true":
            qs = qs.filter(trainer=user)
        return qs.order_by("starts_at")

    # -- helpers
    def _assert_can_manage(self, gym_class):
        user = self.request.user
        if user.role == Role.TRAINER and gym_class.trainer_id != user.id:
            raise PermissionDenied("You can only manage your own classes.")

    def _require_class_toggle(self):
        user = self.request.user
        if user.role == Role.TRAINER and not has_perm(user, "manage_classes"):
            raise PermissionDenied("The Admin has disabled class management for trainers.")

    def perform_create(self, serializer):
        self._require_class_toggle()
        user = self.request.user
        if user.role == Role.TRAINER:
            serializer.save(trainer=user)
        else:
            if "trainer" not in serializer.validated_data:
                raise ValidationError({"trainer": "Select a trainer for this class."})
            serializer.save()

    def perform_update(self, serializer):
        self._require_class_toggle()
        self._assert_can_manage(serializer.instance)
        if self.request.user.role == Role.TRAINER:
            serializer.validated_data.pop("trainer", None)
        serializer.save()

    def perform_destroy(self, instance):
        self._require_class_toggle()
        self._assert_can_manage(instance)
        instance.delete()

    def _fresh(self, pk):
        return GymClassSerializer(self.get_queryset().get(pk=pk)).data

    # -- member actions
    @action(detail=True, methods=["post"])
    def book(self, request, pk=None):
        if not has_perm(request.user, "book_classes"):
            return Response({"detail": "Class booking is currently disabled."}, status=status.HTTP_403_FORBIDDEN)
        get_object_or_404(GymClass, pk=pk)
        with transaction.atomic():
            # Lock the class row so two members can't take the last spot at once
            gym_class = GymClass.objects.select_for_update().get(pk=pk)
            if gym_class.is_cancelled:
                return Response({"detail": "This class has been cancelled."}, status=status.HTTP_400_BAD_REQUEST)
            if gym_class.starts_at <= timezone.now():
                return Response({"detail": "This class has already started."}, status=status.HTTP_400_BAD_REQUEST)
            if not has_active_subscription(request.user):
                return Response(
                    {"detail": "You need an active membership to book classes."}, status=status.HTTP_403_FORBIDDEN
                )
            booking = ClassBooking.objects.filter(gym_class=gym_class, member=request.user).first()
            if booking and booking.status == ClassBooking.Status.BOOKED:
                return Response({"detail": "You have already booked this class."}, status=status.HTTP_400_BAD_REQUEST)
            if gym_class.booked_total() >= gym_class.capacity:
                return Response({"detail": "This class is full."}, status=status.HTTP_400_BAD_REQUEST)
            if booking:  # re-booking a previously cancelled seat
                booking.status = ClassBooking.Status.BOOKED
                booking.save(update_fields=["status"])
            else:
                ClassBooking.objects.create(gym_class=gym_class, member=request.user)
        return Response(self._fresh(pk), status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="cancel-booking")
    def cancel_booking(self, request, pk=None):
        booking = get_object_or_404(
            ClassBooking, gym_class_id=pk, member=request.user, status=ClassBooking.Status.BOOKED
        )
        if booking.gym_class.starts_at <= timezone.now():
            return Response({"detail": "This class has already started."}, status=status.HTTP_400_BAD_REQUEST)
        booking.status = ClassBooking.Status.CANCELLED
        booking.save(update_fields=["status"])
        return Response(self._fresh(pk))

    @action(detail=False, methods=["get"], url_path="my-bookings")
    def my_bookings(self, request):
        qs = (
            ClassBooking.objects.filter(
                member=request.user, status=ClassBooking.Status.BOOKED, gym_class__starts_at__gte=timezone.now()
            )
            .select_related("gym_class__trainer", "member")
            .order_by("gym_class__starts_at")
        )
        return Response(ClassBookingSerializer(qs, many=True).data)

    # -- trainer/admin actions
    @action(detail=True, methods=["get"], url_path="bookings")
    def bookings(self, request, pk=None):
        gym_class = get_object_or_404(GymClass, pk=pk)
        self._assert_can_manage(gym_class)
        qs = gym_class.bookings.filter(status=ClassBooking.Status.BOOKED).select_related("member", "gym_class__trainer")
        return Response(ClassBookingSerializer(qs, many=True).data)
