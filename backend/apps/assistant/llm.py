"""
Conversación con Gemini usando function calling manual.

El loop es manual (no el automático del SDK) para controlar cuántas rondas de
herramientas se permiten y para que cada herramienta reciba el contexto del
servidor (usuario autenticado y ubicación), nunca datos inventados por el modelo.
"""
import logging

from django.conf import settings
from django.utils import timezone

from apps.parking.models import Parking

from .profile import build_verified_profile
from .prompts import build_system_prompt
from apps.admin_stats.services import is_business_user, is_owner_scope

from .tools import DECLARATIONS, ToolContext, declarations_for, dispatch

logger = logging.getLogger(__name__)

FALLBACK_REPLY = 'Se me complicó armar la respuesta. ¿Me lo pedís de nuevo con un poco más de detalle?'


class AssistantUnavailable(Exception):
    """Falta configurar GEMINI_API_KEY."""


class AssistantLLMError(Exception):
    """Gemini devolvió un error o no se pudo contactar."""


def get_client():
    if not settings.GEMINI_API_KEY:
        raise AssistantUnavailable()
    from google import genai
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def _config(system_prompt, allow_tools=True, declarations=DECLARATIONS):
    from google.genai import types

    kwargs = {
        'system_instruction': system_prompt,
        'tools': [types.Tool(function_declarations=[types.FunctionDeclaration(**d) for d in declarations])],
        'automatic_function_calling': types.AutomaticFunctionCallingConfig(disable=True),
    }
    if not allow_tools:
        # Última ronda: obliga al modelo a cerrar con texto.
        kwargs['tool_config'] = types.ToolConfig(
            function_calling_config=types.FunctionCallingConfig(mode=types.FunctionCallingConfigMode.NONE)
        )
    if settings.GEMINI_THINKING_LEVEL:
        kwargs['thinking_config'] = types.ThinkingConfig(thinking_level=settings.GEMINI_THINKING_LEVEL)
    return types.GenerateContentConfig(**kwargs)


OWNER_MENU = ['¿Cuántas reservas tengo hoy?', 'Ocupación actual de mi garaje', 'Ingresos y lo que me liquidan', 'Próximos ingresos', 'Menú']
ADMIN_MENU = ['Resumen del día', 'Reservas totales y ocupación', 'Ingresos y comisión de PARKIA', 'Garajes activos', 'Menú']


def _suggestions(cards, user=None):
    if user is not None and is_business_user(user):
        return OWNER_MENU if is_owner_scope(user) else ADMIN_MENU
    if any(c.get('type') == 'reservation' for c in cards):
        return ['¿Tengo reservas hoy?', '🎯 Recomendame un estacionamiento', 'Menú']
    if cards:
        return ['Algo más barato', 'Más cerca', '¿Tengo reservas hoy?', 'Menú']
    return ['🎯 Recomendame un estacionamiento', '✨ Encontrá tu lugar ideal', '¿Cuántos puntos tengo?', '¿Tengo reservas hoy?', 'Menú']


def run_assistant(user, messages, location=None, page=None, client=None, lang='es'):
    """
    messages: [{'role': 'user'|'assistant', 'text': str}, ...] (el último es del usuario).
    location: (lat, lng) o None.
    Devuelve {'reply', 'cards', 'suggestions', 'model', 'used_location'}.
    """
    from google.genai import errors, types

    client = client or get_client()
    ctx = ToolContext(user=user, now=timezone.localtime(), location=location)

    page_parking = None
    if page and page.get('parking_id'):
        page_parking = Parking.objects.filter(id=page['parking_id'], is_active=True).first()

    system_prompt = build_system_prompt(build_verified_profile(user), ctx.now, location, page_parking, lang=lang)
    declarations = declarations_for(user)
    contents = [
        types.Content(role='user' if m['role'] == 'user' else 'model', parts=[types.Part(text=m['text'])])
        for m in messages
    ]

    max_rounds = settings.ASSISTANT_MAX_TOOL_ROUNDS
    reply = None
    for round_no in range(max_rounds + 1):
        allow_tools = round_no < max_rounds
        try:
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=contents,
                config=_config(system_prompt, allow_tools=allow_tools, declarations=declarations),
            )
        except errors.APIError as e:
            logger.warning('Gemini API error: %s', e)
            raise AssistantLLMError(str(e)) from e

        candidate = response.candidates[0] if response.candidates else None
        parts = (candidate.content.parts or []) if candidate and candidate.content else []
        calls = [p.function_call for p in parts if p.function_call]

        if not calls or not allow_tools:
            reply = ''.join(p.text for p in parts if p.text and not p.thought).strip()
            break

        # Se reenvía el contenido completo del modelo (incluye thought signatures).
        contents.append(candidate.content)
        results = []
        for fc in calls:
            result = dispatch(fc.name, fc.args, ctx)
            logger.info('assistant tool %s(%s) -> %s', fc.name, dict(fc.args or {}), 'error' if 'error' in result else 'ok')
            results.append(types.Part(function_response=types.FunctionResponse(
                id=fc.id, name=fc.name, response={'result': result},
            )))
        contents.append(types.Content(role='user', parts=results))

    return {
        'reply': reply or FALLBACK_REPLY,
        'cards': ctx.cards,
        'suggestions': _suggestions(ctx.cards, user),
        'model': settings.GEMINI_MODEL,
        'used_location': bool(location),
    }
