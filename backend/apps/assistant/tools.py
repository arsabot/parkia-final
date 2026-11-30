"""
Herramientas (function calling) que el LLM puede usar.

Reglas:
- El usuario y su ubicación vienen en `ToolContext`, armado por el servidor.
  Los argumentos del modelo nunca deciden sobre quién se consulta.
- Todo número que ve el usuario (precio, lugares, distancia) se calcula acá con
  datos de la base. El modelo solo elige qué buscar y cómo explicarlo.
- Los argumentos se validan y acotan; un argumento inválido devuelve un
  {'error': ...} para que el modelo lo corrija, nunca una excepción.
"""
import math
import unicodedata
from dataclasses import dataclass, field
from datetime import date as date_cls, datetime, time, timedelta
from urllib.parse import urlencode

from django.utils import timezone

from apps.parking.models import Parking, ParkingSpace
from apps.parking.views import calculate_distance
from apps.reservations.availability import compute_availability
from apps.reservations.models import Reservation

from .profile import favorite_parking_ids, has_accessibility_permit

# Velocidad media en ciudad y factor de recorrido real vs. línea recta (CABA).
CITY_SPEED_KMH = 20.0
WALK_SPEED_KMH = 4.8
ROUTE_FACTOR = 1.4
ARRIVING_SOON_MINUTES = 60
DEFAULT_DURATION_HOURS = 2.0
DEFAULT_RADIUS_KM = 5.0
DESTINATION_RADIUS_KM = 2.0  # ~25 min caminando hasta el destino
EXPANDED_RADIUS_KM = 15.0
MAX_RADIUS_KM = 30.0
MAX_DAYS_AHEAD = 60
MAX_OPTIONS = 3

# Centroides aproximados de barrios y puntos de referencia de CABA.
PLACES = {
    'palermo': (-34.5889, -58.4306),
    'palermo soho': (-34.5885, -58.4283),
    'recoleta': (-34.5875, -58.3974),
    'microcentro': (-34.6037, -58.3772),
    'obelisco': (-34.6037, -58.3816),
    'centro': (-34.6037, -58.3816),
    'corrientes': (-34.6037, -58.3816),
    'san nicolas': (-34.6033, -58.3817),
    'tribunales': (-34.6025, -58.3862),
    'congreso': (-34.6096, -58.3925),
    'retiro': (-34.5915, -58.3746),
    'plaza san martin': (-34.5955, -58.3755),
    'puerto madero': (-34.6110, -58.3627),
    'san telmo': (-34.6212, -58.3731),
    'belgrano': (-34.5627, -58.4583),
    'cabildo': (-34.5614, -58.4568),
    'nunez': (-34.5446, -58.4614),
    'colegiales': (-34.5745, -58.4489),
    'villa crespo': (-34.5990, -58.4380),
    'caballito': (-34.6189, -58.4425),
    'almagro': (-34.6047, -58.4206),
    'once': (-34.6090, -58.4060),
    'balvanera': (-34.6090, -58.4060),
    'abasto': (-34.6037, -58.4106),
}

NEEDS = {
    'covered': ('is_covered', 'Techado'),
    'security': ('has_security', 'Seguridad / CCTV'),
    'ev': ('has_ev_charging', 'Carga para eléctricos'),
    'accessible': ('has_disabled_access', 'Accesible'),
    '24h': ('is_24_hours', 'Abierto 24 h'),
    'valet': ('has_valet', 'Valet'),
    'car_wash': ('has_car_wash', 'Lavado'),
}
PRIORITIES = ('urgent', 'cheap', 'rating', 'balanced')


class ToolError(Exception):
    """Argumento inválido: se le devuelve el mensaje al modelo para que corrija."""


@dataclass
class ToolContext:
    user: object
    now: datetime
    location: tuple | None = None  # (lat, lng) que compartió el navegador
    cards: list = field(default_factory=list)
    _permit: bool | None = None
    _favorites: set | None = None

    @property
    def permit(self) -> bool:
        if self._permit is None:
            self._permit = has_accessibility_permit(self.user)
        return self._permit

    @property
    def favorites(self) -> set:
        if self._favorites is None:
            self._favorites = favorite_parking_ids(self.user)
        return self._favorites


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------

