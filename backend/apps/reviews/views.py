from rest_framework import viewsets, permissions
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from apps.parking.models import Parking
from .models import Review
from .serializers import ReviewSerializer, has_completed_reservation


class ReviewPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer
    pagination_class = ReviewPagination

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'eligibility']:
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        queryset = Review.objects.select_related('user', 'parking').all()
        # Editar o borrar: solo tus propias reseñas (un admin puede todas).
        # Las ajenas devuelven 404, así no se puede saber si existen.
        if self.action in ['update', 'partial_update', 'destroy']:
            user = self.request.user
            if not user.is_super_admin:
                queryset = queryset.filter(user=user)
        parking_id = self.request.query_params.get('parking_id')
        if parking_id:
            queryset = queryset.filter(parking_id=parking_id)
        return queryset

    @action(detail=False, methods=['get'])
    def eligibility(self, request):
        """¿El usuario puede reseñar este estacionamiento? Devuelve también su reseña si ya existe."""
        parking_id = request.query_params.get('parking_id')
        parking = Parking.objects.filter(pk=parking_id).first() if parking_id else None
        if not parking:
            return Response({'can_review': False, 'reason': 'Estacionamiento no encontrado.', 'my_review': None}, status=404)

        mine = Review.objects.filter(user=request.user, parking=parking).first()
        if mine:
            return Response({
                'can_review': False,
                'reason': 'Ya dejaste tu reseña. Podés editarla cuando quieras.',
                'my_review': ReviewSerializer(mine).data,
            })
        if not has_completed_reservation(request.user, parking):
            return Response({
                'can_review': False,
                'reason': 'Solo pueden opinar quienes completaron una reserva en este estacionamiento.',
                'my_review': None,
            })
        return Response({'can_review': True, 'reason': '', 'my_review': None})
