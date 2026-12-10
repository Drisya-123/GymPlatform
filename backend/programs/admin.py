from django.contrib import admin

from .models import DietMeal, DietPlan, WorkoutExercise, WorkoutRoutine

admin.site.register(WorkoutRoutine)
admin.site.register(WorkoutExercise)
admin.site.register(DietPlan)
admin.site.register(DietMeal)
