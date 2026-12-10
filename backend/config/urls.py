from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/memberships/", include("memberships.urls")),
    path("api/programs/", include("programs.urls")),
    path("api/", include("accounts.people_urls")),
    path("api/classes/", include("scheduling.urls")),
    path("api/attendance/", include("attendance.urls")),
    path("api/dashboard/", include("dashboard.urls")),
]
