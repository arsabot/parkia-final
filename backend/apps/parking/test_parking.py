from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework import status
from apps.users.models import User
from apps.parking.models import Parking, ParkingSpace, ParkingFavorite


class ParkingTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            email='admin_p_test@test.com',
            password='password123',
            first_name='Admin',
            last_name='Test',
            role=User.Role.ADMIN
        )
        self.driver = User.objects.create_user(
            email='driver_p_test@test.com',
            password='password123',
            first_name='Driver',
            last_name='Test',
            role=User.Role.DRIVER
        )
        self.parking = Parking.objects.create(
            name='Estacionamiento Centro Test',
            address='Av. Santa Fe 1234',
            city='Buenos Aires',
            latitude=-34.5900,
            longitude=-58.3900,
            price_per_hour=1500.00,
            opening_time='08:00:00',
            closing_time='22:00:00',
            capacity=10,
            is_active=True,
            is_covered=True,
            has_security=True
        )
        self.space1 = ParkingSpace.objects.create(
            parking=self.parking,
            code='A01',
            status=ParkingSpace.Status.AVAILABLE
        )

    def test_list_parkings_public(self):
        response = self.client.get('/api/parking/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['name'], 'Estacionamiento Centro Test')

    def test_filter_parking_by_price(self):
        res1 = self.client.get('/api/parking/?max_price=2000')
        self.assertEqual(len(res1.data), 1)

        res2 = self.client.get('/api/parking/?max_price=1000')
        self.assertEqual(len(res2.data), 0)

    def test_toggle_favorite(self):
        self.client.force_authenticate(user=self.driver)
        res1 = self.client.post(f'/api/parking/{self.parking.id}/toggle_favorite/')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertTrue(res1.data['is_favorite'])
        self.assertTrue(ParkingFavorite.objects.filter(user=self.driver, parking=self.parking).exists())

        res2 = self.client.post(f'/api/parking/{self.parking.id}/toggle_favorite/')
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertFalse(res2.data['is_favorite'])
        self.assertFalse(ParkingFavorite.objects.filter(user=self.driver, parking=self.parking).exists())

    def test_admin_create_parking(self):
        self.client.force_authenticate(user=self.admin)
        payload = {
            'name': 'Nuevo Parking Admin',
            'address': 'Calle Falsa 123',
            'city': 'Buenos Aires',
            'latitude': -34.6000,
            'longitude': -58.4000,
            'price_per_hour': '2000.00',
            'opening_time': '07:00:00',
            'closing_time': '23:00:00',
            'capacity': 15,
            'is_active': True
        }
        res = self.client.post('/api/parking/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

    def test_driver_cannot_create_parking(self):
        self.client.force_authenticate(user=self.driver)
        payload = {
            'name': 'Parking No Permitido',
            'address': 'Calle 123',
            'city': 'Buenos Aires',
            'latitude': -34.6000,
            'longitude': -58.4000,
            'price_per_hour': '2000.00',
            'capacity': 15
        }
        res = self.client.post('/api/parking/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)


class SpaceTypeTests(TestCase):
    """El admin o el dueño pueden marcar una plaza como accesible; un conductor no."""

    def setUp(self):
        from rest_framework.test import APIClient
        from apps.users.models import User
        self.client = APIClient()
        self.owner = User.objects.create_user(email='dueno_t@test.com', password='x12345678', first_name='D', last_name='T', role=User.Role.OWNER)
        self.other_owner = User.objects.create_user(email='otro_t@test.com', password='x12345678', first_name='O', last_name='T', role=User.Role.OWNER)
        self.driver = User.objects.create_user(email='cond_t@test.com', password='x12345678', first_name='C', last_name='T', role=User.Role.DRIVER)
        self.parking = Parking.objects.create(
            name='Garaje Tipo', address='Calle 1', city='CABA', latitude=-34.6, longitude=-58.4,
            price_per_hour=1000, opening_time='08:00', closing_time='22:00', capacity=2, is_active=True, owner=self.owner
        )
        self.space = ParkingSpace.objects.create(parking=self.parking, code='A01')
        self.url = f'/api/parking/spaces/{self.space.id}/set_type/'

    def test_dueno_marca_plaza_accesible(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.patch(self.url, {'space_type': 'disabled'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.space.refresh_from_db()
        self.assertEqual(self.space.space_type, ParkingSpace.SpaceType.DISABLED)

    def test_conductor_no_puede_cambiar_tipo(self):
        self.client.force_authenticate(user=self.driver)
        response = self.client.patch(self.url, {'space_type': 'disabled'}, format='json')
        self.assertEqual(response.status_code, 403)

    def test_otro_dueno_no_puede_cambiar_tipo(self):
        self.client.force_authenticate(user=self.other_owner)
        response = self.client.patch(self.url, {'space_type': 'disabled'}, format='json')
        self.assertIn(response.status_code, (403, 404))

    def test_tipo_invalido(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.patch(self.url, {'space_type': 'vip'}, format='json')
        self.assertEqual(response.status_code, 400)


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class SeedCaballitoTests(TestCase):
    """El seed agrega Caballito Parking Center sin reseñas ni calificación inventada."""

    def test_caballito_sin_resenas_y_con_plaza_accesible(self):
        from io import StringIO
        from django.core.management import call_command
        from apps.reviews.models import Review

        call_command('seed_data', stdout=StringIO())
        p = Parking.objects.get(name='Caballito Parking Center')
        self.assertEqual(p.address, 'Riglos 336, Caballito')
        self.assertAlmostEqual(p.latitude, -34.62219)
        self.assertAlmostEqual(p.longitude, -58.43644)
        self.assertTrue(p.is_24_hours)
        self.assertTrue(p.is_covered)
        self.assertTrue(p.has_disabled_access)
        self.assertEqual(float(p.price_per_hour), 3900)
        self.assertEqual(p.phone, '011 3506-9772')
        self.assertEqual(p.reviews_count, 0)
        self.assertFalse(Review.objects.filter(parking=p).exists())
        self.assertTrue(p.spaces.filter(space_type=ParkingSpace.SpaceType.DISABLED).exists())
        self.assertTrue(p.spaces.filter(space_type=ParkingSpace.SpaceType.STANDARD).exists())