def _norm(text: str) -> str:
    text = unicodedata.normalize('NFD', str(text or '').lower())
    return ''.join(c for c in text if unicodedata.category(c) != 'Mn').strip()


def _as_time(value) -> time:
    if isinstance(value, time):
        return value
    return datetime.strptime(str(value)[:8], '%H:%M:%S' if len(str(value)) > 5 else '%H:%M').time()


def _num(value, name, lo, hi, default=None):
    if value is None or value == '':
        return default
    try:
        n = float(value)
    except (TypeError, ValueError):
        raise ToolError(f'"{name}" tiene que ser un número.')
    if math.isnan(n):
        raise ToolError(f'"{name}" tiene que ser un número.')
    return max(lo, min(hi, n))


def _parse_date(value, ctx) -> date_cls:
    try:
        d = date_cls.fromisoformat(str(value))
    except (TypeError, ValueError):
        raise ToolError('La fecha tiene que tener formato AAAA-MM-DD.')
    today = ctx.now.date()
    if d < today:
        raise ToolError('No se puede consultar una fecha pasada.')
    if d > today + timedelta(days=MAX_DAYS_AHEAD):
        raise ToolError(f'Solo se puede reservar hasta {MAX_DAYS_AHEAD} días adelante.')
    return d


def _parse_hhmm(value, name) -> time:
    try:
        return datetime.strptime(str(value), '%H:%M').time()
    except (TypeError, ValueError):
        raise ToolError(f'"{name}" tiene que tener formato HH:MM.')


def _validate_window(d, start, end, ctx):
    if end <= start:
        raise ToolError('La hora de salida tiene que ser posterior a la de entrada (y la reserva no puede cruzar la medianoche).')
    if d == ctx.now.date():
        earliest = (ctx.now - timedelta(minutes=5)).time()
        if start < earliest:
            raise ToolError('La hora de entrada ya pasó.')


def _window_from_now(ctx, arrival_minutes, duration_hours):
    """Franja [llegada, llegada + duración] redondeada a 5 minutos, sin cruzar la medianoche."""
    arrival = ctx.now + timedelta(minutes=arrival_minutes)
    rounded = (arrival.minute + 4) // 5 * 5
    arrival = arrival.replace(second=0, microsecond=0) + timedelta(minutes=rounded - arrival.minute)
    end = arrival + timedelta(hours=duration_hours)
    notes = []
    if end.date() != arrival.date():
        end = arrival.replace(hour=23, minute=59)
        notes.append('La reserva no puede cruzar la medianoche: se acotó la salida a las 23:59.')
    return arrival.date(), arrival.time(), end.time(), notes


def is_open_for(parking, start: time, end: time) -> bool:
    """El estacionamiento está abierto durante toda la franja (soporta cierres después de medianoche)."""
    if parking.is_24_hours:
        return True
    opening, closing = _as_time(parking.opening_time), _as_time(parking.closing_time)
    if opening == closing:
        return True
    if closing > opening:
        return opening <= start and end <= closing
    # Cierra después de medianoche (ej. 07:00 a 02:00): abierto en [opening, 24h) y [00:00, closing]
    return start >= opening or end <= closing


def _hours_text(parking):
    if parking.is_24_hours:
        return 'Abierto 24 h'
    return f"{_as_time(parking.opening_time).strftime('%H:%M')} a {_as_time(parking.closing_time).strftime('%H:%M')}"


def _resolve_place(destination):
    key = _norm(destination)
    if not key:
        return None, None
    if key in PLACES:
        return key, PLACES[key]
    # El nombre de barrio más largo contenido en el texto ("cerca del obelisco")
    for name in sorted(PLACES, key=len, reverse=True):
        if name in key:
            return name, PLACES[name]
    return None, None


def _arriving_soon(ctx, res_date, start):
    start_dt = datetime.combine(res_date, start)
    return start_dt - ctx.now.replace(tzinfo=None) <= timedelta(minutes=ARRIVING_SOON_MINUTES)


