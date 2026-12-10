from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role, User
from accounts.permissions import IsMember, IsTrainerOrAdmin
from accounts.rbac import has_perm

from .models import DietMeal, DietPlan, WorkoutExercise, WorkoutRoutine
from .serializers import DietPlanSerializer, WorkoutRoutineSerializer

EMPTY_WORKOUT = {"title": "", "goal": "", "notes": "", "items": [], "updated_at": None}
EMPTY_DIET = {"title": "", "calorie_target": None, "notes": "", "items": [], "updated_at": None}


def _member_for_staff(request, member_id, feature):
    """Admin: any member. Trainer: only an assigned member AND only if the Admin toggle is on."""
    member = get_object_or_404(User, pk=member_id, role=Role.MEMBER)
    user = request.user
    if user.role == Role.TRAINER:
        if not has_perm(user, feature):
            raise PermissionDenied("The Admin has disabled this feature for trainers.")
        if member.member_profile.assigned_trainer_id != user.id:
            raise PermissionDenied("This member is not assigned to you.")
    return member


class WorkoutView(APIView):
    permission_classes = [IsTrainerOrAdmin]

    def get(self, request, member_id):
        member = _member_for_staff(request, member_id, "manage_workouts")
        routine = getattr(member, "workout_routine", None)
        return Response(WorkoutRoutineSerializer(routine).data if routine else EMPTY_WORKOUT)

    @transaction.atomic
    def put(self, request, member_id):
        member = _member_for_staff(request, member_id, "manage_workouts")
        ser = WorkoutRoutineSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        routine, _ = WorkoutRoutine.objects.update_or_create(
            member=member,
            defaults={"title": data.get("title", ""), "goal": data.get("goal", ""), "notes": data.get("notes", ""), "updated_by": request.user},
        )
        routine.items.all().delete()
        WorkoutExercise.objects.bulk_create(
            [WorkoutExercise(routine=routine, order=i, **item) for i, item in enumerate(data.get("items", []))]
        )
        routine.refresh_from_db()
        return Response(WorkoutRoutineSerializer(routine).data)


class DietView(APIView):
    permission_classes = [IsTrainerOrAdmin]

    def get(self, request, member_id):
        member = _member_for_staff(request, member_id, "manage_diets")
        plan = getattr(member, "diet_plan", None)
        return Response(DietPlanSerializer(plan).data if plan else EMPTY_DIET)

    @transaction.atomic
    def put(self, request, member_id):
        member = _member_for_staff(request, member_id, "manage_diets")
        ser = DietPlanSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        plan, _ = DietPlan.objects.update_or_create(
            member=member,
            defaults={"title": data.get("title", ""), "calorie_target": data.get("calorie_target"), "notes": data.get("notes", ""), "updated_by": request.user},
        )
        plan.items.all().delete()
        DietMeal.objects.bulk_create([DietMeal(plan=plan, order=i, **item) for i, item in enumerate(data.get("items", []))])
        plan.refresh_from_db()
        return Response(DietPlanSerializer(plan).data)


class MyProgramView(APIView):
    """GET /api/programs/my/ — the logged-in member's workout & diet (respecting Admin toggles)."""

    permission_classes = [IsMember]

    def get(self, request):
        user = request.user
        weekday = timezone.localdate().weekday()
        workout = diet = None

        if has_perm(user, "view_workouts"):
            routine = getattr(user, "workout_routine", None)
            data = WorkoutRoutineSerializer(routine).data if routine else EMPTY_WORKOUT
            by_day = {str(d): [] for d in range(7)}
            for it in data["items"]:
                by_day[str(it["weekday"])].append(it)
            workout = {**{k: v for k, v in data.items() if k != "items"}, "by_day": by_day, "today": by_day[str(weekday)]}

        if has_perm(user, "view_diet_plans"):
            plan = getattr(user, "diet_plan", None)
            data = DietPlanSerializer(plan).data if plan else EMPTY_DIET
            diet = {**{k: v for k, v in data.items() if k != "items"}, "meals": data["items"],
                    "total_calories": sum(m["calories"] or 0 for m in data["items"])}

        return Response({"weekday": weekday, "workout": workout, "diet": diet})
