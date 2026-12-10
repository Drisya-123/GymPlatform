from rest_framework.routers import SimpleRouter

from .views import GymClassViewSet

router = SimpleRouter()
router.register("", GymClassViewSet, basename="gymclass")
urlpatterns = router.urls
