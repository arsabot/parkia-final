"""Cálculos de negocio compartidos por el panel admin y el asistente ParkIA.

Aislamiento: un dueño de garaje solo ve los datos de SUS garajes. El filtro se arma acá,
en el servidor, a partir del usuario autenticado (nunca de un parámetro del cliente).
"""
from django.conf import settings
from django.db.models import Q, Sum
from django.utils import timezone

from apps.parking.models import Parking, ParkingSpace
from apps.reservations.models import Reservation

REVENUE_STATUSES = [Reservation.Status.CONFIRMED, Reservation.Status.COMPLETED]
OCCUPIED_STATUSES = [ParkingSpace.Status.OCCUPIED, ParkingSpace.Status.RESERVED]


def is_business_user(user) -> bool:
    return bool(user and user.is_authenticated and (user.role in ('owner', 'admin') or user.is_superuser or user.is_staff))


def is_owner_scope(user) -> bool:
    """Dueño de garaje (no Super Admin): sus consultas se limitan a sus garajes."""
    return user.role == 'owner' and not user.is_superuser


def scoped_querysets(user):
    """Garajes, plazas y reservas que el usuario puede ver."""
    if is_owner_scope(user):
        return (
            Parking.objects.filter(owner=user),
            ParkingSpace.objects.filter(parking__owner=user),
            Reservation.objects.filter(parking__owner=user),
        )
    return Parking.objects.all(), ParkingSpace.objects.all(), Reservation.objects.all()


def commission_rate() -> float:
    return getattr(settings, 'PARKIA_COMMISSION_PERCENT', 20) / 100.0


def split_revenue(qs):
    """Divide lo cobrado entre PARKIA y el dueño.

    Regla Green Points: el 10% de descuento lo absorbe PARKIA, así que el dueño cobra su parte
    sobre el precio completo y PARKIA se queda con el resto de lo cobrado.
    Devuelve (comisión PARKIA, liquidación al dueño).
    """
    rate = commission_rate()
    owner_total = 0.0
    parkia_total = 0.0
    for res in qs.select_related('green_points_discount'):
        discount = getattr(res, 'green_points_discount', None)
        if discount:
            owner_cut = round(float(discount.original_price) * (1 - rate), 2)
            parkia_cut = round(float(res.total_price) - owner_cut, 2)
        else:
            full_price = float(res.total_price)
            owner_cut = round(full_price * (1 - rate), 2)
            parkia_cut = round(full_price * rate, 2)
        owner_total += owner_cut
        parkia_total += parkia_cut
    return round(parkia_total, 2), round(owner_total, 2)


def _res_lite(r):
    return {
        'booking_code': r.booking_code,
        'parking_name': r.parking.name,
        'space_code': r.space.code if r.space_id else None,
        'date': r.date.isoformat(),
        'start_time': r.start_time.strftime('%H:%M'),
        'end_time': r.end_time.strftime('%H:%M'),
        'vehicle_plate': r.vehicle_plate,
        'status': r.status,
        'total_price': float(r.total_price),
    }


def business_summary(user, now=None):
    """Resumen para el chat de dueños y del Super Admin (mismo formato que la función de Supabase)."""
    now = now or timezone.localtime()
    today = now.date()
    parkings_qs, spaces_qs, res_qs = scoped_querysets(user)

    parkings = []
    for p in parkings_qs.order_by('name'):
        spaces = spaces_qs.filter(parking=p)
        total = spaces.count()
        occupied = spaces.filter(status=ParkingSpace.Status.OCCUPIED).count()
        reserved = spaces.filter(status=ParkingSpace.Status.RESERVED).count()
        parkings.append({
            'id': p.id, 'name': p.name, 'is_active': p.is_active,
            'total_spaces': total, 'occupied': occupied, 'reserved': reserved,
            'available': spaces.filter(status=ParkingSpace.Status.AVAILABLE).count(),
        })

    total_spaces = spaces_qs.count()
    in_use = spaces_qs.filter(status__in=OCCUPIED_STATUSES).count()

    today_qs = res_qs.filter(date=today)
    revenue_qs = res_qs.filter(status__in=REVENUE_STATUSES)
    today_revenue_qs = revenue_qs.filter(date=today)
    commission, payout = split_revenue(revenue_qs)
    today_commission, today_payout = split_revenue(today_revenue_qs)

    upcoming = (
        res_qs.filter(status__in=[Reservation.Status.PENDING, Reservation.Status.CONFIRMED], check_in_time__isnull=True)
        .filter(Q(date__gt=today) | Q(date=today, end_time__gte=now.time()))
        .select_related('parking', 'space').order_by('date', 'start_time')[:5]
    )
    cancelled = res_qs.filter(status=Reservation.Status.CANCELLED).select_related('parking', 'space').order_by('-updated_at')[:5]

    def count(qs, status):
        return qs.filter(status=status).count()

    return {
        'scope': 'owner' if is_owner_scope(user) else 'admin',
        'now': now.strftime('%Y-%m-%d %H:%M'),
        'commission_percent': round(commission_rate() * 100),
        'parkings': parkings,
        'occupancy': {
            'total_spaces': total_spaces,
            'in_use': in_use,
            'rate': round(in_use * 100 / total_spaces, 1) if total_spaces else 0,
        },
        'today': {
            'date': today.isoformat(),
            'total': today_qs.count(),
            'pending': count(today_qs, Reservation.Status.PENDING),
            'confirmed': count(today_qs, Reservation.Status.CONFIRMED),
            'completed': count(today_qs, Reservation.Status.COMPLETED),
            'cancelled': count(today_qs, Reservation.Status.CANCELLED),
        },
        'totals': {
            'reservations': res_qs.count(),
            'completed': count(res_qs, Reservation.Status.COMPLETED),
            'cancelled': count(res_qs, Reservation.Status.CANCELLED),
        },
        'revenue': {
            'gross': float(revenue_qs.aggregate(t=Sum('total_price'))['t'] or 0),
            'commission': commission,
            'owner_payout': payout,
            'today_gross': float(today_revenue_qs.aggregate(t=Sum('total_price'))['t'] or 0),
            'today_commission': today_commission,
            'today_owner_payout': today_payout,
        },
        'upcoming': [_res_lite(r) for r in upcoming],
        'cancelled': [_res_lite(r) for r in cancelled],
    }
