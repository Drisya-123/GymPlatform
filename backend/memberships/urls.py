from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import ExpiringSoonView, MembershipPlanViewSet, SubscriptionViewSet

router = SimpleRouter()
router.register("plans", MembershipPlanViewSet, basename="plan")
router.register("subscriptions", SubscriptionViewSet, basename="subscription")

urlpatterns = [
    path("expiring-soon/", ExpiringSoonView.as_view(), name="expiring-soon"),
    path("", include(router.urls)),
]
