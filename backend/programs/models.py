from django.conf import settings
from django.db import models


class WorkoutRoutine(models.Model):
    member = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="workout_routine")
    title = models.CharField(max_length=120, blank=True)
    goal = models.CharField(max_length=150, blank=True)
    notes = models.TextField(blank=True)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    updated_at = models.DateTimeField(auto_now=True)


class WorkoutExercise(models.Model):
    routine = models.ForeignKey(WorkoutRoutine, on_delete=models.CASCADE, related_name="items")
    weekday = models.PositiveSmallIntegerField(help_text="0 = Monday … 6 = Sunday")
    name = models.CharField(max_length=120)
    sets = models.PositiveSmallIntegerField(default=3)
    reps = models.CharField(max_length=30, default="10")
    notes = models.CharField(max_length=200, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["weekday", "order", "id"]


class DietPlan(models.Model):
    member = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="diet_plan")
    title = models.CharField(max_length=120, blank=True)
    calorie_target = models.PositiveIntegerField(null=True, blank=True)
    notes = models.TextField(blank=True)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    updated_at = models.DateTimeField(auto_now=True)


class DietMeal(models.Model):
    class MealType(models.TextChoices):
        BREAKFAST = "BREAKFAST", "Breakfast"
        SNACK = "SNACK", "Snack"
        LUNCH = "LUNCH", "Lunch"
        PRE_WORKOUT = "PRE_WORKOUT", "Pre-workout"
        POST_WORKOUT = "POST_WORKOUT", "Post-workout"
        DINNER = "DINNER", "Dinner"

    plan = models.ForeignKey(DietPlan, on_delete=models.CASCADE, related_name="items")
    meal_type = models.CharField(max_length=15, choices=MealType.choices, default=MealType.BREAKFAST)
    time_hint = models.CharField(max_length=20, blank=True)
    description = models.TextField()
    calories = models.PositiveIntegerField(null=True, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
