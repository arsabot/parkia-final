from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from apps.admin_stats.views import PublicStatsView

urlpatterns = [
    path('admin-django/', admin.site.urls),
    path('api/auth/', include('apps.users.urls')),
    path('api/parking/', include('apps.parking.urls')),
    path('api/reservations/', include('apps.reservations.urls')),
    path('api/reviews/', include('apps.reviews.urls')),
    path('api/admin/', include('apps.admin_stats.urls')),
    path('api/stats/public/', PublicStatsView.as_view(), name='public-stats'),
    path('api/claims/', include('apps.claims.urls')),
    path('api/payments/', include('apps.pagos.urls')),
    path('api/green-points/', include('apps.green_points.urls')),
    path('api/assistant/', include('apps.assistant.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
