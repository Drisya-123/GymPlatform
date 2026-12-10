from rest_framework import serializers

from .models import DietMeal, DietPlan, WorkoutExercise, WorkoutRoutine


class WorkoutExerciseSerializer(serializers.ModelSerializer):
    weekday = serializers.IntegerField(min_value=0, max_value=6)
    sets = serializers.IntegerField(min_value=1, max_value=30)

    class Meta:
        model = WorkoutExercise
        fields = ("id", "weekday", "name", "sets", "reps", "notes")
        read_only_fields = ("id",)


class WorkoutRoutineSerializer(serializers.ModelSerializer):
    items = WorkoutExerciseSerializer(many=True, required=False)

    class Meta:
        model = WorkoutRoutine
        fields = ("title", "goal", "notes", "items", "updated_at")
        read_only_fields = ("updated_at",)


class DietMealSerializer(serializers.ModelSerializer):
    class Meta:
        model = DietMeal
        fields = ("id", "meal_type", "time_hint", "description", "calories")
        read_only_fields = ("id",)


class DietPlanSerializer(serializers.ModelSerializer):
    items = DietMealSerializer(many=True, required=False)

    class Meta:
        model = DietPlan
        fields = ("title", "calorie_target", "notes", "items", "updated_at")
        read_only_fields = ("updated_at",)
