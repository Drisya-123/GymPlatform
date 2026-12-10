from django.urls import path

from .views import DietView, MyProgramView, WorkoutView

urlpatterns = [
    path("my/", MyProgramView.as_view(), name="program-my"),
    path("workouts/<int:member_id>/", WorkoutView.as_view(), name="program-workout"),
    path("diets/<int:member_id>/", DietView.as_view(), name="program-diet"),
]
