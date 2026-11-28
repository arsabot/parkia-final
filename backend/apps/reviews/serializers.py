from rest_framework import serializers
from apps.reservations.models import Reservation
from .models import Review


def has_completed_reservation(user, parking) -> bool:
    """Solo puede opinar quien completó una reserva en ese estacionamiento."""
    return Reservation.objects.filter(
        user=user, parking=parking, status=Reservation.Status.COMPLETED
    ).exists()


class ReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    parking_name = serializers.CharField(source='parking.name', read_only=True)

    class Meta:
        model = Review
        # El email del autor no se expone: las reseñas son públicas.
        fields = [
            'id',
            'user',
            'user_name',
            'parking',
            'parking_name',
            'rating',
            'comment',
            'created_at'
        ]
        read_only_fields = ['id', 'user', 'created_at']

    def validate_parking(self, value):
        # Una reseña no se puede mover a otro estacionamiento al editarla
        if self.instance and value != self.instance.parking:
            raise serializers.ValidationError('No se puede cambiar el estacionamiento de una reseña.')
        return value

    def validate_comment(self, value):
        value = (value or '').strip()
        if len(value) < 10:
            raise serializers.ValidationError('Contanos un poco más: el comentario necesita al menos 10 caracteres.')
        if len(value) > 1000:
            raise serializers.ValidationError('El comentario puede tener hasta 1000 caracteres.')
        return value

    def validate(self, attrs):
        if self.instance is None:
            user = self.context['request'].user
            parking = attrs.get('parking')
            if not has_completed_reservation(user, parking):
                raise serializers.ValidationError(
                    'Solo pueden dejar una reseña quienes completaron una reserva en este estacionamiento.'
                )
            if Review.objects.filter(user=user, parking=parking).exists():
                raise serializers.ValidationError(
                    'Ya dejaste una reseña para este estacionamiento. Podés editarla.'
                )
        return attrs

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)