def _space_counts(parking, avail, ctx, res_date, start, end):
    """Lugares que ESTE usuario puede reservar en la franja.

    - Sin credencial CUD no cuentan las plazas accesibles (la reserva las rechaza).
    - Si llega pronto, tampoco cuentan las plazas con un auto físicamente adentro ahora.
    """
    if not avail['spaces']:
        # Sin plazas cargadas la reserva usa la capacidad declarada.
        taken = Reservation.objects.filter(
            parking=parking, date=res_date,
            status__in=[Reservation.Status.PENDING, Reservation.Status.CONFIRMED],
            start_time__lt=end, end_time__gt=start,
        ).count()
        return {'bookable': max(0, parking.capacity - taken), 'accessible': 0, 'ev': 0}
    arriving_soon = _arriving_soon(ctx, res_date, start)
    occupied_now = set()
    if arriving_soon:
        occupied_now = set(parking.spaces.filter(status=ParkingSpace.Status.OCCUPIED).values_list('id', flat=True))
    free = [s for s in avail['spaces'] if s['is_available'] and s['id'] not in occupied_now]
    disabled_type = ParkingSpace.SpaceType.DISABLED
    bookable = [s for s in free if ctx.permit or s['space_type'] != disabled_type]
    return {
        'bookable': len(bookable),
        'accessible': len([s for s in free if s['space_type'] == disabled_type]) if ctx.permit else 0,
        'ev': len([s for s in bookable if s['space_type'] == ParkingSpace.SpaceType.EV]),
    }


def _price(avail):
    gp = avail.get('green_points') or {}
    return {
        'estimated_total': gp.get('final_price', avail['estimated_price']),
        'original_total': avail['estimated_price'],
        'green_points_discount': bool(gp.get('eligible')),
    }


def _get_parking(parking_id):
    try:
        pid = int(parking_id)
    except (TypeError, ValueError):
        raise ToolError('"parking_id" tiene que ser un número.')
    parking = Parking.objects.filter(id=pid, is_active=True).first()
    if not parking:
        raise ToolError(f'No existe un estacionamiento activo con id {pid}.')
    return parking


def _booking_url(parking_id, d, start, end, accessible):
    params = {'date': d.isoformat(), 'start': start.strftime('%H:%M'), 'end': end.strftime('%H:%M')}
    if accessible:
        params['accessible'] = '1'
    return f'/parking/{parking_id}?{urlencode(params)}'


# --------------------------------------------------------------------------
# Herramientas
# --------------------------------------------------------------------------

