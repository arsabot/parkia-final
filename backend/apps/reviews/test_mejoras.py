"""Tests de las mejoras: reseñas solo con reserva completada, Green Points al finalizar
desde el panel, campos protegidos de la reserva y métricas públicas de la landing."""
from datetime import date, time, timedelta
from decimal import Decimal

from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.green_points.services import get_user_points_balance
from apps.parking.models import Parking, ParkingSpace
from apps.reservations.models import Reservation
from apps.reviews.models import Review
from apps.users.models import User


class BaseMejoras(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.driver = User.objects.create_user(email='d@test.com', password='password123', first_name='Ana', last_name='Ruiz', role='driver')
        self.other = User.objects.create_user(email='o@test.com', password='password123', first_name='Leo', last_name='Paz', role='driver')
        self.owner = User.objects.create_user(email='own@test.com', password='password123', first_name='Due', last_name='Ño', role='owner')
        self.parking = Parking.objects.create(
            name='P1', address='Calle 1', latitude=-34.6, longitude=-58.4, price_per_hour=Decimal('1000'),
            opening_time=time(7, 0), closing_time=time(23, 0), owner=self.owner)
        self.space = ParkingSpace.objects.create(parking=self.parking, code='A01', floor='PB')

    def reservation(self, user, status_=Reservation.Status.CONFIRMED, days_ago=1):
        return Reservation.objects.create(
            user=user, parking=self.parking, space=self.space, vehicle_plate='AA123BB',
            date=date.today() - timedelta(days=days_ago), start_time=time(10, 0), end_time=time(12, 0),
            total_hours=2, total_price=Decimal('2000'), status=status_)


class ReviewEligibilityTests(BaseMejoras):
    def test_sin_reserva_completada_no_puede_resenar(self):
        self.client.force_authenticate(self.driver)
        resp = self.client.post('/api/reviews/', {'parking': self.parking.id, 'rating': 5, 'comment': 'Excelente lugar, muy seguro.'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Review.objects.exists())

    def test_con_reserva_completada_puede_resenar_y_actualiza_rating(self):
        self.reservation(self.driver, Reservation.Status.COMPLETED)
        self.client.force_authenticate(self.driver)
        resp = self.client.post('/api/reviews/', {'parking': self.parking.id, 'rating': 4, 'comment': 'Muy bueno, volvería.'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.data)
        self.assertNotIn('user_email', resp.data)
        self.parking.refresh_from_db()
        self.assertEqual(self.parking.reviews_count, 1)
        self.assertEqual(self.parking.rating, 4.0)

    def test_no_puede_resenar_dos_veces(self):
        self.reservation(self.driver, Reservation.Status.COMPLETED)
        self.client.force_authenticate(self.driver)
        body = {'parking': self.parking.id, 'rating': 5, 'comment': 'Excelente lugar, muy seguro.'}
        self.assertEqual(self.client.post('/api/reviews/', body, format='json').status_code, status.HTTP_201_CREATED)
        self.assertEqual(self.client.post('/api/reviews/', body, format='json').status_code, status.HTTP_400_BAD_REQUEST)

    def test_reserva_cancelada_no_habilita(self):
        self.reservation(self.driver, Reservation.Status.CANCELLED)
        self.client.force_authenticate(self.driver)
        resp = self.client.get(f'/api/reviews/eligibility/?parking_id={self.parking.id}')
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(resp.data['can_review'])

    def test_eligibility(self):
        self.reservation(self.driver, Reservation.Status.COMPLETED)
        self.client.force_authenticate(self.driver)
        resp = self.client.get(f'/api/reviews/eligibility/?parking_id={self.parking.id}')
        self.assertTrue(resp.data['can_review'])
        Review.objects.create(user=self.driver, parking=self.parking, rating=5, comment='Excelente lugar.')
        resp = self.client.get(f'/api/reviews/eligibility/?parking_id={self.parking.id}')
        self.assertFalse(resp.data['can_review'])
        self.assertEqual(resp.data['my_review']['rating'], 5)


class GreenPointsFinalizarTests(BaseMejoras):
    def test_finalizar_desde_el_panel_suma_puntos(self):
        res = self.reservation(self.driver)
        self.client.force_authenticate(self.owner)
        resp = self.client.patch(f'/api/reservations/{res.id}/change_status/', {'status': 'completed'}, format='json')
        self.assertEqual(resp.status_code, 200, resp.data)
        res.refresh_from_db()
        self.assertIsNotNone(res.check_in_time)
        self.assertIsNotNone(res.check_out_time)
        self.assertEqual(get_user_points_balance(self.driver), 10)

    def test_check_out_sin_check_in_suma_puntos(self):
        res = self.reservation(self.driver, days_ago=0)
        self.client.force_authenticate(self.owner)
        resp = self.client.post(f'/api/reservations/{res.id}/check_out/', {}, format='json')
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(get_user_points_balance(self.driver), 10)

    def test_resumen_se_actualiza_despues_de_finalizar(self):
        res = self.reservation(self.driver)
        self.client.force_authenticate(self.driver)
        self.assertEqual(self.client.get('/api/green-points/').data['balance'], 0)
        self.client.force_authenticate(self.owner)
        self.client.patch(f'/api/reservations/{res.id}/change_status/', {'status': 'completed'}, format='json')
        self.client.force_authenticate(self.driver)
        data = self.client.get('/api/green-points/').data
        self.assertEqual(data['balance'], 10)
        self.assertEqual(data['co2_saved_kg'], 1.0)
        self.assertEqual(data['km_saved'], 5.0)
        self.assertEqual(data['fuel_saved_l'], 0.5)

    def test_conductor_no_puede_marcar_su_check_in(self):
        res = self.reservation(self.driver)
        self.client.force_authenticate(self.driver)
        self.client.patch(f'/api/reservations/{res.id}/', {'check_in_time': '2026-01-01T10:00:00Z', 'status': 'completed'}, format='json')
        res.refresh_from_db()
        self.assertIsNone(res.check_in_time)
        self.assertEqual(res.status, Reservation.Status.CONFIRMED)
        self.assertEqual(self.client.get('/api/green-points/').data['balance'], 0)

    def test_pagar_confirma_reserva_pendiente(self):
        res = self.reservation(self.driver, Reservation.Status.PENDING, days_ago=-1)
        self.client.force_authenticate(self.driver)
        self.client.patch(f'/api/reservations/{res.id}/', {'payment_status': 'paid', 'payment_method': 'Mercado Pago'}, format='json')
        res.refresh_from_db()
        self.assertEqual(res.status, Reservation.Status.CONFIRMED)


class PublicStatsTests(BaseMejoras):
    def test_metricas_publicas(self):
        self.reservation(self.driver, Reservation.Status.COMPLETED)
        self.reservation(self.driver, Reservation.Status.COMPLETED, days_ago=2)
        resp = APIClient().get('/api/stats/public/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['completed_reservations'], 2)
        self.assertEqual(resp.data['registered_users'], 2)
        self.assertEqual(resp.data['percent_users_with_reservation'], 50)
        self.assertEqual(resp.data['km_avoided'], 10.0)
        self.assertEqual(resp.data['co2_avoided_kg'], 2.0)
        self.assertEqual(resp.data['fuel_avoided_l'], 1.0)
        self.assertEqual(resp.data['fuel_l_per_reservation'], 0.5)


class ComisionTests(BaseMejoras):
    """Comisión 20% / dueño 80% y Park for Good: 5% de la comisión, 2,5% por causa."""

    def test_panel_divide_20_80(self):
        self.reservation(self.driver, Reservation.Status.COMPLETED)  # $2000
        admin = User.objects.create_user(email='adm@test.com', password='password123', first_name='A', last_name='D', role='admin')
        admin.is_superuser = True
        admin.save()
        self.client.force_authenticate(admin)
        kpis = self.client.get('/api/admin/dashboard/').data['kpis']
        self.assertEqual(kpis['commission_rate_percentage'], 20)
        self.assertEqual(kpis['platform_commission'], 400.0)
        self.assertEqual(kpis['owner_net_revenue'], 1600.0)

    def test_causas_reciben_2_5_por_ciento_de_la_comision(self):
        from apps.green_points.services import calculate_causes_totals
        self.reservation(self.driver, Reservation.Status.COMPLETED)  # $2000 → comisión $400
        c = calculate_causes_totals()
        self.assertEqual(c['parkia_commission_percent'], 20)
        self.assertEqual(c['total_donated_environment'], 10.0)
        self.assertEqual(c['total_donated_inclusion'], 10.0)
        self.assertEqual(c['cause_share_percent'], 2.5)
