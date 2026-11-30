from datetime import date, time, timedelta, datetime
import random
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from apps.parking.models import Parking, ParkingSpace, ParkingFavorite
from apps.reservations.models import Reservation, generate_booking_code
from django.utils import timezone
from apps.reviews.models import Review, recalcular_rating

User = get_user_model()


# Garajes con plazas para motos y bicis: (cantidad de motos, cantidad de bicis).
TWO_WHEEL_PARKINGS = {
    'PARKIA Obelisco & Corrientes': (4, 4),
    'Estacionamiento Palermo Soho Hub': (4, 4),
    'PARKIA Puerto Madero Dock 4': (4, 0),
    'EcoPark Recoleta Village': (2, 4),
    'PARKIA Congreso': (4, 4),
}

# Garajes nuevos que todavía no tienen reseñas: no se les siembran reservas pasadas ni reseñas
# (la tarjeta muestra "Sin reseñas aún").
NO_REVIEWS = {'Caballito Parking Center'}


class Command(BaseCommand):
    help = 'Puebla la base de datos con datos realistas para PARKIA (Estacionamientos, Plazas, Usuarios, Reservas y Reseñas)'

    def handle(self, *args, **options):
        self.stdout.write(self.style.WARNING('Iniciando seed de datos para PARKIA...'))

        # 1. Crear usuarios de prueba
        driver_user, _ = User.objects.get_or_create(
            email='conductor@parkia.com',
            defaults={
                'first_name': 'Carlos',
                'last_name': 'Méndez',
                'phone': '+54 9 11 4488-2211',
                'avatar_url': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
            }
        )
        driver_user.set_password('parkia123')
        driver_user.save()
        driver_user.set_main_role(User.Role.DRIVER)

        admin_user, _ = User.objects.get_or_create(
            email='admin@parkia.com',
            defaults={
                'first_name': 'Valentina',
                'last_name': 'Rossi',
                'is_staff': True,
                'is_superuser': True,
                'phone': '+54 9 11 8899-7733',
                'avatar_url': 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
            }
        )
        admin_user.set_password('parkia123')
        admin_user.save()
        admin_user.set_main_role(User.Role.ADMIN)

        user_lucia, _ = User.objects.get_or_create(
            email='lucia.gomez@gmail.com',
            defaults={'first_name': 'Lucía', 'last_name': 'Gómez', 'phone': '+54 9 11 9911-3322'}
        )
        user_lucia.set_password('parkia123')
        user_lucia.save()
        user_lucia.set_main_role(User.Role.DRIVER)

        user_martin, _ = User.objects.get_or_create(
            email='martin.suarez@gmail.com',
            defaults={'first_name': 'Martín', 'last_name': 'Suárez', 'phone': '+54 9 11 7722-1144'}
        )
        user_martin.set_password('parkia123')
        user_martin.save()
        user_martin.set_main_role(User.Role.DRIVER)

        # Conductora con credencial CUD verificada (puede reservar plazas accesibles)
        user_valeria, _ = User.objects.get_or_create(
            email='valeria.discapacidad@parkia.com',
            defaults={
                'first_name': 'Valeria',
                'last_name': 'López',
                'phone': '+5491122334455',
                'cud_number': '04-38912456-7',
                'cud_verified': True,
                'cud_expiration': date(2028, 12, 31),
            }
        )
        user_valeria.set_password('parkia123')
        user_valeria.save()
        user_valeria.set_main_role(User.Role.DRIVER)
        user_valeria.add_role(User.Role.DISABLED)

        extra_drivers = []
        for email, first, last in [
            ('sofia.ramirez@gmail.com', 'Sofía', 'Ramírez'),
            ('diego.fernandez@gmail.com', 'Diego', 'Fernández'),
            ('martina.lopez@gmail.com', 'Martina', 'López'),
            ('joaquin.perez@gmail.com', 'Joaquín', 'Pérez'),
            ('camila.torres@gmail.com', 'Camila', 'Torres'),
        ]:
            u, created = User.objects.get_or_create(email=email, defaults={'first_name': first, 'last_name': last})
            if created:
                u.set_password('parkia123')
                u.save()
            u.set_main_role(User.Role.DRIVER)
            extra_drivers.append(u)

        self.stdout.write(self.style.SUCCESS('✓ Usuarios creados (conductor@parkia.com, admin@parkia.com, valeria.discapacidad@parkia.com / pass: parkia123)'))

        # 2. Datos de Estacionamientos (Buenos Aires)
        parkings_data = [
            {
                'name': 'PARKIA Obelisco & Corrientes',
                'address': 'Av. Corrientes 1045, San Nicolás',
                'city': 'Buenos Aires',
                'latitude': -34.6037,
                'longitude': -58.3816,
                'description': 'Estacionamiento premium subterráneo ubicado a 50 metros del Obelisco y teatros de calle Corrientes. Cuenta con vigilancia 24hs, circuito cerrado de TV y plazas extra anchas.',
                'phone': '+54 11 4322-9090',
                'price_per_hour': 4800.00,
                'price_per_day': 26000.00,
                'opening_time': '00:00:00',
                'closing_time': '23:59:59',
                'is_24_hours': True,
                'capacity': 35,
                'rating': 4.9,
                'reviews_count': 128,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': True,
                'has_disabled_access': True,
                'has_car_wash': True,
                'has_valet': True,
                'image_url': 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800&auto=format&fit=crop&q=80',
                    'https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'Estacionamiento Palermo Soho Hub',
                'address': 'Honduras 4820, Palermo',
                'city': 'Buenos Aires',
                'latitude': -34.5885,
                'longitude': -58.4283,
                'description': 'Ubicado en el epicentro gastronómico y de diseño de Palermo Soho. Fácil acceso, garita de seguridad, cámaras HD y cargadores rápidos para vehículos eléctricos.',
                'phone': '+54 11 4833-1122',
                'price_per_hour': 4500.00,
                'price_per_day': 25000.00,
                'opening_time': '07:00:00',
                'closing_time': '02:00:00',
                'is_24_hours': False,
                'capacity': 28,
                'rating': 4.8,
                'reviews_count': 94,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': True,
                'has_disabled_access': True,
                'has_car_wash': False,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'Garage Plaza San Martín & Retiro',
                'address': 'Florida 980, Retiro',
                'city': 'Buenos Aires',
                'latitude': -34.5960,
                'longitude': -58.3755,
                'description': 'Ideal para personas de negocios y turistas. Conexión rápida con estación Retiro y Plaza San Martín. Plazas techadas y monitoreo permanente.',
                'phone': '+54 11 4311-6677',
                'price_per_hour': 4200.00,
                'price_per_day': 23000.00,
                'opening_time': '06:30:00',
                'closing_time': '23:30:00',
                'is_24_hours': False,
                'capacity': 30,
                'rating': 4.7,
                'reviews_count': 82,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': False,
                'has_disabled_access': True,
                'has_car_wash': True,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'PARKIA Puerto Madero Dock 4',
                'address': 'Juana Manso 850, Puerto Madero',
                'city': 'Buenos Aires',
                'latitude': -34.6055,
                'longitude': -58.3628,
                'description': 'Estacionamiento moderno de alta categoría con acceso automatizado por matrícula. A pasos de los mejores restaurantes y torres corporativas de Puerto Madero.',
                'phone': '+54 11 4515-3344',
                'price_per_hour': 5600.00,
                'price_per_day': 32000.00,
                'opening_time': '00:00:00',
                'closing_time': '23:59:59',
                'is_24_hours': True,
                'capacity': 40,
                'rating': 4.9,
                'reviews_count': 160,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': True,
                'has_disabled_access': True,
                'has_car_wash': True,
                'has_valet': True,
                'image_url': 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'EcoPark Recoleta Village',
                'address': 'Vicente López 2050, Recoleta',
                'city': 'Buenos Aires',
                'latitude': -34.5878,
                'longitude': -58.3920,
                'description': 'Playa techada frente al Cementerio de la Recoleta, Plaza Francia y cines. Estructura moderna, señalización digital de plazas y atención personalizada.',
                'phone': '+54 11 4801-4455',
                'price_per_hour': 4800.00,
                'price_per_day': 27000.00,
                'opening_time': '07:00:00',
                'closing_time': '01:00:00',
                'is_24_hours': False,
                'capacity': 25,
                'rating': 4.8,
                'reviews_count': 110,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': False,
                'has_disabled_access': True,
                'has_car_wash': False,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'Central Belgrano & Juramento',
                'address': 'Av. Cabildo 2140, Belgrano',
                'city': 'Buenos Aires',
                'latitude': -34.5614,
                'longitude': -58.4568,
                'description': 'En pleno centro comercial de Belgrano, junto a estación Juramento del subte D. Entrada amplia apta para camionetas y SUV.',
                'phone': '+54 11 4782-9900',
                'price_per_hour': 4200.00,
                'price_per_day': 24000.00,
                'opening_time': '07:00:00',
                'closing_time': '23:00:00',
                'is_24_hours': False,
                'capacity': 30,
                'rating': 4.6,
                'reviews_count': 76,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': False,
                'has_disabled_access': True,
                'has_car_wash': True,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'San Telmo Colonial Parking',
                'address': 'Defensa 840, San Telmo',
                'city': 'Buenos Aires',
                'latitude': -34.6186,
                'longitude': -58.3712,
                'description': 'Excelente opción para visitar la feria de San Telmo y Plaza Dorrego. Tarifas promocionales por estadía y personal de asistencia permanente.',
                'phone': '+54 11 4361-5544',
                'price_per_hour': 3600.00,
                'price_per_day': 20000.00,
                'opening_time': '08:00:00',
                'closing_time': '22:00:00',
                'is_24_hours': False,
                'capacity': 20,
                'rating': 4.5,
                'reviews_count': 64,
                'is_covered': False,
                'has_security': True,
                'has_ev_charging': False,
                'has_disabled_access': False,
                'has_car_wash': False,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'Tribunales Express Garage',
                'address': 'Lavalle 1320, San Nicolás',
                'city': 'Buenos Aires',
                'latitude': -34.6025,
                'longitude': -58.3862,
                'description': 'Zona Tribunales y Teatro Colón. Rápida entrada y salida, sistema de cobro digital y cámaras de lectura de placas.',
                'phone': '+54 11 4371-2288',
                'price_per_hour': 4500.00,
                'price_per_day': 25000.00,
                'opening_time': '06:00:00',
                'closing_time': '22:00:00',
                'is_24_hours': False,
                'capacity': 26,
                'rating': 4.7,
                'reviews_count': 88,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': False,
                'has_disabled_access': True,
                'has_car_wash': False,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1508873696983-2df570464756?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1508873696983-2df570464756?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'PARKIA Villa Crespo Outlet',
                'address': 'Aguirre 750, Villa Crespo',
                'city': 'Buenos Aires',
                'latitude': -34.5956,
                'longitude': -58.4374,
                'description': 'Playa cómoda ubicada en la zona de outlets de indumentaria y café de especialidad. Tarifas económicas y espacios de fácil maniobra.',
                'phone': '+54 11 4774-8833',
                'price_per_hour': 3400.00,
                'price_per_day': 19000.00,
                'opening_time': '08:00:00',
                'closing_time': '21:00:00',
                'is_24_hours': False,
                'capacity': 22,
                'rating': 4.6,
                'reviews_count': 50,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': False,
                'has_disabled_access': True,
                'has_car_wash': True,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1526628953301-3e589a6a8b74?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1526628953301-3e589a6a8b74?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'Colegiales Plaza Garage',
                'address': 'Federico Lacroze 2890, Colegiales',
                'city': 'Buenos Aires',
                'latitude': -34.5768,
                'longitude': -58.4489,
                'description': 'Estacionamiento 24hs en Colegiales, cerca de productoras y polo gastronómico de Av. Álvarez Thomas y Lacroze. Cobertura total y cámaras 4K.',
                'phone': '+54 11 4552-7711',
                'price_per_hour': 3800.00,
                'price_per_day': 21000.00,
                'opening_time': '00:00:00',
                'closing_time': '23:59:59',
                'is_24_hours': True,
                'capacity': 24,
                'rating': 4.7,
                'reviews_count': 42,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': True,
                'has_disabled_access': True,
                'has_car_wash': False,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'PARKIA Congreso',
                'address': 'Hipólito Yrigoyen 1750, Congreso',
                'city': 'Buenos Aires',
                'latitude': -34.6094,
                'longitude': -58.3917,
                'description': 'Estacionamiento cubierto frente a la Plaza del Congreso, a pasos de Av. Callao y Av. de Mayo. Ideal para trámites, teatros de Av. Corrientes y la zona de Tribunales. Plazas accesibles junto al ascensor.',
                'phone': '+54 11 4371-5520',
                'price_per_hour': 3900.00,
                'price_per_day': 22000.00,
                'opening_time': '07:00:00',
                'closing_time': '23:00:00',
                'is_24_hours': False,
                'capacity': 28,
                'is_covered': True,
                'has_security': True,
                'has_ev_charging': False,
                'has_disabled_access': True,
                'has_car_wash': False,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80'
                ]
            },
            {
                'name': 'Caballito Parking Center',
                'address': 'Riglos 336, Caballito',
                'city': 'Buenos Aires',
                'latitude': -34.62219,
                'longitude': -58.43644,
                'description': 'Estacionamiento techado en Caballito, abierto las 24 horas, con plaza accesible para personas con discapacidad.',
                'phone': '011 3506-9772',
                'price_per_hour': 3900.00,
                'price_per_day': 22000.00,
                'opening_time': '00:00:00',
                'closing_time': '23:59:59',
                'is_24_hours': True,
                'capacity': 12,
                'is_covered': True,
                'has_security': False,
                'has_ev_charging': False,
                'has_disabled_access': True,
                'has_car_wash': False,
                'has_valet': False,
                'image_url': 'https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?w=800&auto=format&fit=crop&q=80',
                'gallery': [
                    'https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?w=800&auto=format&fit=crop&q=80'
                ]
            }
        ]

        # Las calificaciones ya no son números fijos: salen de las reseñas reales (paso 5).
        for p_data in parkings_data:
            p_data.pop('rating', None)
            p_data.pop('reviews_count', None)

        # Nombres de marca en mayúsculas: se renombran los garages que ya existían.
        for old_name, new_name in {'Parkia Obelisco & Corrientes': 'PARKIA Obelisco & Corrientes', 'Parkia Puerto Madero Dock 4': 'PARKIA Puerto Madero Dock 4', 'Parkia Villa Crespo Outlet': 'PARKIA Villa Crespo Outlet'}.items():
            if not Parking.objects.filter(name=new_name).exists():
                Parking.objects.filter(name=old_name).update(name=new_name)

        created_parkings = []
        for p_data in parkings_data:
            parking, created = Parking.objects.update_or_create(
                name=p_data['name'],
                defaults=p_data
            )
            created_parkings.append(parking)

            # Generar espacios de estacionamiento (A01 a A10, B01 a B10)
            existing_codes = set(parking.spaces.values_list('code', flat=True))
            spaces_to_create = []
            
            num_spaces = min(parking.capacity, 20)
            for i in range(1, num_spaces + 1):
                sector = 'A' if i <= 10 else 'B'
                num = i if i <= 10 else i - 10
                code = f"{sector}{num:02d}"
                
                if code not in existing_codes:
                    space_type = ParkingSpace.SpaceType.STANDARD
                    if code == 'A01' and parking.has_disabled_access:
                        space_type = ParkingSpace.SpaceType.DISABLED
                    elif code == 'A02' and parking.has_ev_charging:
                        space_type = ParkingSpace.SpaceType.EV
                    elif code in ['B09', 'B10']:
                        space_type = ParkingSpace.SpaceType.LARGE

                    # Random status
                    status_choice = random.choice([
                        ParkingSpace.Status.AVAILABLE,
                        ParkingSpace.Status.AVAILABLE,
                        ParkingSpace.Status.AVAILABLE,
                        ParkingSpace.Status.OCCUPIED,
                        ParkingSpace.Status.RESERVED
                    ])

                    spaces_to_create.append(ParkingSpace(
                        parking=parking,
                        code=code,
                        floor='Planta Baja' if sector == 'A' else 'Primer Piso',
                        space_type=space_type,
                        status=status_choice
                    ))

            if spaces_to_create:
                ParkingSpace.objects.bulk_create(spaces_to_create)

            # Plazas de moto (M01-M04) y bici (BI01-BI04) en algunos garajes, con su precio por hora.
            if parking.name in TWO_WHEEL_PARKINGS:
                moto, bike = TWO_WHEEL_PARKINGS[parking.name]
                price = float(parking.price_per_hour)
                parking.price_per_hour_moto = round(price * 0.5, -2) if moto else None
                parking.price_per_hour_bike = round(price * 0.15, -1) if bike else None
                parking.save(update_fields=['price_per_hour_moto', 'price_per_hour_bike'])
                extra = []
                for kind, prefix, n in (('moto', 'M', moto), ('bike', 'BI', bike)):
                    for i in range(1, n + 1):
                        code = f"{prefix}{i:02d}"
                        if code not in existing_codes:
                            extra.append(ParkingSpace(parking=parking, code=code, floor='Planta Baja', space_type=kind,
                                                      status=ParkingSpace.Status.AVAILABLE))
                if extra:
                    ParkingSpace.objects.bulk_create(extra)

        self.stdout.write(self.style.SUCCESS(f'✓ {len(created_parkings)} Estacionamientos creados con sus espacios'))

        # 3. Favoritos para el conductor
        if len(created_parkings) >= 3:
            ParkingFavorite.objects.get_or_create(user=driver_user, parking=created_parkings[0])
            ParkingFavorite.objects.get_or_create(user=driver_user, parking=created_parkings[1])
            ParkingFavorite.objects.get_or_create(user=driver_user, parking=created_parkings[3])

        # 4. Reservas de prueba (Pasadas, Hoy y Futuras)
        today = date.today()
        sample_parkings = created_parkings[:4]

        # Reserva Activa / Próxima para el Conductor
        p1 = sample_parkings[0]
        space_p1 = p1.spaces.filter(status=ParkingSpace.Status.AVAILABLE).first() or p1.spaces.first()
        Reservation.objects.get_or_create(
            booking_code='PK-892401',
            defaults={
                'user': driver_user,
                'parking': p1,
                'space': space_p1,
                'vehicle_plate': 'AF 342 KL',
                'vehicle_model': 'Volkswagen Golf TSI',
                'date': today + timedelta(days=1),
                'start_time': time(14, 0),
                'end_time': time(18, 30),
                'total_hours': 4.5,
                'total_price': float(p1.price_per_hour) * 4.5,
                'status': Reservation.Status.CONFIRMED
            }
        )

        # Reserva de Hoy
        p2 = sample_parkings[1]
        space_p2 = p2.spaces.filter(status=ParkingSpace.Status.AVAILABLE).first() or p2.spaces.first()
        Reservation.objects.get_or_create(
            booking_code='PK-774912',
            defaults={
                'user': driver_user,
                'parking': p2,
                'space': space_p2,
                'vehicle_plate': 'AF 342 KL',
                'vehicle_model': 'Volkswagen Golf TSI',
                'date': today,
                'start_time': time(19, 0),
                'end_time': time(22, 0),
                'total_hours': 3.0,
                'total_price': float(p2.price_per_hour) * 3.0,
                'status': Reservation.Status.CONFIRMED
            }
        )

        # Reservas pasadas para gráficos y estadísticas.
        # Las finalizadas tienen check-in y check-out: así quedan validadas y suman Green Points.
        # El conductor demo tiene su propio historial (más abajo) para que su progreso se vea claro.
        random.seed(2026)
        past_dates = [today - timedelta(days=i) for i in range(1, 8)]
        others_pool = [user_lucia, user_martin, *extra_drivers]
        tz = timezone.get_current_timezone()

        def at(d, t, minutes=0):
            return timezone.make_aware(datetime.combine(d, t), tz) + timedelta(minutes=minutes)

        def validate(res):
            """Marca ingreso y salida de una reserva finalizada (como si el operador escaneó el QR)."""
            res.check_in_time = at(res.date, res.start_time, random.randint(0, 9))
            res.check_out_time = at(res.date, res.end_time, -random.randint(0, 9))

        with_history = [p for p in created_parkings if p.name not in NO_REVIEWS]
        for p in with_history:
            # Ya sembrado en una corrida anterior: no se duplica.
            if Reservation.objects.filter(parking=p, date__lt=today, vehicle_model='Toyota Corolla').count() >= 5:
                continue
            for d in past_dates:
                for _ in range(random.randint(1, 3)):
                    u = random.choice(others_pool)
                    sp = p.spaces.order_by('?').first()
                    start_h = random.choice([9, 11, 14, 16, 18])
                    dur = random.choice([1.5, 2.0, 3.0, 4.0])
                    end_h = int(start_h + dur)
                    end_m = 30 if dur % 1 != 0 else 0
                    price = round(dur * float(p.price_per_hour), 2)
                    status_c = random.choice([Reservation.Status.COMPLETED, Reservation.Status.COMPLETED, Reservation.Status.CANCELLED])
                    res = Reservation(
                        booking_code=generate_booking_code(),
                        user=u,
                        parking=p,
                        space=sp,
                        vehicle_plate=f"AE {random.randint(100, 999)} ZW",
                        vehicle_model="Toyota Corolla",
                        date=d,
                        start_time=time(start_h, 0),
                        end_time=time(end_h, end_m),
                        total_hours=dur,
                        total_price=price,
                        status=status_c,
                        payment_status='paid' if status_c == Reservation.Status.COMPLETED else 'refunded',
                        cancellation_reason="Cambio de itinerario" if status_c == Reservation.Status.CANCELLED else ""
                    )
                    if status_c == Reservation.Status.COMPLETED:
                        validate(res)
                    res.save()

        # Historial del conductor demo: 7 reservas finalizadas y validadas (70 Green Points),
        # así se ve el progreso hacia el 10% OFF y le faltan 30 puntos.
        demo_seeded = Reservation.objects.filter(user=driver_user, vehicle_model='Toyota Corolla', status=Reservation.Status.COMPLETED).order_by('-date', '-start_time')
        # Bases viejas: el conductor tenía muchas más; las que sobran pasan a otros conductores de prueba.
        for res in demo_seeded[7:]:
            res.user = random.choice(others_pool)
            res.save(update_fields=['user'])
        missing = 7 - min(7, demo_seeded.count())
        for i in range(missing):
            p = with_history[i % len(with_history)]
            d = today - timedelta(days=2 + i * 2)
            res = Reservation(
                booking_code=generate_booking_code(),
                user=driver_user,
                parking=p,
                space=p.spaces.exclude(space_type__in=('moto', 'bike')).order_by('?').first(),
                vehicle_plate='AF 342 KL',
                vehicle_model='Toyota Corolla',
                date=d,
                start_time=time(10, 0),
                end_time=time(12, 0),
                total_hours=2,
                total_price=round(2 * float(p.price_per_hour), 2),
                status=Reservation.Status.COMPLETED,
                payment_status='paid',
            )
            validate(res)
            res.save()

        # Bases viejas: reservas finalizadas sin check-in (antes "Finalizar" no lo registraba).
        for res in Reservation.objects.filter(status=Reservation.Status.COMPLETED, check_in_time__isnull=True, vehicle_model='Toyota Corolla'):
            validate(res)
            res.save(update_fields=['check_in_time', 'check_out_time'])

        # 5. Reseñas reales: solo de conductores que completaron una reserva en ese garage.
        COMMENTS = {
            5: [
                'Reservé antes de salir y cuando llegué la plaza estaba esperándome. Cero vueltas a la manzana.',
                'El QR en la entrada funcionó al instante. Súper rápido el acceso.',
                'Impecable: limpio, bien iluminado y el personal muy amable.',
                'La mejor ubicación para ir al teatro. Volvería sin dudarlo.',
                'Plazas amplias y fáciles de maniobrar. Muy cómodo para autos grandes.',
                'Excelente seguridad, se nota el monitoreo con cámaras. Me fui sin preocupaciones.',
            ],
            4: [
                'Muy buen lugar, solo la rampa es un poco angosta.',
                'Todo bien con la reserva. A la salida hubo que esperar unos minutos.',
                'Buena relación precio-calidad para la zona.',
                'Cómodo y seguro. La señalización interna podría ser más clara.',
            ],
            3: [
                'Cumple, aunque en hora pico la entrada se demora un poco.',
                'Correcto, pero el precio por hora es algo alto para la zona.',
            ],
        }
        specific = {
            'PARKIA Obelisco & Corrientes': 'La mejor ubicación para ir al teatro sobre Corrientes. Súper rápido el acceso.',
            'Estacionamiento Palermo Soho Hub': 'Pude cargar mi auto eléctrico sin problemas mientras almorzaba en Palermo.',
            'PARKIA Puerto Madero Dock 4': 'Impecable estacionamiento en Puerto Madero. Plazas amplias y muy cómodo.',
            'EcoPark Recoleta Village': 'Me encantó que sea eco: lavado sin agua y cargadores. Muy recomendable.',
            'PARKIA Congreso': 'Ideal para trámites en el centro. Llegué directo y salí en dos minutos.',
        }
        for p in with_history:
            authors = list(
                User.objects.filter(reservations__parking=p, reservations__status=Reservation.Status.COMPLETED).distinct()
            )
            # Si el garage todavía no tiene suficientes reservas finalizadas, se crean algunas validadas.
            pool = [u for u in [user_lucia, user_martin, *extra_drivers] if u not in authors]
            while len(authors) < 3 and pool:
                u = pool.pop(0)
                d = today - timedelta(days=random.randint(8, 30))
                res = Reservation(
                    booking_code=generate_booking_code(), user=u, parking=p, space=p.spaces.exclude(space_type__in=('moto', 'bike')).order_by('?').first(),
                    vehicle_plate=f"AD {random.randint(100, 999)} QK", vehicle_model='Toyota Corolla', date=d,
                    start_time=time(15, 0), end_time=time(17, 0), total_hours=2,
                    total_price=round(2 * float(p.price_per_hour), 2), status=Reservation.Status.COMPLETED, payment_status='paid',
                )
                validate(res)
                res.save()
                authors.append(u)
            random.shuffle(authors)
            for i, u in enumerate(authors[:8]):
                rating = random.choice([5, 5, 5, 4, 4, 3]) if i else 5
                comment = specific.get(p.name) if (i == 0 and p.name in specific) else random.choice(COMMENTS[rating])
                review, created = Review.objects.get_or_create(user=u, parking=p, defaults={'rating': rating, 'comment': comment})
                if created:
                    Review.objects.filter(pk=review.pk).update(created_at=timezone.now() - timedelta(days=random.randint(1, 45), hours=random.randint(0, 23)))

        # Reseñas viejas de quienes nunca completaron una reserva en ese garage: se borran.
        for r in Review.objects.select_related('user', 'parking'):
            if not Reservation.objects.filter(user=r.user, parking=r.parking, status=Reservation.Status.COMPLETED).exists():
                r.delete()

        # Calificación de cada tarjeta = promedio real de sus reseñas.
        for p in Parking.objects.all():
            recalcular_rating(p)

        # Green Points de cada conductor según sus reservas validadas.
        from apps.green_points.services import sync_user_points
        for u in User.objects.filter(roles__code=User.Role.DRIVER).distinct():
            sync_user_points(u)

        self.stdout.write(self.style.SUCCESS('✓ Reservas de ejemplo, reseñas y Green Points creados con éxito.'))
        self.stdout.write(self.style.SUCCESS('🎉 SEED COMPLETADO SATISFACTORIAMENTE PARA PARKIA.'))