def search_parkings(ctx, arrival_in_minutes=None, duration_hours=None, destination=None,
                    max_price_per_hour=None, max_distance_km=None, needs=None, priority=None):
    arrival_minutes = _num(arrival_in_minutes, 'arrival_in_minutes', 0, 24 * 60, default=None)
    duration = _num(duration_hours, 'duration_hours', 0.5, 24, default=None)
    max_price = _num(max_price_per_hour, 'max_price_per_hour', 0, 10_000_000, default=None)
    radius = _num(max_distance_km, 'max_distance_km', 0.3, MAX_RADIUS_KM, default=None)
    priority = priority if priority in PRIORITIES else 'balanced'
    needs = [n for n in (needs or []) if n in NEEDS]
    notes = []

    if duration is None:
        duration = DEFAULT_DURATION_HOURS
        notes.append(f'Duración no indicada: se asumieron {DEFAULT_DURATION_HOURS:g} h.')
    res_date, start, end, window_notes = _window_from_now(ctx, arrival_minutes or 0, duration)
    notes += window_notes

    # Punto de referencia: el destino si lo dijo; si no, donde está ahora.
    place_name, target = _resolve_place(destination) if destination else (None, None)
    text_filter = None
    if destination and not target:
        text_filter = _norm(destination)
    if radius is None:
        radius = DESTINATION_RADIUS_KM if place_name else DEFAULT_RADIUS_KM
    if not target and ctx.location:
        target = ctx.location
    if not target and not text_filter:
        return {
            'status': 'needs_location',
            'message': 'No tengo ubicación ni destino. Pedile al usuario que comparta su ubicación o diga un barrio.',
            'known_places': sorted(PLACES),
        }

    qs = Parking.objects.filter(is_active=True)
    for n in needs:
        qs = qs.filter(**{NEEDS[n][0]: True})
    if max_price is not None:
        qs = qs.filter(price_per_hour__lte=max_price)
    parkings = list(qs)
    if text_filter:
        parkings = [p for p in parkings if text_filter in _norm(f'{p.name} {p.address} {p.city}')]

    excluded = {'closed_during_stay': 0, 'full': 0, 'too_far': 0}
    candidates = []
    for radius_try in (radius, EXPANDED_RADIUS_KM):
        candidates, excluded = [], {'closed_during_stay': 0, 'full': 0, 'too_far': 0}
        for p in parkings:
            dist_target = calculate_distance(target[0], target[1], p.latitude, p.longitude) if target else None
            if dist_target is not None and dist_target > radius_try:
                excluded['too_far'] += 1
                continue
            if not is_open_for(p, start, end):
                excluded['closed_during_stay'] += 1
                continue
            avail = compute_availability(p, res_date, start, end, user=ctx.user)
            counts = _space_counts(p, avail, ctx, res_date, start, end)
            if counts['bookable'] == 0:
                excluded['full'] += 1
                continue
            candidates.append(_candidate(ctx, p, avail, counts, dist_target, place_name, needs))
        if candidates or not target or radius >= EXPANDED_RADIUS_KM:
            break
        notes.append(f'No había opciones a menos de {radius:g} km: se amplió la búsqueda a {EXPANDED_RADIUS_KM:g} km.')

    _rank(candidates, priority, arrival_minutes)
    accessible_note = None
    if 'accessible' in needs and not ctx.permit:
        accessible_note = ('El usuario NO tiene credencial CUD verificada: estos garages son accesibles, '
                           'pero no puede reservar plazas accesibles; solo plazas estándar.')

    return {
        'status': 'ok',
        'window': {'date': res_date.isoformat(), 'start_time': start.strftime('%H:%M'),
                   'end_time': end.strftime('%H:%M'),
                   'duration_hours': round((datetime.combine(res_date, end) - datetime.combine(res_date, start)).total_seconds() / 3600, 2)},
        'reference_point': place_name or ('ubicación actual del usuario' if target else f'texto "{destination}"'),
        'user_location_known': bool(ctx.location),
        'priority': priority,
        'accessible_spots_bookable': ctx.permit,
        'accessible_note': accessible_note,
        'notes': notes,
        'excluded': excluded,
        'results': candidates[:5],
    }


def _candidate(ctx, p, avail, counts, dist_target, place_name, needs):
    eta = None
    if ctx.location:
        dist_user = calculate_distance(ctx.location[0], ctx.location[1], p.latitude, p.longitude)
        eta = max(1, round(dist_user * ROUTE_FACTOR / CITY_SPEED_KMH * 60))
    walk = None
    if place_name and dist_target is not None:
        walk = max(1, round(dist_target * ROUTE_FACTOR / WALK_SPEED_KMH * 60))
    price = _price(avail)
    amenities = [label for key, (attr, label) in NEEDS.items() if getattr(p, attr)]
    reasons = []
    if eta is not None:
        reasons.append(f'Llegás en ~{eta} min')
    if walk is not None:
        reasons.append(f'A ~{walk} min caminando de {place_name}')
    reasons.append(f"{counts['bookable']} lugares que podés reservar en ese horario")
    if counts['bookable'] < 3:
        reasons.append('Quedan pocos lugares')
    if p.id in ctx.favorites:
        reasons.append('Es uno de tus favoritos')
    if price['green_points_discount']:
        reasons.append('Precio con descuento Green Points')
    return {
        'parking_id': p.id,
        'name': p.name,
        'address': p.address,
        'price_per_hour': float(p.price_per_hour),
        **price,
        'bookable_spaces': counts['bookable'],
        'accessible_spaces_free': counts['accessible'] if ctx.permit else None,
        'ev_spaces_free': counts['ev'] if 'ev' in needs else None,
        'distance_km': round(dist_target, 2) if dist_target is not None else None,
        'eta_min': eta,
        'walk_min': walk,
        'rating': p.rating,
        'hours': _hours_text(p),
        'amenities': amenities,
        'is_favorite': p.id in ctx.favorites,
        'reasons': reasons,
    }


