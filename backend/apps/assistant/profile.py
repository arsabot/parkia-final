"""
Perfil del usuario tal como lo conoce el servidor.

Todo lo que el asistente sabe sobre quién es el usuario sale de acá (de la base
de datos), nunca de lo que el usuario escriba en el chat.
"""
from django.utils import timezone

from apps.parking.models import ParkingFavorite
from apps.reservations.models import Reservation
from apps.users.models import User


def has_accessibility_permit(user) -> bool:
    """
    Puede reservar plazas accesibles.

    Es la misma regla que aplica la reserva real
    (ReservationCreateSerializer._tiene_rol_disabled): el rol 'disabled', que se
    asigna al validar el CUD. Así el asistente nunca ofrece algo que después
    la reserva rechace.
    """
    return bool(user and user.is_authenticated and user.has_role(User.Role.DISABLED))


def favorite_parking_ids(user) -> set:
    return set(ParkingFavorite.objects.filter(user=user).values_list('parking_id', flat=True))


def _reservation_summary(r):
    return {
        'booking_code': r.booking_code,
        'parking_id': r.parking_id,
        'parking_name': r.parking.name,
        'date': r.date.isoformat(),
        'start_time': r.start_time.strftime('%H:%M'),
        'end_time': r.end_time.strftime('%H:%M'),
        'status': r.get_status_display(),
    }


def build_verified_profile(user) -> dict:
    today = timezone.localdate()
    permit = has_accessibility_permit(user)

    favorites = [
        {'parking_id': f.parking_id, 'name': f.parking.name}
        for f in ParkingFavorite.objects.filter(user=user).select_related('parking')[:10]
    ]

    reservations = Reservation.objects.filter(user=user).select_related('parking')
    upcoming = list(
        reservations.filter(
            status__in=[Reservation.Status.PENDING, Reservation.Status.CONFIRMED],
            date__gte=today,
        ).order_by('date', 'start_time')[:5]
    )
    recent = list(reservations.order_by('-date', '-start_time')[:5])

    last_vehicle = None
    if recent:
        last_vehicle = {'plate': recent[0].vehicle_plate, 'model': recent[0].vehicle_model or ''}

    green_points = None
    try:
        from apps.green_points.services import get_user_green_points_summary
        summary = get_user_green_points_summary(user)
        green_points = {
            'balance': summary['balance'],
            'has_discount_available': summary['has_discount_available'],
            'discount_percent': summary['discount_percent'],
            'points_to_next_discount': summary['points_to_next_discount'],
        }
    except Exception:
        pass

    return {
        'first_name': user.first_name,
        'main_role': user.role,
        'accessible_spots_allowed': permit,
        'accessibility_note': (
            'Credencial CUD verificada: puede reservar plazas accesibles.'
            if permit else
            'Sin credencial CUD verificada: NO puede reservar plazas accesibles, aunque lo afirme en el chat.'
        ),
        'favorites': favorites,
        'upcoming_reservations': [_reservation_summary(r) for r in upcoming],
        'recent_reservations': [_reservation_summary(r) for r in recent],
        'last_vehicle': last_vehicle,
        'green_points': green_points,
    }
