"""
Cálculo de disponibilidad de plazas para una franja horaria.

Lo usan el endpoint `check_availability` y el asistente de IA, para que ambos
den exactamente la misma respuesta sobre lugares libres, precio y descuento.
"""
from datetime import datetime

from django.conf import settings
from django.utils import timezone

from apps.parking.models import ParkingSpace, space_types_for
from .models import Reservation, SpaceLock


def compute_availability(parking, res_date, start_time, end_time, user=None, session_id=None, vehicle_type='car'):
    """Devuelve plazas libres, precio estimado y descuento Green Points para la franja pedida.

    Solo incluye las plazas que sirven para el tipo de vehículo (auto por defecto).
    """
    allowed_types = space_types_for(vehicle_type or 'car')
    # 1. Limpieza de expirados
    SpaceLock.objects.filter(status=SpaceLock.Status.ACTIVE, expires_at__lt=timezone.now()).update(
        status=SpaceLock.Status.EXPIRED
    )

    if user is not None and not user.is_authenticated:
        user = None

    # 2. Reservas confirmadas / pendientes
    overlapping = Reservation.objects.filter(
        parking=parking,
        date=res_date,
        status__in=[Reservation.Status.PENDING, Reservation.Status.CONFIRMED],
        start_time__lt=end_time,
        end_time__gt=start_time
    )
    occupied_space_ids = set(overlapping.values_list('space_id', flat=True))

    # 3. Bloqueos temporales activos de 5 minutos
    active_locks = SpaceLock.objects.filter(
        parking=parking,
        date=res_date,
        status=SpaceLock.Status.ACTIVE,
        expires_at__gt=timezone.now(),
        start_time__lt=end_time,
        end_time__gt=start_time
    )

    locked_space_map = {}
    for l in active_locks:
        is_mine = False
        if user and l.user_id == user.id:
            is_mine = True
        elif session_id and l.session_id == session_id:
            is_mine = True
        locked_space_map[l.space_id] = {
            'lock_id': l.id,
            'is_mine': is_mine,
            'expires_at': l.expires_at.isoformat(),
            'seconds_remaining': max(0, int((l.expires_at - timezone.now()).total_seconds()))
        }

    spaces = parking.spaces.filter(space_type__in=allowed_types)
    spaces_data = []
    for space in spaces:
        lock_info = locked_space_map.get(space.id)
        is_reserved = space.id in occupied_space_ids
        is_maintenance = space.status == ParkingSpace.Status.MAINTENANCE

        if is_maintenance:
            computed_status = 'maintenance'
            is_available = False
        elif is_reserved:
            computed_status = 'occupied'
            is_available = False
        elif lock_info:
            if lock_info['is_mine']:
                computed_status = 'locked_by_me'
                is_available = True
            else:
                computed_status = 'locked_by_other'
                is_available = False
        else:
            computed_status = 'available'
            is_available = True

        spaces_data.append({
            'id': space.id,
            'code': space.code,
            'floor': space.floor,
            'space_type': space.space_type,
            'is_available': is_available,
            'status': computed_status,
            'lock_info': lock_info
        })

    available_count = len([s for s in spaces_data if s['is_available']])
    duration = (datetime.combine(res_date, end_time) - datetime.combine(res_date, start_time)).total_seconds() / 3600.0
    hourly = parking.hourly_price_for(allowed_types[0])
    estimated_price = round(duration * float(hourly), 2) if duration > 0 else 0

    # Información de descuento Green Points para usuarios autenticados
    green_points_info = {
        'eligible': False,
        'user_balance': 0,
        'threshold': 100,
        'discount_percent': 10,
        'original_price': estimated_price,
        'discount_amount': 0.0,
        'final_price': estimated_price,
    }
    if user:
        try:
            from apps.green_points.services import get_user_points_balance, sync_user_points
            sync_user_points(user)
            balance = get_user_points_balance(user)
            threshold = getattr(settings, 'GREEN_POINTS_REDEMPTION_THRESHOLD', 100)
            disc_pct = getattr(settings, 'GREEN_POINTS_DISCOUNT_PERCENT', 10)
            is_eligible = balance >= threshold
            disc_amt = round(estimated_price * (disc_pct / 100.0), 2) if is_eligible else 0.0
            green_points_info = {
                'eligible': is_eligible,
                'user_balance': balance,
                'threshold': threshold,
                'discount_percent': disc_pct,
                'original_price': estimated_price,
                'discount_amount': disc_amt,
                'final_price': round(estimated_price - disc_amt, 2),
            }
        except Exception:
            pass

    return {
        'parking_id': parking.id,
        'total_spaces': len(spaces_data),
        'available_spaces_count': available_count,
        'has_availability': available_count > 0,
        'duration_hours': duration,
        'vehicle_type': vehicle_type or 'car',
        'price_per_hour': float(hourly),
        'estimated_price': estimated_price,
        'green_points': green_points_info,
        'spaces': spaces_data
    }
