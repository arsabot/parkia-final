from datetime import datetime, date, time, timedelta
from decimal import Decimal
from django.conf import settings
from rest_framework import serializers
from apps.parking.models import TWO_WHEEL_VEHICLES, Parking, ParkingSpace, space_types_for
from apps.parking.serializers import ParkingListSerializer, ParkingSpaceSerializer
from apps.users.models import User
from apps.users.serializers import UserSerializer
from .models import Reservation


class ReservationSerializer(serializers.ModelSerializer):
    parking_name = serializers.CharField(source='parking.name', read_only=True)
    parking_address = serializers.CharField(source='parking.address', read_only=True)
    parking_city = serializers.CharField(source='parking.city', read_only=True)
    parking_phone = serializers.CharField(source='parking.phone', read_only=True)
    parking_image_url = serializers.CharField(source='parking.image_url', read_only=True)
    parking_latitude = serializers.FloatField(source='parking.latitude', read_only=True)
    parking_longitude = serializers.FloatField(source='parking.longitude', read_only=True)
    
    space_code = serializers.CharField(source='space.code', read_only=True, default='Auto')
    space_floor = serializers.CharField(source='space.floor', read_only=True, default='Planta Baja')
    
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    green_points_discount = serializers.SerializerMethodField()
    has_check_in = serializers.SerializerMethodField()
    green_points_earned = serializers.SerializerMethodField()

    def get_green_points_discount(self, obj):
        try:
            if hasattr(obj, 'green_points_discount'):
                disc = obj.green_points_discount
                return {
                    'points_redeemed': disc.points_redeemed,
                    'original_price': float(disc.original_price),
                    'discount_amount': float(disc.discount_amount),
                    'discount_percent': float(disc.discount_percent),
                    'final_price': float(disc.final_price),
                }
        except Exception:
            pass
        return None

    def get_has_check_in(self, obj):
        return bool(obj.check_in_time)

    def get_green_points_earned(self, obj):
        if obj.check_in_time and obj.status == Reservation.Status.COMPLETED and obj.payment_status != 'refunded':
            return getattr(settings, 'GREEN_POINTS_PER_RESERVATION', 10)
        return 0

    class Meta:
        model = Reservation
        fields = [
            'id',
            'booking_code',
            'user',
            'user_name',
            'user_email',
            'parking',
            'parking_name',
            'parking_address',
            'parking_city',
            'parking_phone',
            'parking_image_url',
            'parking_latitude',
            'parking_longitude',
            'space',
            'space_code',
            'space_floor',
            'vehicle_type',
            'vehicle_plate',
            'vehicle_model',
            'date',
            'start_time',
            'end_time',
            'total_hours',
            'total_price',
            'status',
            'status_display',
            'cancellation_reason',
            'check_in_time',
            'check_out_time',
            'payment_status',
            'payment_method',
            'payment_expires_at',
            'staff_notes',
            'created_at',
            'updated_at',
            'green_points_discount',
            'has_check_in',
            'green_points_earned',
        ]
        # status, check_in_time y check_out_time solo cambian con las acciones del operador
        # (check_in, check_out, change_status, cancel). Así un conductor no puede marcar
        # su propia reserva como validada y sumar Green Points falsos.
        read_only_fields = ['id', 'booking_code', 'user', 'total_price', 'total_hours', 'created_at', 'updated_at', 'payment_expires_at', 'green_points_discount', 'has_check_in', 'green_points_earned', 'status', 'check_in_time', 'check_out_time']

    def update(self, instance, validated_data):
        # Al pagar una reserva pendiente, pasa a confirmada (único cambio de estado que
        # se permite por esta vía; el resto lo hacen las acciones del operador).
        if validated_data.get('payment_status') == 'paid' and instance.status == Reservation.Status.PENDING:
            instance.status = Reservation.Status.CONFIRMED
        return super().update(instance, validated_data)


