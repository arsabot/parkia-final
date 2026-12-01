"""Matching guiado con Gemini ("Encontrá tu lugar ideal").

El algoritmo del front elige y ordena los candidatos como siempre. Acá Gemini solo escribe una
frase corta por candidato explicando por qué le conviene al usuario, usando únicamente los datos
reales de la base que le pasamos. Si Gemini no está configurado, tarda o falla, se devuelve vacío
y el front muestra los motivos del algoritmo.
"""
import json
import logging

from django.conf import settings

from apps.parking.models import Parking
from apps.parking.views import calculate_distance

from .tools import _resolve_place

logger = logging.getLogger(__name__)

MAX_CANDIDATES = 6  # el front manda 3 (chat) o 4 (búsqueda) para que responda más rápido
MAX_REASON = 160
THINKING_LEVEL = 'low'
TIMEOUT_MS = 10000  # mínimo que acepta Gemini; el front espera lo mismo y después usa el respaldo

NEED_LABELS = {
    'is_covered': ('techado', 'covered'),
    'has_security': ('seguridad CCTV 24 hs', '24h CCTV security'),
    'has_ev_charging': ('cargador eléctrico', 'EV charger'),
    'has_disabled_access': ('accesible', 'accessible'),
    'is_24_hours': ('abierto 24 hs', 'open 24 hours'),
}

PROMPT = """Sos ParkIA, el asistente de PARKIA (estacionamientos en la Ciudad de Buenos Aires).
El usuario respondió unas preguntas para encontrar su lugar ideal y el algoritmo ya eligió estos estacionamientos.
Escribí UNA frase corta (máximo 20 palabras) por cada uno, explicando por qué le conviene según lo que pidió.

LO QUE PIDIÓ EL USUARIO:
{prefs}

CANDIDATOS (datos reales de la base; "distance_km" es la distancia al destino):
{candidates}

REGLAS
- Usá solo los datos de arriba. Nunca inventes precios, distancias, lugares libres, servicios ni nombres.
- Mencioná lo que más importa para lo que pidió (distancia, presupuesto, servicios, lugares libres o calificación).
- Si un dato falta, no lo nombres. Sin emojis ni signos de exclamación.
- Distancias: si es menos de 1 km, en metros redondeados (ej. 450 m); si es menos de 100 m, decí "a pasos". Precios con signo $ y separador de miles.
- Devolvé una entrada por cada parking_id de la lista, con exactamente esos parking_id.
- Idioma: {language}.
"""


def _client():
    from google import genai
    from google.genai import types

    return genai.Client(api_key=settings.GEMINI_API_KEY, http_options=types.HttpOptions(timeout=TIMEOUT_MS))


def _facts(prefs, candidates):
    """Datos reales de cada candidato, sacados de la base (no del navegador)."""
    ids = []
    for c in candidates[:MAX_CANDIDATES]:
        try:
            pid = int(c.get('parking_id'))
        except (TypeError, ValueError):
            continue
        if pid not in ids:
            ids.append(pid)
    parkings = {p.id: p for p in Parking.objects.filter(id__in=ids, is_active=True)}
    place = None
    if prefs.get('destination'):
        _, place = _resolve_place(str(prefs['destination']))
    client_data = {int(c['parking_id']): c for c in candidates if str(c.get('parking_id', '')).isdigit()}

    facts = []
    for pid in ids:
        p = parkings.get(pid)
        if not p:
            continue
        if place:
            dist = calculate_distance(place[0], place[1], p.latitude, p.longitude)
        else:
            try:
                dist = float(client_data.get(pid, {}).get('distance_km'))
                dist = dist if 0 <= dist <= 50 else None
            except (TypeError, ValueError):
                dist = None
        facts.append({
            'parking_id': p.id,
            'name': p.name,
            'price_per_hour': float(p.price_per_hour),
            'free_spots': p.available_spaces_count,
            'distance_km': round(dist, 2) if dist is not None else None,
            'covered': p.is_covered,
            'cctv_24h': p.has_security,
            'ev_charger': p.has_ev_charging,
            'accessible': p.has_disabled_access,
            'open_24h': p.is_24_hours,
            'rating': p.rating if p.reviews_count else None,
            'reviews': p.reviews_count,
        })
    return facts


def _prefs_text(prefs, lang):
    en = lang == 'en'
    parts = []
    if prefs.get('destination'):
        parts.append(('Destination: ' if en else 'Destino: ') + str(prefs['destination'])[:80])
    if prefs.get('max_price'):
        parts.append(('Max price per hour: $' if en else 'Precio máximo por hora: $') + str(int(prefs['max_price'])))
    if prefs.get('max_distance'):
        parts.append(('Max distance: ' if en else 'Distancia máxima: ') + f"{prefs['max_distance']} km")
    needs = [NEED_LABELS[n][1 if en else 0] for n in prefs.get('needs') or [] if n in NEED_LABELS]
    if needs:
        parts.append(('Needs: ' if en else 'Necesita: ') + ', '.join(needs))
    return '\n'.join(parts) or ('No specific requirements' if en else 'Sin requisitos especiales')


def match_reasons(prefs, candidates, lang='es', client=None):
    """Devuelve {parking_id: frase}. Vacío si no hay Gemini, si tarda o si falla."""
    if not settings.GEMINI_API_KEY and client is None:
        return {}
    facts = _facts(prefs or {}, candidates or [])
    if not facts:
        return {}
    from google.genai import types

    prompt = PROMPT.format(
        prefs=_prefs_text(prefs or {}, lang),
        candidates=json.dumps(facts, ensure_ascii=False, indent=1),
        language='English' if lang == 'en' else 'español rioplatense',
    )
    schema = {
        'type': 'array',
        'items': {
            'type': 'object',
            'properties': {'parking_id': {'type': 'integer'}, 'reason': {'type': 'string'}},
            'required': ['parking_id', 'reason'],
        },
    }
    try:
        client = client or _client()
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type='application/json',
                response_json_schema=schema,
                # Frases cortas con datos dados: poco razonamiento = respuesta en pocos segundos.
                thinking_config=types.ThinkingConfig(thinking_level=THINKING_LEVEL),
            ),
        )
        items = json.loads(response.text or '[]')
    except Exception as e:  # sin conexión, timeout, error de Gemini o JSON inválido: se usa el respaldo
        logger.warning('match_reasons: %s', e)
        return {}

    valid = {f['parking_id'] for f in facts}
    out = {}
    for it in items if isinstance(items, list) else []:
        if not isinstance(it, dict):
            continue
        try:
            pid = int(it.get('parking_id'))
        except (TypeError, ValueError):
            continue
        reason = ' '.join(str(it.get('reason') or '').split())[:MAX_REASON]
        if pid in valid and reason:
            out[pid] = reason
    return out
