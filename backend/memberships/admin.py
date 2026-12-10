from django.contrib import admin

from .models import ExpiryReminder, MembershipPlan, Subscription

admin.site.register(MembershipPlan)
admin.site.register(ExpiryReminder)


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ("member", "plan", "start_date", "end_date", "status", "amount_paid")
    list_filter = ("status", "plan")
    search_fields = ("member__email", "member__full_name")