class ReservationCreateSerializer(serializers.ModelSerializer):
    payment_method = serializers.CharField(required=False, default='Mercado Pago')
    payment_status = serializers.CharField(required=False, default='pending')
    status = serializers.CharField(required=False, allow_null=True, default=None)
    lock_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)
    session_id = serializers.CharField(required=False, allow_blank=True, allow_null=True, write_only=True)

    class Meta:
        model = Reservation
        fields = [
            'parking',
            'space',
            'vehicle_type',
            'vehicle_plate',
            'vehicle_model',
            'date',
            'start_time',
            'end_time',
            'payment_method',
            'payment_status',
            'status',
            'lock_id',
            'session_id',
        ]

    def validate(self, data):
        parking = data['parking']
        res_date = data['date']
        start_time = data['start_time']
        end_time = data['end_time']
        space = data.get('space')
        vehicle_type = data.get('vehicle_type') or Reservation.VehicleType.CAR
        data['vehicle_type'] = vehicle_type
        allowed_types = space_types_for(vehicle_type)

        # 0. Patente: obligatoria salvo para bicicleta
        plate = (data.get('vehicle_plate') or '').strip().upper()
        if vehicle_type == Reservation.VehicleType.BIKE:
            data['vehicle_plate'] = plate
        elif 'vehicle_plate' in data and not plate:
            raise serializers.ValidationError({'vehicle_plate': 'La patente es obligatoria (salvo para bicicleta).'})
        elif plate:
            data['vehicle_plate'] = plate

        # 1. Validar que el estacionamiento esté activo
        if not parking.is_active:
            raise serializers.ValidationError({'parking': 'El estacionamiento seleccionado no está activo para reservas.'})

        # 2. Validar que la fecha no sea en el pasado
        today = date.today()
        if res_date < today:
            raise serializers.ValidationError({'date': 'No se pueden realizar reservas para fechas pasadas.'})

        # 3. Validar horario: hora de salida posterior a entrada
        if start_time >= end_time:
            raise serializers.ValidationError({'end_time': 'La hora de salida debe ser posterior a la hora de entrada.'})

        # 4. Validar horario de atención si no es 24 horas
        if not parking.is_24_hours:
            if start_time < parking.opening_time or end_time > parking.closing_time:
                raise serializers.ValidationError({
                    'start_time': f'El horario de atención es de {parking.opening_time.strftime("%H:%M")} a {parking.closing_time.strftime("%H:%M")}.'
                })

        # Calcular duración en horas
        start_dt = datetime.combine(res_date, start_time)
        end_dt = datetime.combine(res_date, end_time)
        duration_hours = (end_dt - start_dt).total_seconds() / 3600.0
        
        if duration_hours < 0.5:
            raise serializers.ValidationError({'end_time': 'La duración mínima de reserva es de 30 minutos.'})

        # 5. Validar disponibilidad de espacios y no superposición
        active_statuses = [Reservation.Status.PENDING, Reservation.Status.CONFIRMED]
        
        # Buscar reservas que se solapen en fecha y hora
        overlapping_reservations = Reservation.objects.filter(
            parking=parking,
            date=res_date,
            status__in=active_statuses,
            start_time__lt=end_time,
            end_time__gt=start_time
        )

        if space:
            # Si eligió un espacio específico, verificar que pertenezca al parking y no esté ocupado
            if space.parking != parking:
                raise serializers.ValidationError({'space': 'El espacio seleccionado no pertenece a este estacionamiento.'})
            
            if space.status == ParkingSpace.Status.MAINTENANCE:
                raise serializers.ValidationError({'space': f'El espacio {space.code} se encuentra fuera de servicio.'})

            if space.space_type not in allowed_types:
                raise serializers.ValidationError({'space': f'El espacio {space.code} no es para este tipo de vehículo.'})

            if overlapping_reservations.filter(space=space).exists():
                raise serializers.ValidationError({
                    'space': f'El espacio {space.code} ya está reservado para esa franja horaria. Por favor elige otro espacio.'
                })

            # 6. Plazas accesibles: solo para usuarios con credencial verificada
            if space.space_type == ParkingSpace.SpaceType.DISABLED and not self._tiene_rol_disabled():
                raise serializers.ValidationError({
                    'space': f'El espacio {space.code} es una plaza accesible, reservada para personas con credencial de discapacidad verificada.'
                })
        else:
            # Autoasignar un espacio libre
            occupied_space_ids = overlapping_reservations.values_list('space_id', flat=True)
            available_spaces = parking.spaces.exclude(
                id__in=occupied_space_ids
            ).exclude(
                status=ParkingSpace.Status.MAINTENANCE
            ).filter(
                space_type__in=allowed_types
            ).order_by('code')

            # Primero se ofrecen las plazas comunes. Una accesible solo se asigna
            # si no queda otra y el usuario tiene credencial verificada.
            standard_spaces = available_spaces.exclude(space_type=ParkingSpace.SpaceType.DISABLED)
            chosen_space = standard_spaces.first()
            if not chosen_space and self._tiene_rol_disabled():
                chosen_space = available_spaces.first()
            if not chosen_space:
                # Hay plazas cargadas pero ninguna sirve (ej.: solo quedan accesibles
                # y el usuario no tiene credencial), o se llenó la capacidad
                if parking.spaces.filter(space_type__in=allowed_types).exists() or vehicle_type in TWO_WHEEL_VEHICLES or overlapping_reservations.count() >= parking.capacity:
                    raise serializers.ValidationError('No hay espacios disponibles para la franja horaria seleccionada.')
            else:
                data['space'] = chosen_space

        # Calcular precio total
        space_for_price = data.get('space')
        hourly = parking.hourly_price_for(space_for_price.space_type) if space_for_price else parking.hourly_price_for_vehicle(vehicle_type)
        base_price = Decimal(str(round(duration_hours * float(hourly), 2)))
        data['total_hours'] = Decimal(str(round(duration_hours, 2)))
        data['total_price'] = base_price

        # Descuento Green Points automático si el usuario tiene >= 100 puntos
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if user and user.is_authenticated:
            from apps.green_points.services import get_user_points_balance, sync_user_points
            sync_user_points(user)
            balance = get_user_points_balance(user)
            threshold = getattr(settings, 'GREEN_POINTS_REDEMPTION_THRESHOLD', 100)
            discount_percent = Decimal(str(getattr(settings, 'GREEN_POINTS_DISCOUNT_PERCENT', 10)))

            if balance >= threshold:
                discount_amount = round(base_price * (discount_percent / Decimal('100.0')), 2)
                final_price = base_price - discount_amount
                data['total_price'] = final_price
                self._green_points_discount_data = {
                    'points_redeemed': threshold,
                    'original_price': base_price,
                    'discount_amount': discount_amount,
                    'discount_percent': discount_percent,
                    'final_price': final_price,
                }
            else:
                self._green_points_discount_data = None
        else:
            self._green_points_discount_data = None

        return data

    def _tiene_rol_disabled(self):
        """El usuario tiene el rol 'disabled' (credencial verificada por un admin)."""
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        return bool(user and user.is_authenticated and user.has_role(User.Role.DISABLED))

    def create(self, validated_data):
        from django.utils import timezone
        from apps.reservations.models import SpaceLock
        user = self.context['request'].user
        validated_data['user'] = user

        lock_id = validated_data.pop('lock_id', None)
        session_id = validated_data.pop('session_id', None)

        # Metodo y estado de pago
        payment_method = validated_data.get('payment_method') or 'Mercado Pago'
        validated_data['payment_method'] = payment_method

        # Si se abono online en el checkout, el pago se marca pagado y reserva confirmada
        payment_status = validated_data.get('payment_status') or 'pending'
        validated_data['payment_status'] = payment_status

        if validated_data.get('status'):
            pass
        elif payment_status == 'paid' or payment_method == 'Efectivo':
            validated_data['status'] = Reservation.Status.CONFIRMED
        else:
            validated_data['status'] = Reservation.Status.PENDING

        if not validated_data.get('payment_expires_at'):
            validated_data['payment_expires_at'] = timezone.now() + timedelta(minutes=15)

        reservation = super().create(validated_data)

        # Si correspondía descuento por Green Points, registrar el descuento y debitar los 100 puntos
        disc_data = getattr(self, '_green_points_discount_data', None)
        if disc_data:
            from apps.green_points.models import GreenPointsDiscount, GreenPointLedger
            GreenPointsDiscount.objects.create(
                reservation=reservation,
                user=user,
                points_redeemed=disc_data['points_redeemed'],
                original_price=disc_data['original_price'],
                discount_amount=disc_data['discount_amount'],
                discount_percent=disc_data['discount_percent'],
                final_price=disc_data['final_price']
            )
            GreenPointLedger.objects.create(
                user=user,
                reservation=reservation,
                points=-disc_data['points_redeemed'],
                transaction_type=GreenPointLedger.TransactionType.REDEEMED,
                description=f"Descuento automático del {disc_data['discount_percent']}% en reserva {reservation.booking_code}"
            )

        # Si habia un bloqueo temporal, convertirlo y marcar plaza como reservada
        if lock_id:
            try:
                lock = SpaceLock.objects.get(id=lock_id)
                lock.status = SpaceLock.Status.CONVERTED
                lock.save(update_fields=['status', 'updated_at'])
            except SpaceLock.DoesNotExist:
                pass

        if reservation.space:
            reservation.space.status = ParkingSpace.Status.RESERVED
            reservation.space.save(update_fields=['status'])

        return reservation
