"""Vehículos: Mis vehículos, plazas de moto y bici con su precio, y filtro de búsqueda."""
from datetime import date, time, timedelta

from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.parking.models import Parking, ParkingSpace
from apps.users.models import User, Vehicle


class VehicleTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.driver = User.objects.create_user(email='veh_driver@test.com', password='password123', first_name='Ana', last_name='Ruiz', role=User.Role.DRIVER)
        self.client.force_authenticate(user=self.driver)
        self.parking = Parking.objects.create(
            name='Garage Mixto', address='Av. Corrientes 1000', city='Buenos Aires', latitude=-34.6, longitude=-58.38,
            price_per_hour=2000, price_per_hour_moto=1000, price_per_hour_bike=300,
            opening_time=time(8, 0), closing_time=time(22, 0), capacity=10, is_active=True,
        )
        self.car_space = ParkingSpace.objects.create(parking=self.parking, code='A01')
        self.moto_space = ParkingSpace.objects.create(parking=self.parking, code='M01', space_type=ParkingSpace.SpaceType.MOTO)
        self.bike_space = ParkingSpace.objects.create(parking=self.parking, code='BI01', space_type=ParkingSpace.SpaceType.BIKE)
        self.only_cars = Parking.objects.create(
            name='Solo Autos', address='Florida 100', city='Buenos Aires', latitude=-34.6, longitude=-58.37,
            price_per_hour=1500, opening_time=time(8, 0), closing_time=time(22, 0), capacity=5, is_active=True,
        )
        ParkingSpace.objects.create(parking=self.only_cars, code='A01')
        self.tomorrow = (date.today() + timedelta(days=1)).strftime('%Y-%m-%d')

    def booking(self, **extra):
        payload = {'parking': self.parking.id, 'date': self.tomorrow, 'start_time': '10:00', 'end_time': '12:00'}
        payload.update(extra)
        return self.client.post('/api/reservations/', payload, format='json')

    # ---- Mis vehículos ----
    def test_plate_required_except_bike(self):
        r = self.client.post('/api/auth/vehicles/', {'vehicle_type': 'car', 'model': 'Corolla', 'plate': ''}, format='json')
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        r = self.client.post('/api/auth/vehicles/', {'vehicle_type': 'bike', 'model': 'Mountain bike'}, format='json')
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)

    def test_plate_normalized_and_unique(self):
        r = self.client.post('/api/auth/vehicles/', {'vehicle_type': 'car', 'plate': ' ab 123  cd '}, format='json')
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data['plate'], 'AB 123 CD')
        r = self.client.post('/api/auth/vehicles/', {'vehicle_type': 'suv', 'plate': 'AB 123 CD'}, format='json')
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_single_default_vehicle(self):
        first = self.client.post('/api/auth/vehicles/', {'vehicle_type': 'car', 'plate': 'AA111AA'}, format='json').data
        self.assertTrue(first['is_default'])  # la respuesta ya lo muestra
        self.assertTrue(Vehicle.objects.get(pk=first['id']).is_default)
        second = self.client.post('/api/auth/vehicles/', {'vehicle_type': 'moto', 'plate': 'A123BCD', 'is_default': True}, format='json').data
        self.assertTrue(Vehicle.objects.get(pk=second['id']).is_default)
        self.assertFalse(Vehicle.objects.get(pk=first['id']).is_default)
        self.client.delete(f"/api/auth/vehicles/{second['id']}/")
        self.assertTrue(Vehicle.objects.get(pk=first['id']).is_default)

    def test_only_own_vehicles(self):
        other = User.objects.create_user(email='veh_other@test.com', password='password123', role=User.Role.DRIVER)
        Vehicle.objects.create(user=other, vehicle_type='car', plate='ZZ999ZZ')
        r = self.client.get('/api/auth/vehicles/')
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(len(r.data), 0)

    # ---- Reserva por tipo de vehículo ----
    def test_moto_pays_moto_price(self):
        r = self.booking(space=self.moto_space.id, vehicle_type='moto', vehicle_plate='A123BCD')
        self.assertEqual(r.status_code, status.HTTP_201_CREATED, r.data)
        self.assertEqual(float(r.data['reservation']['total_price']), 2000.0)  # 2 h x $1000
        self.assertEqual(r.data['reservation']['vehicle_type'], 'moto')

    def test_car_cannot_take_moto_space(self):
        r = self.booking(space=self.moto_space.id, vehicle_type='car', vehicle_plate='AB123CD')
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_bike_without_plate(self):
        r = self.booking(vehicle_type='bike', vehicle_plate='')
        self.assertEqual(r.status_code, status.HTTP_201_CREATED, r.data)
        self.assertEqual(r.data['reservation']['space'], self.bike_space.id)  # se autoasigna la plaza de bici
        self.assertEqual(float(r.data['reservation']['total_price']), 600.0)

    def test_car_needs_plate(self):
        r = self.booking(vehicle_type='car', vehicle_plate='')
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_car_auto_assign_skips_two_wheel_spaces(self):
        r = self.booking(vehicle_type='car', vehicle_plate='AB123CD')
        self.assertEqual(r.status_code, status.HTTP_201_CREATED, r.data)
        self.assertEqual(r.data['reservation']['space'], self.car_space.id)

    def test_availability_filters_by_vehicle(self):
        q = f'/api/reservations/check_availability/?parking_id={self.parking.id}&date={self.tomorrow}&start_time=10:00&end_time=12:00'
        moto = self.client.get(q + '&vehicle_type=moto').data
        self.assertEqual([s['code'] for s in moto['spaces']], ['M01'])
        self.assertEqual(moto['estimated_price'], 2000.0)
        car = self.client.get(q).data
        self.assertEqual([s['code'] for s in car['spaces']], ['A01'])

    def test_free_spots_count_only_cars(self):
        self.assertEqual(self.parking.available_spaces_count, 1)
        self.assertEqual(self.parking.available_moto_spaces, 1)
        self.assertEqual(self.parking.available_bike_spaces, 1)

    def test_search_filter_by_vehicle_type(self):
        r = self.client.get('/api/parking/?vehicle_type=bike')
        data = r.data['results'] if isinstance(r.data, dict) and 'results' in r.data else r.data
        names = [p['name'] for p in data]
        self.assertIn('Garage Mixto', names)
        self.assertNotIn('Solo Autos', names)
