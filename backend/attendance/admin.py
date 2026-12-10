from django.contrib import admin

from .models import CheckIn


@admin.register(CheckIn)
class CheckInAdmin(admin.ModelAdmin):
    list_display = ("member", "date", "checked_in_at", "gym_class")
    list_filter = ("date",)
