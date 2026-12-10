from django.contrib import admin

from .models import ClassBooking, GymClass


@admin.register(GymClass)
class GymClassAdmin(admin.ModelAdmin):
    list_display = ("title", "trainer", "starts_at", "capacity", "is_cancelled")
    list_filter = ("is_cancelled", "trainer")


admin.site.register(ClassBooking)
