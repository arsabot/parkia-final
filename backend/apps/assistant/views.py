from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.admin_stats.services import business_summary
from apps.users.permissions import IsAdminRole

from .llm import AssistantLLMError, AssistantUnavailable, get_client, run_assistant
from .match_reasons import match_reasons
from .serializers import ChatRequestSerializer, MatchReasonsRequestSerializer


class AssistantChatView(APIView):
    """Chat con el asistente ParkIA (Gemini + herramientas sobre la base de Parkia)."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'assistant'

    def post(self, request):
        serializer = ChatRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            client = get_client()
        except AssistantUnavailable:
            return Response(
                {'code': 'assistant_unavailable', 'error': 'El asistente con IA no está configurado (falta GEMINI_API_KEY).'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        location = data.get('location')
        try:
            result = run_assistant(
                request.user,
                data['messages'],
                location=(location['lat'], location['lng']) if location else None,
                page=data.get('page'),
                client=client,
                lang=data.get('lang', 'es'),
            )
        except AssistantLLMError:
            return Response(
                {'code': 'assistant_error', 'error': 'El asistente no pudo responder en este momento.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(result)


class AssistantSummaryView(APIView):
    """Datos del negocio para el chat de dueños y Super Admin (modo básico, sin Gemini).
    Un dueño solo recibe los datos de sus garajes."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(business_summary(request.user))


class MatchReasonsView(APIView):
    """"Encontrá tu lugar ideal": Gemini explica en una frase por qué conviene cada candidato.
    Abierto a visitantes (el matching se usa sin sesión), con límite propio. Si Gemini no está o falla,
    responde {"reasons": {}} y el front usa los motivos del algoritmo."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'assistant_match'

    def post(self, request):
        serializer = MatchReasonsRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        reasons = match_reasons(data['prefs'], data['candidates'], data.get('lang', 'es'))
        return Response({'reasons': {str(k): v for k, v in reasons.items()}})