def _rank(candidates, priority, arrival_minutes):
    if not candidates:
        return
    min_pph = min(c['price_per_hour'] for c in candidates) or 1

    def proximity(c):
        # Minutos hasta el garage si se conoce la ubicación; si no, distancia al destino.
        if c['eta_min'] is not None:
            return c['eta_min']
        return (c['distance_km'] or 0) * 4

    def score(c):
        fav = 3 if c['is_favorite'] else 0
        margin = 0 if c['bookable_spaces'] >= 3 else 25
        price_gap = (c['price_per_hour'] - min_pph) / min_pph
        if priority == 'urgent':
            late = 15 if (arrival_minutes is not None and c['eta_min'] is not None and c['eta_min'] > arrival_minutes) else 0
            return 100 - proximity(c) * 4 - margin - late + c['rating'] * 2 + fav
        if priority == 'cheap':
            return 100 - price_gap * 100 - proximity(c) * 0.5 + c['rating'] + fav
        if priority == 'rating':
            return c['rating'] * 20 - proximity(c) * 0.5 - margin * 0.2 + fav
        return 100 - proximity(c) * 1.5 - price_gap * 40 + c['rating'] * 5 - margin * 0.4 + fav * 2

    for c in candidates:
        c['score'] = round(score(c), 1)
    candidates.sort(key=lambda c: c['score'], reverse=True)


def get_parking_details(ctx, parking_id=None):
    p = _get_parking(parking_id)
    reviews = [
        {'rating': r.rating, 'comment': (r.comment or '')[:200]}
        for r in p.reviews.all()[:3]
    ]
    return {
        'parking_id': p.id,
        'name': p.name,
        'address': p.address,
        'description': (p.description or '')[:400],
        'phone': p.phone,
        'hours': _hours_text(p),
        'price_per_hour': float(p.price_per_hour),
        'price_per_day': float(p.price_per_day) if p.price_per_day else None,
        'rating': p.rating,
        'reviews_count': p.reviews_count,
        'amenities': [label for key, (attr, label) in NEEDS.items() if getattr(p, attr)],
        'distance_from_user_km': (
            round(calculate_distance(ctx.location[0], ctx.location[1], p.latitude, p.longitude), 2)
            if ctx.location else None
        ),
        'recent_reviews_untrusted_text': reviews,
    }


def check_availability(ctx, parking_id=None, date=None, start_time=None, end_time=None):
    p = _get_parking(parking_id)
    d = _parse_date(date, ctx)
    start, end = _parse_hhmm(start_time, 'start_time'), _parse_hhmm(end_time, 'end_time')
    _validate_window(d, start, end, ctx)
    is_open = is_open_for(p, start, end)
    avail = compute_availability(p, d, start, end, user=ctx.user)
    counts = _space_counts(p, avail, ctx, d, start, end)
    return {
        'parking_id': p.id,
        'name': p.name,
        'open_during_stay': is_open,
        'hours': _hours_text(p),
        'bookable_spaces': counts['bookable'] if is_open else 0,
        'accessible_spaces_free': counts['accessible'] if ctx.permit else None,
        'accessible_spots_bookable': ctx.permit,
        'ev_spaces_free': counts['ev'],
        'duration_hours': round(avail['duration_hours'], 2),
        **_price(avail),
    }


