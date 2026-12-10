from rest_framework.routers import SimpleRouter

from .people_views import MemberViewSet, TrainerViewSet

router = SimpleRouter()
router.register("members", MemberViewSet, basename="member")
router.register("trainers", TrainerViewSet, basename="trainer")
urlpatterns = router.urls
