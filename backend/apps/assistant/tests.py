import json
from datetime import datetime, time, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from google.genai import types
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from apps.parking.models import Parking, ParkingSpace
from apps.reservations.models import Reservation

from .profile import build_verified_profile
from .tools import ToolContext, dispatch, search_parkings

User = get_user_model()

OBELISCO = (-34.6037, -58.3816)
URL = '/api/assistant/chat/'


# ---------------------------------------------------------------- fake Gemini

def call_response(*calls):
    return types.GenerateContentResponse(candidates=[types.Candidate(content=types.Content(
        role='model',
        parts=[types.Part(function_call=types.FunctionCall(name=n, args=a)) for n, a in calls],
    ))])


def text_response(text):
    return types.GenerateContentResponse(candidates=[types.Candidate(content=types.Content(
        role='model', parts=[types.Part(text=text)],
    ))])


class FakeModels:
    def __init__(self, script):
        self.script = list(script)
        self.calls = []

    def generate_content(self, model, contents, config):
        self.calls.append({'model': model, 'contents': list(contents), 'config': config})
        return self.script.pop(0)


class FakeClient:
    def __init__(self, script):
        self.models = FakeModels(script)


# ---------------------------------------------------------------- fixtures

def make_parking(name, lat, lng, price=4000, free=4, opening=time(0, 0), closing=time(23, 59, 59),
                 is_24=True, disabled_space=False, **extra):
    p = Parking.objects.create(
        name=name, address=f'{name} 123', latitude=lat, longitude=lng, price_per_hour=price,
        opening_time=opening, closing_time=closing, is_24_hours=is_24, capacity=10, rating=4.5, **extra,
    )
    n = 0
    if disabled_space:
        n += 1
        ParkingSpace.objects.create(parking=p, code=f'A{n:02d}', space_type=ParkingSpace.SpaceType.DISABLED)
    for _ in range(free):
        n += 1
        ParkingSpace.objects.create(parking=p, code=f'A{n:02d}')
    return p


def fixed_now(hour=10):
    tomorrow = timezone.localdate() + timedelta(days=1)
    return timezone.make_aware(datetime.combine(tomorrow, time(hour, 0)))


class AssistantTestBase(TestCase):
    def setUp(self):
        cache.clear()
        self.driver = User.objects.create_user(
            email='driver@test.com', password='x-Pass-12345', first_name='Carlos', last_name='M', role='driver')
        self.valeria = User.objects.create_user(
            email='valeria@test.com', password='x-Pass-12345', first_name='Valeria', last_name='L',
            role='driver', roles=['disabled'])
        self.client = APIClient()


# ---------------------------------------------------------------- endpoint