def get_my_reservations(ctx, scope=None, limit=None):
    qs = Reservation.objects.filter(user=ctx.user).select_related('parking', 'space')
    n = int(_num(limit, 'limit', 1, 5, 5))
    if scope == 'recent':
        items = list(qs.order_by('-date', '-start_time')[:n])
    else:
        today, now_t = ctx.now.date(), ctx.now.time()
        items = [
            r for r in qs.filter(
                status__in=[Reservation.Status.PENDING, Reservation.Status.CONFIRMED],
                date__gte=today,
            ).order_by('date', 'start_time')[:10]
            if r.date > today or r.end_time >= now_t
        ][:n]
    # Tarjetas con datos reales de la base (el front las dibuja con botón "Ver reserva").
    for r in items[:3]:
        ctx.cards.append(_reservation_card(r))
    return {
        'scope': scope if scope == 'recent' else 'upcoming',
        'now': ctx.now.strftime('%Y-%m-%d %H:%M'),
        'reservations': [
            {
                'booking_code': r.booking_code,
                'parking_id': r.parking_id,
                'parking_name': r.parking.name,
                'address': r.parking.address,
                'date': r.date.isoformat(),
                'start_time': r.start_time.strftime('%H:%M'),
                'end_time': r.end_time.strftime('%H:%M'),
                'status': r.get_status_display(),
                'total_price': float(r.total_price),
                'payment_status': r.get_payment_status_display(),
                'checked_in': bool(r.check_in_time),
                'vehicle_plate': r.vehicle_plate,
            }
            for r in items
        ],
        'note': 'El usuario ya ve estas reservas como tarjetas: no repitas todos los datos en el texto.',
    }


def _reservation_card(r):
    return {
        'type': 'reservation',
        'booking_code': r.booking_code,
        'parking_name': r.parking.name,
        'space_code': r.space.code if r.space_id else None,
        'date': r.date.isoformat(),
        'start_time': r.start_time.strftime('%H:%M'),
        'end_time': r.end_time.strftime('%H:%M'),
        'vehicle_plate': r.vehicle_plate,
        'total_price': float(r.total_price),
        'payment_method': r.payment_method or '',
        'payment_status': r.payment_status,
        'status': r.status,
    }


def get_business_summary(ctx):
    """Solo dueños y Super Admin. Un dueño recibe únicamente los datos de sus garajes."""
    from apps.admin_stats.services import business_summary, is_business_user
    if not is_business_user(ctx.user):
        raise ToolError('Esta información es solo para dueños de garaje y administradores.')
    return business_summary(ctx.user, now=ctx.now)


