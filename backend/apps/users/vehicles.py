"""Mis vehículos: el conductor guarda sus vehículos y elige uno al reservar."""
import re

from rest_framework import permissions, serializers, viewsets

from .models import Vehicle


def normalize_plate(value):
    return re.sub(r'\s+', ' ', (value or '').strip().upper())


class VehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        fields = ['id', 'vehicle_type', 'model', 'plate', 'is_default', 'created_at']
        read_only_fields = ['id', 'created_at']

    def validate(self, data):
        vehicle_type = data.get('vehicle_type', getattr(self.instance, 'vehicle_type', Vehicle.Type.CAR))
        plate = normalize_plate(data.get('plate', getattr(self.instance, 'plate', '')))
        if vehicle_type != Vehicle.Type.BIKE and not plate:
            raise serializers.ValidationError({'plate': 'La patente es obligatoria (salvo para bicicleta).'})
        if plate:
            user = self.context['request'].user
            repeated = Vehicle.objects.filter(user=user, plate=plate)
            if self.instance:
                repeated = repeated.exclude(pk=self.instance.pk)
            if repeated.exists():
                raise serializers.ValidationError({'plate': 'Ya tenés un vehículo con esa patente.'})
        data['plate'] = plate
        data['model'] = (data.get('model', getattr(self.instance, 'model', '')) or '').strip()
        return data


class VehicleViewSet(viewsets.ModelViewSet):
    serializer_class = VehicleSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Vehicle.objects.filter(user=self.request.user)

    def _keep_one_default(self, vehicle):
        """Un solo principal por usuario; si no hay ninguno, el primero pasa a serlo."""
        mine = Vehicle.objects.filter(user=vehicle.user)
        if vehicle.is_default:
            mine.exclude(pk=vehicle.pk).update(is_default=False)
        elif not mine.filter(is_default=True).exists():
            vehicle.is_default = True  # en la instancia, así la respuesta ya lo muestra
            vehicle.save(update_fields=['is_default'])

    def perform_create(self, serializer):
        self._keep_one_default(serializer.save(user=self.request.user))

    def perform_update(self, serializer):
        self._keep_one_default(serializer.save())

    def perform_destroy(self, instance):
        user, was_default = instance.user, instance.is_default
        instance.delete()
        if was_default:
            first = Vehicle.objects.filter(user=user).order_by('created_at').first()
            if first:
                first.is_default = True
                first.save(update_fields=['is_default'])