@override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test', GEMINI_THINKING_LEVEL='')
class AssistantEndpointTests(AssistantTestBase):
    def test_anonymous_gets_401(self):
        res = self.client.post(URL, {'messages': [{'role': 'user', 'text': 'hola'}]}, format='json')
        self.assertEqual(res.status_code, 401)

    @override_settings(GEMINI_API_KEY='')
    def test_without_key_returns_503(self):
        self.client.force_authenticate(self.driver)
        res = self.client.post(URL, {'messages': [{'role': 'user', 'text': 'hola'}]}, format='json')
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.data['code'], 'assistant_unavailable')

    def test_last_message_must_be_from_user(self):
        self.client.force_authenticate(self.driver)
        res = self.client.post(URL, {'messages': [{'role': 'assistant', 'text': 'hola'}]}, format='json')
        self.assertEqual(res.status_code, 400)

    def test_invalid_location_rejected(self):
        self.client.force_authenticate(self.driver)
        res = self.client.post(URL, {'messages': [{'role': 'user', 'text': 'hola'}],
                                     'location': {'lat': 200, 'lng': 0}}, format='json')
        self.assertEqual(res.status_code, 400)

    @override_settings(GEMINI_API_KEY='')
    def test_throttle(self):
        self.client.force_authenticate(self.driver)
        body = {'messages': [{'role': 'user', 'text': 'hola'}]}
        with mock.patch.dict(ScopedRateThrottle.THROTTLE_RATES, {'assistant': '2/hour'}):
            codes = [self.client.post(URL, body, format='json').status_code for _ in range(3)]
        self.assertEqual(codes, [503, 503, 429])

    def test_full_flow_cards_come_from_database(self):
        near = make_parking('Cerca', *OBELISCO, price=4800)
        tomorrow = (timezone.localdate() + timedelta(days=1)).isoformat()
        fake = FakeClient([
            call_response(('search_parkings', {'priority': 'urgent', 'arrival_in_minutes': 10, 'duration_hours': 2})),
            call_response(('show_options', {'options': [{
                'parking_id': near.id, 'date': tomorrow, 'start_time': '10:00', 'end_time': '12:00',
                'label': 'Más rápido',
                # Datos inventados por el modelo: el servidor los ignora.
                'estimated_total': 1, 'free_spaces': 999, 'name': 'Garage falso',
            }]})),
            text_response('Te recomiendo **Cerca**: llegás rápido y hay lugar.'),
        ])
        self.client.force_authenticate(self.driver)
        with mock.patch('apps.assistant.views.get_client', return_value=fake):
            res = self.client.post(URL, {
                'messages': [{'role': 'user', 'text': 'Llego en 10 minutos, estoy apurado'}],
                'location': {'lat': OBELISCO[0], 'lng': OBELISCO[1]},
            }, format='json')

        self.assertEqual(res.status_code, 200, res.data)
        self.assertIn('Cerca', res.data['reply'])
        self.assertTrue(res.data['used_location'])
        card = res.data['cards'][0]
        self.assertEqual(card['name'], 'Cerca')
        self.assertEqual(card['estimated_total'], 9600.0)  # 2 h x $4800, desde la base
        self.assertEqual(card['free_spaces'], 4)
        self.assertTrue(card['bookable'])
        self.assertEqual(card['label'], 'Más rápido')
        self.assertIn(f'/parking/{near.id}?date={tomorrow}&start=10%3A00&end=12%3A00', card['booking_url'])

        # La respuesta de search_parkings volvió al modelo con el resultado real.
        second_call = fake.models.calls[1]['contents']
        fn_parts = [p.function_response for c in second_call for p in (c.parts or []) if p.function_response]
        self.assertEqual(fn_parts[0].name, 'search_parkings')
        self.assertEqual(fn_parts[0].response['result']['results'][0]['parking_id'], near.id)

        # El perfil verificado va en el system prompt.
        system = fake.models.calls[0]['config'].system_instruction
        self.assertIn('PERFIL VERIFICADO POR EL SERVIDOR', system)
        self.assertIn('"accessible_spots_allowed": false', system)

    @override_settings(ASSISTANT_MAX_TOOL_ROUNDS=2)
    def test_tool_round_limit_forces_text(self):
        loop = ('get_green_points', {})
        fake = FakeClient([call_response(loop), call_response(loop), text_response('Listo.')])
        self.client.force_authenticate(self.driver)
        with mock.patch('apps.assistant.views.get_client', return_value=fake):
            res = self.client.post(URL, {'messages': [{'role': 'user', 'text': 'puntos?'}]}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(fake.models.calls), 3)
        last_config = fake.models.calls[-1]['config']
        self.assertEqual(last_config.tool_config.function_calling_config.mode, types.FunctionCallingConfigMode.NONE)
        self.assertEqual(res.data['reply'], 'Listo.')

    def test_gemini_error_returns_502(self):
        from google.genai import errors

        class Boom:
            class models:
                @staticmethod
                def generate_content(**kwargs):
                    raise errors.APIError(500, {'error': {'message': 'boom', 'status': 'INTERNAL'}})

        self.client.force_authenticate(self.driver)
        with mock.patch('apps.assistant.views.get_client', return_value=Boom()):
            res = self.client.post(URL, {'messages': [{'role': 'user', 'text': 'hola'}]}, format='json')
        self.assertEqual(res.status_code, 502)


# ---------------------------------------------------------------- tools