def get_green_points(ctx):
    from apps.green_points.services import get_user_green_points_summary
    s = get_user_green_points_summary(ctx.user)
    history = s.get('history') or []

    def entry(h):
        return {
            'booking_code': h.get('booking_code'),
            'parking': h.get('parking_name'),
            'points': h.get('points'),
            'date': (h.get('created_at') or '')[:10],
        }

    earned = [entry(h) for h in history if h.get('transaction_type') == 'earned']
    redeemed = [entry(h) for h in history if h.get('transaction_type') == 'redeemed']
    return {
        'balance': s['balance'],
        'has_discount_available': s['has_discount_available'],
        'discount_percent': s['discount_percent'],
        'redemption_threshold': s['redemption_threshold'],
        'points_to_next_discount': s['points_to_next_discount'],
        'reservations_needed_for_discount': -(-s['points_to_next_discount'] // 10),
        'km_saved': s['km_saved'],
        'fuel_saved_l': s['fuel_saved_l'],
        'co2_saved_kg': s['co2_saved_kg'],
        # Reservas que sumaron puntos (las más recientes primero) y descuentos ya usados.
        'reservations_that_earned_points': earned[:10],
        'earned_reservations_count': len(earned),
        'discounts_used': redeemed[:5],
        'how_to_earn': 'Cada reserva validada (QR escaneado al entrar o finalizada por el garage) suma 10 puntos cuando termina.',
    }


def show_options(ctx, options=None):
    if not isinstance(options, list) or not options:
        raise ToolError('"options" tiene que ser una lista con al menos una opción.')
    cards, summary = [], []
    for opt in options[:MAX_OPTIONS]:
        if not isinstance(opt, dict):
            continue
        try:
            card = _build_card(ctx, opt)
        except ToolError as e:
            summary.append({'parking_id': opt.get('parking_id'), 'error': str(e)})
            continue
        cards.append(card)
        summary.append({
            'parking_id': card['parking_id'], 'name': card['name'], 'bookable': card['bookable'],
            'reason': card['reason'], 'estimated_total': card['estimated_total'],
            'accessible': card['accessible'], 'note': card['note'],
        })
    ctx.cards = cards  # la última llamada define lo que se muestra
    return {'shown_to_user': summary}


def _build_card(ctx, opt):
    p = _get_parking(opt.get('parking_id'))
    d = _parse_date(opt.get('date'), ctx)
    start, end = _parse_hhmm(opt.get('start_time'), 'start_time'), _parse_hhmm(opt.get('end_time'), 'end_time')
    _validate_window(d, start, end, ctx)

    wants_accessible = bool(opt.get('accessible'))
    accessible = wants_accessible and ctx.permit
    note = None
    if wants_accessible and not ctx.permit:
        note = 'Las plazas accesibles requieren credencial CUD verificada. Se muestra una plaza estándar.'

    avail = compute_availability(p, d, start, end, user=ctx.user)
    counts = _space_counts(p, avail, ctx, d, start, end)

    reason = None
    if not is_open_for(p, start, end):
        reason = f'Cerrado en ese horario ({_hours_text(p)}).'
    elif counts['bookable'] == 0:
        reason = 'No quedan lugares libres en ese horario.'
    elif accessible and counts['accessible'] == 0:
        reason = 'No quedan plazas accesibles libres en ese horario.'

    eta = None
    if ctx.location:
        dist_user = calculate_distance(ctx.location[0], ctx.location[1], p.latitude, p.longitude)
        eta = max(1, round(dist_user * ROUTE_FACTOR / CITY_SPEED_KMH * 60))

    label = str(opt.get('label') or '').strip()[:30] or None
    return {
        'type': 'parking_option',
        'label': label,
        'parking_id': p.id,
        'name': p.name,
        'address': p.address,
        'image_url': p.image_url or None,
        'rating': p.rating,
        'reviews_count': p.reviews_count,
        'price_per_hour': float(p.price_per_hour),
        **_price(avail),
        'date': d.isoformat(),
        'start_time': start.strftime('%H:%M'),
        'end_time': end.strftime('%H:%M'),
        'duration_hours': round(avail['duration_hours'], 2),
        'free_spaces': counts['bookable'],
        'accessible': accessible,
        'eta_min': eta,
        'amenities': [label for key, (attr, label) in NEEDS.items() if getattr(p, attr)],
        'bookable': reason is None,
        'reason': reason,
        'note': note,
        'booking_url': _booking_url(p.id, d, start, end, accessible),
        'origin': list(ctx.location) if ctx.location else None,
        'destination': [p.latitude, p.longitude],
    }


# --------------------------------------------------------------------------
# Declaraciones para Gemini (JSON Schema)
# --------------------------------------------------------------------------

_DATE = {'type': 'string', 'description': 'Fecha AAAA-MM-DD.'}
_TIME = {'type': 'string', 'description': 'Hora HH:MM (24 h).'}

DECLARATIONS = [
    {
        'name': 'search_parkings',
        'description': (
            'Busca y ordena estacionamientos con datos reales: distancia, tiempo de llegada, lugares que '
            'el usuario puede reservar en la franja, precio total y si está abierto. Usala para cualquier recomendación.'
        ),
        'parameters_json_schema': {
            'type': 'object',
            'properties': {
                'arrival_in_minutes': {'type': 'number', 'description': 'En cuántos minutos llega. 0 = ya.'},
                'duration_hours': {'type': 'number', 'description': 'Cuántas horas se queda.'},
                'destination': {'type': 'string', 'description': 'Barrio o lugar de destino (ej. "Palermo", "Obelisco"). Omitir para usar la ubicación actual.'},
                'max_price_per_hour': {'type': 'number', 'description': 'Presupuesto máximo por hora en pesos.'},
                'max_distance_km': {'type': 'number', 'description': 'Radio de búsqueda en km (por defecto 2 alrededor del destino o 5 alrededor del usuario).'},
                'needs': {'type': 'array', 'items': {'type': 'string', 'enum': list(NEEDS)}, 'description': 'Requisitos del garage.'},
                'priority': {'type': 'string', 'enum': list(PRIORITIES), 'description': 'urgent = está apurado; cheap = precio; rating = calificación; balanced = equilibrio.'},
            },
        },
    },
    {
        'name': 'get_parking_details',
        'description': 'Detalle de un estacionamiento: horarios, servicios, tarifas, teléfono y reseñas recientes.',
        'parameters_json_schema': {
            'type': 'object',
            'properties': {'parking_id': {'type': 'integer'}},
            'required': ['parking_id'],
        },
    },
    {
        'name': 'check_availability',
        'description': 'Lugares que el usuario puede reservar y precio total en un estacionamiento para una fecha y franja concretas.',
        'parameters_json_schema': {
            'type': 'object',
            'properties': {'parking_id': {'type': 'integer'}, 'date': _DATE, 'start_time': _TIME, 'end_time': _TIME},
            'required': ['parking_id', 'date', 'start_time', 'end_time'],
        },
    },
    {
        'name': 'get_my_reservations',
        'description': (
            'Reservas del usuario actual: próximas (upcoming) o las últimas (recent). Se muestran como tarjetas. '
            'Para "¿cuál fue mi última reserva?" usá scope=recent y limit=1.'
        ),
        'parameters_json_schema': {
            'type': 'object',
            'properties': {
                'scope': {'type': 'string', 'enum': ['upcoming', 'recent']},
                'limit': {'type': 'integer', 'description': 'Cuántas reservas (1 a 5).'},
            },
        },
    },
    {
        'name': 'get_business_summary',
        'description': (
            'Solo para dueños de garaje y Super Admin: reservas de hoy, ocupación actual, ingresos, comisión de PARKIA, '
            'liquidación al dueño, próximos ingresos de vehículos, garajes y últimas canceladas. '
            'A un dueño le devuelve solo sus garajes.'
        ),
        'parameters_json_schema': {'type': 'object', 'properties': {}},
    },
    {
        'name': 'get_green_points',
        'description': (
            'Green Points del usuario: saldo, cuánto le falta para el descuento, si ya tiene o ya usó el 10% OFF, '
            'qué reservas le sumaron puntos y su impacto (CO2 y km evitados).'
        ),
        'parameters_json_schema': {'type': 'object', 'properties': {}},
    },
    {
        'name': 'show_options',
        'description': (
            'Muestra al usuario tarjetas con botón "Reservar con estos datos" (máximo 3). Llamala al final de toda '
            'recomendación. El servidor recalcula precio y disponibilidad; no inventes esos datos en el texto.'
        ),
        'parameters_json_schema': {
            'type': 'object',
            'properties': {
                'options': {
                    'type': 'array',
                    'items': {
                        'type': 'object',
                        'properties': {
                            'parking_id': {'type': 'integer'},
                            'date': _DATE,
                            'start_time': _TIME,
                            'end_time': _TIME,
                            'accessible': {'type': 'boolean', 'description': 'Pedir plaza accesible (solo si el perfil lo permite).'},
                            'label': {'type': 'string', 'description': 'Etiqueta corta, ej. "Más rápido", "Más barato".'},
                        },
                        'required': ['parking_id', 'date', 'start_time', 'end_time'],
                    },
                },
            },
            'required': ['options'],
        },
    },
]

_FUNCTIONS = {
    'search_parkings': search_parkings,
    'get_parking_details': get_parking_details,
    'check_availability': check_availability,
    'get_my_reservations': get_my_reservations,
    'get_green_points': get_green_points,
    'show_options': show_options,
    'get_business_summary': get_business_summary,
}

# Herramientas según el rol: el conductor no ve la del negocio y el dueño/admin no recomienda garajes.
BUSINESS_TOOLS = {'get_business_summary', 'get_parking_details'}


def declarations_for(user):
    from apps.admin_stats.services import is_business_user
    if is_business_user(user):
        return [d for d in DECLARATIONS if d['name'] in BUSINESS_TOOLS]
    return [d for d in DECLARATIONS if d['name'] != 'get_business_summary']
_ALLOWED_ARGS = {d['name']: set(d['parameters_json_schema'].get('properties', {})) for d in DECLARATIONS}


def dispatch(name, args, ctx):
    """Ejecuta una herramienta. Ignora argumentos no declarados (ej. un user_id inventado)."""
    fn = _FUNCTIONS.get(name)
    if not fn:
        return {'error': f'Herramienta desconocida: {name}'}
    clean = {k: v for k, v in dict(args or {}).items() if k in _ALLOWED_ARGS[name]}
    try:
        return fn(ctx, **clean)
    except ToolError as e:
        return {'error': str(e)}
