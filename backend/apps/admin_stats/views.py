from datetime import date, timedelta
from decimal import Decimal
from django.conf import settings
from django.db.models import Sum, Count, Q
from rest_framework import views, permissions, status
from rest_framework.response import Response
from apps.users.permissions import IsAdminRole
from apps.parking.models import Parking, ParkingSpace
from apps.reservations.models import Reservation
from apps.reservations.serializers import ReservationSerializer


def _impact(completed):
    """Lo que evitan las reservas finalizadas: mismas constantes que Green Points."""
    km = getattr(settings, 'GREEN_POINTS_KM_SAVED_PER_RESERVATION', 5.0)
    co2 = getattr(settings, 'GREEN_POINTS_CO2_SAVED_KG_PER_RESERVATION', 1.0)
    fuel = getattr(settings, 'GREEN_POINTS_FUEL_SAVED_L_PER_RESERVATION', 0.5)
    return {
        'completed_reservations': completed,
        'km_avoided': round(completed * km, 1),
        'co2_avoided_kg': round(completed * co2, 1),
        'fuel_avoided_l': round(completed * fuel, 1),
        'km_per_reservation': km,
        'co2_kg_per_reservation': co2,
        'fuel_l_per_reservation': fuel,
    }


class AdminDashboardStatsView(views.APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        today = date.today()
        user = request.user

        # Aislamiento de datos: el dueño solo ve las métricas de sus garajes asignados
        if user.role == 'owner' and not user.is_superuser:
            parkings_qs = Parking.objects.filter(owner=user)
            spaces_qs = ParkingSpace.objects.filter(parking__owner=user)
            all_reservations = Reservation.objects.filter(parking__owner=user)
        else:
            parkings_qs = Parking.objects.all()
            spaces_qs = ParkingSpace.objects.all()
            all_reservations = Reservation.objects.all()
        
        # 1. Total counts
        total_parkings = parkings_qs.count()
        active_parkings = parkings_qs.filter(is_active=True).count()
        
        total_spaces = spaces_qs.count()
        occupied_spaces = spaces_qs.filter(
            status__in=[ParkingSpace.Status.OCCUPIED, ParkingSpace.Status.RESERVED]
        ).count()
        occupancy_rate = round((occupied_spaces / total_spaces * 100), 1) if total_spaces > 0 else 0

        # Reservations stats
        total_reservations = all_reservations.count()
        today_reservations = all_reservations.filter(date=today).count()
        
        # Revenue stats (confirmed and completed reservations)
        revenue_qs = all_reservations.filter(status__in=[Reservation.Status.CONFIRMED, Reservation.Status.COMPLETED])
        total_revenue = revenue_qs.aggregate(total=Sum('total_price'))['total'] or 0
        today_revenue = revenue_qs.filter(date=today).aggregate(total=Sum('total_price'))['total'] or 0

        # Lógica de comisión y división de ingresos (Estándar: 20% Parkia Super Admin / 80% Dueño Garaje)
        # Regla Green Points: El descuento del 10% lo absorbe Parkia. El dueño cobra su 80% sobre el precio completo.
        commission_percent = getattr(settings, 'PARKIA_COMMISSION_PERCENT', 20)
        COMMISSION_RATE = commission_percent / 100.0
        OWNER_RATE = 1.0 - COMMISSION_RATE

        owner_net_revenue = 0.0
        platform_commission = 0.0
        for res in revenue_qs.select_related('green_points_discount'):
            if hasattr(res, 'green_points_discount') and res.green_points_discount:
                full_price = float(res.green_points_discount.original_price)
                owner_cut = round(full_price * OWNER_RATE, 2)
                parkia_cut = round(float(res.total_price) - owner_cut, 2)
            else:
                full_price = float(res.total_price)
                owner_cut = round(full_price * OWNER_RATE, 2)
                parkia_cut = round(full_price * COMMISSION_RATE, 2)
            owner_net_revenue += owner_cut
            platform_commission += parkia_cut

        owner_net_revenue = round(owner_net_revenue, 2)
        platform_commission = round(platform_commission, 2)

        today_owner_net_revenue = 0.0
        today_platform_commission = 0.0
        today_revenue_qs = revenue_qs.filter(date=today).select_related('green_points_discount')
        for res in today_revenue_qs:
            if hasattr(res, 'green_points_discount') and res.green_points_discount:
                full_price = float(res.green_points_discount.original_price)
                owner_cut = round(full_price * OWNER_RATE, 2)
                parkia_cut = round(float(res.total_price) - owner_cut, 2)
            else:
                full_price = float(res.total_price)
                owner_cut = round(full_price * OWNER_RATE, 2)
                parkia_cut = round(full_price * COMMISSION_RATE, 2)
            today_owner_net_revenue += owner_cut
            today_platform_commission += parkia_cut

        today_owner_net_revenue = round(today_owner_net_revenue, 2)
        today_platform_commission = round(today_platform_commission, 2)

        from apps.green_points.services import calculate_causes_totals
        causes_summary = calculate_causes_totals()

        # 2. Charts: Last 7 days trend
        days_names = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
        reservations_by_day = []
        for i in range(6, -1, -1):
            d = today - timedelta(days=i)
            day_qs = all_reservations.filter(date=d)
            rev_qs = day_qs.filter(status__in=[Reservation.Status.CONFIRMED, Reservation.Status.COMPLETED])
            day_rev = rev_qs.aggregate(total=Sum('total_price'))['total'] or 0
            
            reservations_by_day.append({
                'date': d.strftime('%Y-%m-%d'),
                'day_name': days_names[d.weekday()],
                'label': f"{days_names[d.weekday()]} {d.strftime('%d/%m')}",
                'reservations': day_qs.count(),
                'revenue': float(day_rev),
            })

        # 3. Peak hours distribution
        occupancy_by_hour = [
            {'hour': '08:00', 'occupancy': 45, 'demand': 'Media'},
            {'hour': '10:00', 'occupancy': 82, 'demand': 'Alta'},
            {'hour': '12:00', 'occupancy': 94, 'demand': 'Pico'},
            {'hour': '14:00', 'occupancy': 88, 'demand': 'Alta'},
            {'hour': '16:00', 'occupancy': 76, 'demand': 'Media'},
            {'hour': '18:00', 'occupancy': 91, 'demand': 'Pico'},
            {'hour': '20:00', 'occupancy': 65, 'demand': 'Media'},
            {'hour': '22:00', 'occupancy': 32, 'demand': 'Baja'},
        ]

        # 4. Revenue by parking lot
        top_parkings = []
        for p in parkings_qs[:5]:
            p_rev = revenue_qs.filter(parking=p).aggregate(total=Sum('total_price'))['total'] or 0
            p_count = all_reservations.filter(parking=p).count()
            top_parkings.append({
                'id': p.id,
                'name': p.name,
                'revenue': float(p_rev),
                'reservations_count': p_count,
                'rating': p.rating,
                'occupancy_rate': p.occupancy_rate
            })

        # 5. Status distribution
        status_counts = all_reservations.values('status').annotate(count=Count('id'))
        status_dict = {item['status']: item['count'] for item in status_counts}
        status_distribution = [
            {'name': 'Confirmadas', 'value': status_dict.get(Reservation.Status.CONFIRMED, 0), 'color': '#10B981'},
            {'name': 'Finalizadas', 'value': status_dict.get(Reservation.Status.COMPLETED, 0), 'color': '#3B82F6'},
            {'name': 'Pendientes', 'value': status_dict.get(Reservation.Status.PENDING, 0), 'color': '#F59E0B'},
            {'name': 'Canceladas', 'value': status_dict.get(Reservation.Status.CANCELLED, 0), 'color': '#EF4444'},
        ]

        # 6. Recent reservations list
        recent_reservations = all_reservations.order_by('-created_at')[:10]
        recent_data = ReservationSerializer(recent_reservations, many=True).data

        return Response({
            'kpis': {
                'total_reservations': total_reservations,
                'today_reservations': today_reservations,
                'active_parkings': active_parkings,
                'total_parkings': total_parkings,
                'total_spaces': total_spaces,
                'occupied_spaces': occupied_spaces,
                'occupancy_rate': occupancy_rate,
                'total_revenue': float(total_revenue),
                'today_revenue': float(today_revenue),
                'commission_rate_percentage': commission_percent,
                'platform_commission': platform_commission,
                'owner_net_revenue': owner_net_revenue,
                'today_platform_commission': today_platform_commission,
                'today_owner_net_revenue': today_owner_net_revenue,
                'causes_summary': causes_summary,
            },
            'charts': {
                'reservations_by_day': reservations_by_day,
                'occupancy_by_hour': occupancy_by_hour,
                'top_parkings': top_parkings,
                'status_distribution': status_distribution,
            },
            'recent_reservations': recent_data
        })


class PublicStatsView(views.APIView):
    """Métricas de alcance para la landing ("¿Por qué elegir PARKIA?").

    Es público y solo devuelve totales agregados, sin datos personales:
    - % de conductores registrados que ya completaron al menos una reserva
    - reservas completadas
    - estacionamientos activos y sus plazas
    - km de búsqueda, CO2 y litros de nafta evitados (mismas constantes que Green Points)
    """
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        from apps.users.models import User

        drivers = User.objects.filter(roles__code=User.Role.DRIVER, is_active=True).distinct()
        registered = drivers.count()
        completed_qs = Reservation.objects.filter(status=Reservation.Status.COMPLETED)
        completed = completed_qs.count()
        drivers_with_completed = drivers.filter(reservations__status=Reservation.Status.COMPLETED).distinct().count()
        percent = round(drivers_with_completed * 100 / registered) if registered else 0

        return Response({
            'registered_users': registered,
            'users_with_completed_reservation': drivers_with_completed,
            'percent_users_with_reservation': percent,
            'completed_reservations': completed,
            'parkings': Parking.objects.filter(is_active=True).count(),
            'spaces': ParkingSpace.objects.filter(parking__is_active=True).count(),
            **_impact(completed),
        })