class AssistantToolTests(AssistantTestBase):
    def ctx(self, user=None, hour=10, location=OBELISCO):
        return ToolContext(user=user or self.driver, now=fixed_now(hour), location=location)

    def test_profile_comes_from_database(self):
        self.assertFalse(build_verified_profile(self.driver)['accessible_spots_allowed'])
        self.assertTrue(build_verified_profile(self.valeria)['accessible_spots_allowed'])

    def test_model_cannot_choose_whose_reservations(self):
        p = make_parking('P', *OBELISCO)
        other = User.objects.create_user(email='o@test.com', password='x-Pass-12345', first_name='O', last_name='O')
        Reservation.objects.create(user=other, parking=p, date=fixed_now().date(), start_time=time(11, 0),
                                   end_time=time(12, 0), total_price=100, booking_code='PK-OTHER1')
        Reservation.objects.create(user=self.driver, parking=p, date=fixed_now().date(), start_time=time(13, 0),
                                   end_time=time(14, 0), total_price=100, booking_code='PK-MINE01')
        result = dispatch('get_my_reservations', {'scope': 'upcoming', 'user_id': other.id}, self.ctx())
        codes = [r['booking_code'] for r in result['reservations']]
        self.assertEqual(codes, ['PK-MINE01'])

    def test_invalid_arguments_return_errors(self):
        p = make_parking('P', *OBELISCO)
        ctx = self.ctx()
        self.assertIn('error', dispatch('check_availability', {
            'parking_id': p.id, 'date': '2020-01-01', 'start_time': '10:00', 'end_time': '11:00'}, ctx))
        self.assertIn('error', dispatch('check_availability', {
            'parking_id': p.id, 'date': ctx.now.date().isoformat(), 'start_time': 'abc', 'end_time': '11:00'}, ctx))
        self.assertIn('error', dispatch('check_availability', {
            'parking_id': p.id, 'date': ctx.now.date().isoformat(), 'start_time': '12:00', 'end_time': '11:00'}, ctx))
        self.assertIn('error', dispatch('get_parking_details', {'parking_id': 99999}, ctx))
        self.assertIn('error', dispatch('no_existe', {}, ctx))

    def test_arguments_are_clamped(self):
        make_parking('P', *OBELISCO)
        result = search_parkings(self.ctx(), duration_hours=0.1)
        self.assertEqual(result['window']['duration_hours'], 0.5)
        self.assertEqual(result['window']['start_time'], '10:00')

    def test_needs_location_when_no_location_or_destination(self):
        make_parking('P', *OBELISCO)
        result = search_parkings(self.ctx(location=None))
        self.assertEqual(result['status'], 'needs_location')

    def test_destination_uses_neighbourhood_without_location(self):
        palermo = make_parking('Palermo Hub', -34.5885, -58.4283)
        make_parking('Belgrano', -34.5614, -58.4568)
        result = search_parkings(self.ctx(location=None), destination='Palermo', max_distance_km=1)
        self.assertEqual([r['parking_id'] for r in result['results']], [palermo.id])
        self.assertIsNotNone(result['results'][0]['walk_min'])

    def test_urgent_prefers_margin_and_excludes_closing_during_stay(self):
        one_left = make_parking('Un lugar', *OBELISCO, free=1)
        roomy = make_parking('Con margen', OBELISCO[0] + 0.0135, OBELISCO[1], free=4)
        closing = make_parking('Cierra 11', *OBELISCO, is_24=False, opening=time(7, 0), closing=time(11, 0))
        result = search_parkings(self.ctx(hour=10), arrival_in_minutes=10, duration_hours=2, priority='urgent')
        ids = [r['parking_id'] for r in result['results']]
        self.assertEqual(ids[0], roomy.id)
        self.assertIn(one_left.id, ids)
        self.assertNotIn(closing.id, ids)
        self.assertEqual(result['excluded']['closed_during_stay'], 1)

    def test_overnight_hours(self):
        late = make_parking('Hasta las 2', *OBELISCO, is_24=False, opening=time(7, 0), closing=time(2, 0))
        result = search_parkings(self.ctx(hour=21), duration_hours=2)
        self.assertEqual(result['results'][0]['parking_id'], late.id)
        result = search_parkings(self.ctx(hour=3), duration_hours=1)
        self.assertEqual(result['results'], [])

    def test_accessible_spot_requires_verified_permit(self):
        p = make_parking('Accesible', *OBELISCO, free=1, disabled_space=True, has_disabled_access=True)
        opt = {'parking_id': p.id, 'date': fixed_now().date().isoformat(),
               'start_time': '11:00', 'end_time': '12:00', 'accessible': True}

        ctx = self.ctx()
        dispatch('show_options', {'options': [opt]}, ctx)
        card = ctx.cards[0]
        self.assertFalse(card['accessible'])
        self.assertIn('CUD', card['note'])
        self.assertNotIn('accessible=1', card['booking_url'])
        self.assertEqual(card['free_spaces'], 1)  # solo la estándar

        ctx = self.ctx(user=self.valeria)
        dispatch('show_options', {'options': [opt]}, ctx)
        card = ctx.cards[0]
        self.assertTrue(card['accessible'])
        self.assertIsNone(card['note'])
        self.assertIn('accessible=1', card['booking_url'])
        self.assertEqual(card['free_spaces'], 2)

    def test_only_accessible_left_is_not_bookable_without_permit(self):
        p = make_parking('Solo accesible', *OBELISCO, free=1, disabled_space=True)
        standard = p.spaces.get(space_type=ParkingSpace.SpaceType.STANDARD)
        d = fixed_now().date()
        Reservation.objects.create(user=self.valeria, parking=p, space=standard, date=d, start_time=time(11, 0),
                                   end_time=time(12, 0), total_price=100)
        opt = {'parking_id': p.id, 'date': d.isoformat(), 'start_time': '11:00', 'end_time': '12:00'}
        ctx = self.ctx()
        dispatch('show_options', {'options': [opt]}, ctx)
        self.assertFalse(ctx.cards[0]['bookable'])
        self.assertEqual(ctx.cards[0]['reason'], 'No quedan lugares libres en ese horario.')


# ---------------------------------------------------------------- chat por rol (dueño / Super Admin)

class BusinessSummaryTests(AssistantTestBase):
    """Un dueño solo ve sus garajes; el Super Admin ve todo; el conductor no accede."""

    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(
            email='owner@test.com', password='x-Pass-12345', first_name='Dueño', last_name='Uno', role='owner')
        self.other_owner = User.objects.create_user(
            email='owner2@test.com', password='x-Pass-12345', first_name='Dueño', last_name='Dos', role='owner')
        self.admin = User.objects.create_user(
            email='admin@test.com', password='x-Pass-12345', first_name='Ana', last_name='Admin', role='admin')
        self.mine = make_parking('Mi Garage', *OBELISCO, owner=self.owner)
        self.theirs = make_parking('Garage Ajeno', -34.58, -58.42, owner=self.other_owner)
        today = timezone.localdate()
        for p, code in ((self.mine, 'PK-MINE01'), (self.theirs, 'PK-AJENO1')):
            Reservation.objects.create(
                booking_code=code, user=self.driver, parking=p, space=p.spaces.first(), vehicle_plate='AA111BB',
                date=today, start_time=time(23, 0), end_time=time(23, 59), total_hours=1, total_price=1000,
                status=Reservation.Status.CONFIRMED)

    def test_dueno_solo_ve_sus_garajes(self):
        self.client.force_authenticate(self.owner)
        data = self.client.get('/api/assistant/summary/').json()
        self.assertEqual(data['scope'], 'owner')
        self.assertEqual([p['name'] for p in data['parkings']], ['Mi Garage'])
        self.assertEqual(data['today']['total'], 1)
        self.assertEqual(data['revenue']['gross'], 1000)
        self.assertEqual(data['revenue']['owner_payout'], 800)
        self.assertEqual(data['revenue']['commission'], 200)
        self.assertNotIn('PK-AJENO1', str(data))

    def test_admin_ve_toda_la_plataforma(self):
        self.client.force_authenticate(self.admin)
        data = self.client.get('/api/assistant/summary/').json()
        self.assertEqual(data['scope'], 'admin')
        self.assertEqual(data['today']['total'], 2)
        self.assertEqual(len(data['parkings']), 2)

    def test_conductor_no_accede(self):
        self.client.force_authenticate(self.driver)
        self.assertEqual(self.client.get('/api/assistant/summary/').status_code, 403)
        ctx = ToolContext(user=self.driver, now=timezone.localtime())
        self.assertIn('error', dispatch('get_business_summary', {}, ctx))

    def test_herramientas_segun_rol(self):
        from .tools import declarations_for
        names = lambda u: {d['name'] for d in declarations_for(u)}  # noqa: E731
        self.assertNotIn('get_business_summary', names(self.driver))
        self.assertIn('search_parkings', names(self.driver))
        self.assertIn('get_business_summary', names(self.owner))
        self.assertNotIn('search_parkings', names(self.owner))

    def test_ultima_reserva_genera_tarjeta(self):
        ctx = ToolContext(user=self.driver, now=timezone.localtime())
        res = dispatch('get_my_reservations', {'scope': 'recent', 'limit': 1}, ctx)
        self.assertEqual(len(res['reservations']), 1)
        self.assertEqual(len(ctx.cards), 1)
        self.assertEqual(ctx.cards[0]['type'], 'reservation')
        self.assertEqual(ctx.cards[0]['vehicle_plate'], 'AA111BB')


class LanguagePromptTests(AssistantTestBase):
    def test_prompt_en_ingles_si_la_pagina_esta_en_ingles(self):
        from .prompts import build_system_prompt
        profile = build_verified_profile(self.driver)
        self.assertIn('Reply ONLY in English', build_system_prompt(profile, timezone.localtime(), None, lang='en'))
        self.assertNotIn('Reply ONLY in English', build_system_prompt(profile, timezone.localtime(), None))


# ---------------------------------------------------------------- matching con Gemini

class _FakeMatchClient:
    """Imita client.models.generate_content y guarda el prompt que recibió."""

    def __init__(self, text):
        self.text = text
        self.prompt = None
        self.models = self

    def generate_content(self, model, contents, config):
        self.prompt = contents
        return mock.Mock(text=self.text)


class MatchReasonsTests(AssistantTestBase):
    def setUp(self):
        super().setUp()
        self.p1 = make_parking('Garage Uno', *OBELISCO, price=3500, is_covered=True)
        self.p2 = make_parking('Garage Dos', -34.6050, -58.3830, price=4200)
        self.body = {
            'prefs': {'destination': 'Obelisco', 'max_price': 4000, 'needs': ['is_covered']},
            'candidates': [{'parking_id': self.p1.id, 'match_score': 92}, {'parking_id': self.p2.id, 'match_score': 70}],
        }

    @override_settings(GEMINI_API_KEY='')
    def test_sin_clave_devuelve_vacio(self):
        res = self.client.post('/api/assistant/match-reasons/', self.body, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {'reasons': {}})

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test')
    def test_solo_candidatos_reales_y_descarta_ids_inventados(self):
        from .match_reasons import match_reasons
        fake = _FakeMatchClient(json.dumps([
            {'parking_id': self.p1.id, 'reason': 'Está a pasos del Obelisco, es techado y entra en tu presupuesto.'},
            {'parking_id': 99999, 'reason': 'Garage inventado'},
        ]))
        out = match_reasons(self.body['prefs'], self.body['candidates'], 'es', client=fake)
        self.assertEqual(list(out), [self.p1.id])
        self.assertIn('Garage Uno', fake.prompt)
        self.assertIn('Garage Dos', fake.prompt)
        self.assertNotIn('99999', fake.prompt)

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test')
    def test_error_de_gemini_usa_respaldo(self):
        from .match_reasons import match_reasons
        fake = _FakeMatchClient('esto no es json')
        self.assertEqual(match_reasons(self.body['prefs'], self.body['candidates'], 'en', client=fake), {})
        self.assertIn('English', fake.prompt)
