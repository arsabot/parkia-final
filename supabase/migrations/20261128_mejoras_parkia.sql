-- ============================================================================
-- PARKIA · Mejoras (noviembre 2026)
-- Correr UNA vez en Supabase → SQL Editor → New query → pegar todo → Run.
-- Es idempotente: se puede volver a correr sin duplicar datos.
--
--  1. Marca PARKIA en mayúsculas y reemplazo del estacionamiento de prueba "dgfdfgdg" (id 11)
--     por uno real en Congreso, con sus plazas.
--  2. Green Points en Supabase: tabla de movimientos, acreditación al finalizar, canje del 10%
--     automático, reversión al cancelar y resumen para el panel (green_points_summary).
--  3. Reseñas reales: una por conductor y estacionamiento, solo con reserva completada,
--     y calificación de la tarjeta calculada con las reseñas.
--  4. Métricas públicas para la landing (public_stats).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ESTACIONAMIENTOS
-- ----------------------------------------------------------------------------
UPDATE parkings SET name = 'PARKIA Obelisco & Corrientes' WHERE name = 'Parkia Obelisco & Corrientes';
UPDATE parkings SET name = 'PARKIA Puerto Madero Dock 4' WHERE name = 'Parkia Puerto Madero Dock 4';
UPDATE parkings SET name = 'PARKIA Villa Crespo Outlet' WHERE name = 'Parkia Villa Crespo Outlet';

-- El id 11 era una carga de prueba ("dgfdfgdg") encima del Obelisco: pasa a ser un garage real en Congreso.
UPDATE parkings SET
  name = 'PARKIA Congreso',
  address = 'Hipólito Yrigoyen 1750, Congreso',
  city = 'Buenos Aires',
  latitude = -34.6094,
  longitude = -58.3917,
  description = 'Estacionamiento cubierto frente a la Plaza del Congreso, a pasos de Av. Callao y Av. de Mayo. Ideal para trámites, teatros de Av. Corrientes y la zona de Tribunales. Plazas accesibles junto al ascensor.',
  phone = '+54 11 4371-5520',
  price_per_hour = 3900,
  price_per_day = 22000,
  opening_time = '07:00:00',
  closing_time = '23:00:00',
  is_24_hours = FALSE,
  capacity = 28,
  is_active = TRUE,
  is_covered = TRUE,
  has_security = TRUE,
  has_ev_charging = FALSE,
  has_disabled_access = TRUE,
  has_car_wash = FALSE,
  has_valet = FALSE,
  image_url = 'https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80',
  gallery = '["https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80"]'::jsonb,
  updated_at = NOW()
WHERE id = 11 AND (name = 'dgfdfgdg' OR address = 'fgdfgdfg');

-- Si no existía el id 11, se crea el garage de Congreso.
INSERT INTO parkings (name, address, city, latitude, longitude, description, price_per_hour, price_per_day,
                      opening_time, closing_time, is_24_hours, capacity, rating, reviews_count, is_active,
                      is_covered, has_security, has_ev_charging, has_disabled_access, has_car_wash, has_valet,
                      image_url, gallery, phone)
SELECT 'PARKIA Congreso', 'Hipólito Yrigoyen 1750, Congreso', 'Buenos Aires', -34.6094, -58.3917,
       'Estacionamiento cubierto frente a la Plaza del Congreso, a pasos de Av. Callao y Av. de Mayo. Ideal para trámites, teatros de Av. Corrientes y la zona de Tribunales. Plazas accesibles junto al ascensor.',
       3900, 22000, '07:00:00', '23:00:00', FALSE, 28, 0, 0, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE,
       'https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80',
       '["https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=800&auto=format&fit=crop&q=80"]'::jsonb,
       '+54 11 4371-5520'
WHERE NOT EXISTS (SELECT 1 FROM parkings WHERE name = 'PARKIA Congreso');

-- Plazas A01-A10 y B01-B10 para el garage de Congreso (A01 accesible, B09-B10 grandes).
INSERT INTO parking_spaces (parking_id, code, floor, space_type, status)
SELECT p.id,
       s.code,
       CASE WHEN s.code LIKE 'A%' THEN 'Planta Baja' ELSE 'Primer Piso' END,
       CASE WHEN s.code = 'A01' THEN 'disabled' WHEN s.code IN ('B09', 'B10') THEN 'large' ELSE 'standard' END,
       'available'
FROM parkings p
CROSS JOIN (
  SELECT 'A' || LPAD(n::text, 2, '0') AS code FROM generate_series(1, 10) n
  UNION ALL
  SELECT 'B' || LPAD(n::text, 2, '0') FROM generate_series(1, 10) n
) s
WHERE p.name = 'PARKIA Congreso'
ON CONFLICT (parking_id, code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. GREEN POINTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS green_point_ledger (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reservation_id BIGINT REFERENCES reservations(id) ON DELETE SET NULL,
  points INTEGER NOT NULL,
  transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('earned', 'redeemed', 'refunded', 'restored', 'adjustment')),
  description VARCHAR(255) DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- Una reserva suma, se canjea, se descuenta o se devuelve una sola vez.
CREATE UNIQUE INDEX IF NOT EXISTS uq_gp_reservation_type ON green_point_ledger(reservation_id, transaction_type) WHERE reservation_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gp_user ON green_point_ledger(user_id, created_at DESC);

ALTER TABLE green_point_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Read GreenPoints" ON green_point_ledger;
CREATE POLICY "Public Read GreenPoints" ON green_point_ledger FOR SELECT USING (true);

-- Datos del descuento aplicado en cada reserva.
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS green_points_redeemed INTEGER DEFAULT 0;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS green_points_original_price NUMERIC(10,2);
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS green_points_discount_amount NUMERIC(10,2);

CREATE OR REPLACE FUNCTION gp_balance(p_user_id BIGINT)
RETURNS INTEGER LANGUAGE sql STABLE AS $$
  SELECT GREATEST(0, COALESCE(SUM(points), 0))::INTEGER FROM green_point_ledger WHERE user_id = p_user_id;
$$;

-- Misma lógica que sync_user_points (Django):
--  · +10 por reserva con check-in que ya terminó (completada o con la hora de fin vencida).
--  · Si una reserva que sumó se cancela o reembolsa, se descuentan sus puntos (sin saldo negativo).
--  · Si se cancela una reserva con el 10% OFF, se devuelven los 100 puntos.
CREATE OR REPLACE FUNCTION gp_sync(p_user_id BIGINT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
  v_now TIMESTAMP := (NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires');
  v_take INTEGER;
BEGIN
  IF p_user_id IS NULL THEN RETURN; END IF;

  FOR r IN
    SELECT res.id, res.booking_code, p.name AS parking_name
    FROM reservations res JOIN parkings p ON p.id = res.parking_id
    WHERE res.user_id = p_user_id
      AND res.check_in_time IS NOT NULL
      AND res.status <> 'cancelled'
      AND COALESCE(res.payment_status, '') <> 'refunded'
      AND (res.status = 'completed' OR (res.date + res.end_time) <= v_now)
      AND NOT EXISTS (SELECT 1 FROM green_point_ledger g WHERE g.reservation_id = res.id AND g.transaction_type = 'earned')
  LOOP
    INSERT INTO green_point_ledger (user_id, reservation_id, points, transaction_type, description)
    VALUES (p_user_id, r.id, 10, 'earned', 'Reserva completada con check-in en ' || r.parking_name || ' (' || r.booking_code || ')')
    ON CONFLICT DO NOTHING;
  END LOOP;

  FOR r IN
    SELECT g.reservation_id, g.points, res.booking_code
    FROM green_point_ledger g JOIN reservations res ON res.id = g.reservation_id
    WHERE g.user_id = p_user_id AND g.transaction_type = 'earned'
      AND (res.status = 'cancelled' OR res.payment_status = 'refunded')
      AND NOT EXISTS (SELECT 1 FROM green_point_ledger x WHERE x.reservation_id = g.reservation_id AND x.transaction_type = 'refunded')
  LOOP
    v_take := LEAST(r.points, gp_balance(p_user_id));
    IF v_take > 0 THEN
      INSERT INTO green_point_ledger (user_id, reservation_id, points, transaction_type, description)
      VALUES (p_user_id, r.reservation_id, -v_take, 'refunded', 'Puntos descontados por cancelación/reembolso de reserva ' || r.booking_code)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  FOR r IN
    SELECT g.reservation_id, g.points, res.booking_code
    FROM green_point_ledger g JOIN reservations res ON res.id = g.reservation_id
    WHERE g.user_id = p_user_id AND g.transaction_type = 'redeemed'
      AND (res.status = 'cancelled' OR res.payment_status = 'refunded')
      AND NOT EXISTS (SELECT 1 FROM green_point_ledger x WHERE x.reservation_id = g.reservation_id AND x.transaction_type = 'restored')
  LOOP
    INSERT INTO green_point_ledger (user_id, reservation_id, points, transaction_type, description)
    VALUES (p_user_id, r.reservation_id, ABS(r.points), 'restored', 'Reintegro de ' || ABS(r.points) || ' puntos por cancelación de reserva ' || r.booking_code)
    ON CONFLICT DO NOTHING;
  END LOOP;
END;
$$;

-- Totales de Park for Good: 5% de la comisión (15%) para cada causa, sobre reservas confirmadas o completadas no reembolsadas.
CREATE OR REPLACE FUNCTION green_points_causes()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH base AS (
    SELECT COALESCE(SUM(total_price), 0) AS total
    FROM reservations
    WHERE status IN ('confirmed', 'completed') AND COALESCE(payment_status, '') <> 'refunded'
  ), t AS (SELECT ROUND(total * 0.15 * 0.05, 2) AS each_cause FROM base)
  SELECT json_build_object(
    'total_donated_environment', t.each_cause,
    'total_donated_inclusion', t.each_cause,
    'parkia_commission_percent', 15,
    'cause_share_percent', 5.0,
    'causes', json_build_array(
      json_build_object('id', 'ambiente', 'name', 'Ambiente', 'ong_options', json_build_array('PlantArg', 'Plantarse'),
        'tagline', 'Plantación de árboles nativos de Argentina',
        'description', 'Apoyamos a ONGs ambientales para reforestar bosques nativos en Argentina, absorbiendo CO2 y regenerando la biodiversidad.',
        'total_donated', t.each_cause, 'share_percent', 5.0),
      json_build_object('id', 'inclusion', 'name', 'Inclusión', 'ong_options', json_build_array('Fundación Rumbos', 'Acceso Ya', 'Fundación TINC'),
        'tagline', 'Accesibilidad universal para personas con discapacidad',
        'description', 'Apoyamos la accesibilidad para personas con discapacidad visual, auditiva e intelectual, eliminando barreras en la movilidad y los estacionamientos.',
        'total_donated', t.each_cause, 'share_percent', 5.0)
    )
  ) FROM t;
$$;

-- Resumen del panel "Tus Green Points e Impacto" (mismo formato que GET /api/green-points/ de Django).
CREATE OR REPLACE FUNCTION green_points_summary(p_user_id BIGINT)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_balance INTEGER;
  v_trips INTEGER;
BEGIN
  PERFORM gp_sync(p_user_id);
  v_balance := gp_balance(p_user_id);
  SELECT COUNT(*) INTO v_trips FROM green_point_ledger WHERE user_id = p_user_id AND transaction_type = 'earned';
  RETURN json_build_object(
    'balance', v_balance,
    'points_to_next_discount', CASE WHEN v_balance >= 100 THEN 0 ELSE 100 - v_balance END,
    'has_discount_available', v_balance >= 100,
    'discount_percent', 10,
    'redemption_threshold', 100,
    'km_saved', v_trips * 5.0,
    'co2_saved_kg', v_trips * 1.0,
    'completed_direct_trips', v_trips,
    'history', COALESCE((
      SELECT json_agg(h ORDER BY h.created_at DESC) FROM (
        SELECT g.id, g.points, g.transaction_type,
               CASE g.transaction_type WHEN 'earned' THEN 'Acreditado' WHEN 'redeemed' THEN 'Canjeado'
                 WHEN 'refunded' THEN 'Descontado' WHEN 'restored' THEN 'Reintegrado' ELSE 'Ajuste' END AS transaction_type_display,
               g.description,
               TO_CHAR(g.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD HH24:MI') AS created_at,
               res.booking_code, p.name AS parking_name
        FROM green_point_ledger g
        LEFT JOIN reservations res ON res.id = g.reservation_id
        LEFT JOIN parkings p ON p.id = res.parking_id
        WHERE g.user_id = p_user_id
        ORDER BY g.created_at DESC
        LIMIT 50
      ) h
    ), '[]'::json),
    'causes', green_points_causes()
  );
END;
$$;

-- Canje automático del 10% al crear una reserva si el conductor tiene 100 puntos o más.
CREATE OR REPLACE FUNCTION gp_apply_discount()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_discount NUMERIC(10,2);
BEGIN
  -- Solo reservas nuevas (pendientes o confirmadas); las históricas no canjean puntos.
  IF NEW.user_id IS NULL OR NEW.status NOT IN ('pending', 'confirmed') OR COALESCE(NEW.green_points_redeemed, 0) > 0 THEN
    RETURN NEW;
  END IF;
  PERFORM gp_sync(NEW.user_id);
  IF gp_balance(NEW.user_id) >= 100 THEN
    v_discount := ROUND(NEW.total_price * 0.10, 2);
    NEW.green_points_original_price := NEW.total_price;
    NEW.green_points_discount_amount := v_discount;
    NEW.green_points_redeemed := 100;
    NEW.total_price := NEW.total_price - v_discount;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION gp_record_redemption()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(NEW.green_points_redeemed, 0) > 0 THEN
    INSERT INTO green_point_ledger (user_id, reservation_id, points, transaction_type, description)
    VALUES (NEW.user_id, NEW.id, -NEW.green_points_redeemed, 'redeemed',
            'Canje de ' || NEW.green_points_redeemed || ' puntos: 10% OFF en la reserva ' || NEW.booking_code)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

-- Al finalizar (check-out o "Finalizar" del panel) sin QR escaneado, el operador valida la presencia:
-- se registra el ingreso para que la reserva sume sus puntos.
CREATE OR REPLACE FUNCTION gp_before_status_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    NEW.check_in_time := COALESCE(NEW.check_in_time, NOW());
    NEW.check_out_time := COALESCE(NEW.check_out_time, NOW());
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION gp_after_status_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.check_in_time IS DISTINCT FROM OLD.check_in_time THEN
    PERFORM gp_sync(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_gp_apply_discount ON reservations;
CREATE TRIGGER trg_gp_apply_discount BEFORE INSERT ON reservations FOR EACH ROW EXECUTE FUNCTION gp_apply_discount();
DROP TRIGGER IF EXISTS trg_gp_record_redemption ON reservations;
CREATE TRIGGER trg_gp_record_redemption AFTER INSERT ON reservations FOR EACH ROW EXECUTE FUNCTION gp_record_redemption();
DROP TRIGGER IF EXISTS trg_gp_before_status ON reservations;
CREATE TRIGGER trg_gp_before_status BEFORE UPDATE ON reservations FOR EACH ROW EXECUTE FUNCTION gp_before_status_change();
DROP TRIGGER IF EXISTS trg_gp_after_status ON reservations;
CREATE TRIGGER trg_gp_after_status AFTER UPDATE ON reservations FOR EACH ROW EXECUTE FUNCTION gp_after_status_change();

-- Datos de demostración: las reservas completadas del seed no tenían el ingreso registrado.
UPDATE reservations
SET check_in_time = ((date + start_time) AT TIME ZONE 'America/Argentina/Buenos_Aires') + INTERVAL '4 minutes',
    check_out_time = COALESCE(check_out_time, ((date + end_time) AT TIME ZONE 'America/Argentina/Buenos_Aires') - INTERVAL '4 minutes')
WHERE status = 'completed' AND check_in_time IS NULL;

SELECT gp_sync(id) FROM users;

-- ----------------------------------------------------------------------------
-- 3. RESEÑAS
-- ----------------------------------------------------------------------------
-- Una sola reseña por conductor y estacionamiento (se conserva la más reciente).
DELETE FROM reviews a USING reviews b
WHERE a.user_id = b.user_id AND a.parking_id = b.parking_id AND a.id < b.id;
CREATE UNIQUE INDEX IF NOT EXISTS uq_review_user_parking ON reviews(user_id, parking_id);

CREATE OR REPLACE FUNCTION recalc_parking_rating(p_parking_id BIGINT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE parkings SET
    rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 1) FROM reviews WHERE parking_id = p_parking_id), 0),
    reviews_count = (SELECT COUNT(*) FROM reviews WHERE parking_id = p_parking_id)
  WHERE id = p_parking_id;
$$;

CREATE OR REPLACE FUNCTION reviews_recalc_trigger()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN PERFORM recalc_parking_rating(NEW.parking_id); END IF;
  IF TG_OP IN ('DELETE', 'UPDATE') THEN PERFORM recalc_parking_rating(OLD.parking_id); END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_reviews_recalc ON reviews;
CREATE TRIGGER trg_reviews_recalc AFTER INSERT OR UPDATE OR DELETE ON reviews FOR EACH ROW EXECUTE FUNCTION reviews_recalc_trigger();

CREATE OR REPLACE FUNCTION review_row(p_id BIGINT)
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT json_build_object('id', r.id, 'user_id', r.user_id, 'parking_id', r.parking_id, 'rating', r.rating,
                           'comment', r.comment, 'created_at', r.created_at,
                           'user', json_build_object('first_name', u.first_name, 'last_name', u.last_name),
                           'parking', json_build_object('name', p.name))
  FROM reviews r JOIN users u ON u.id = r.user_id JOIN parkings p ON p.id = r.parking_id
  WHERE r.id = p_id;
$$;

CREATE OR REPLACE FUNCTION review_eligibility(p_user_id BIGINT, p_parking_id BIGINT)
RETURNS JSON LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_mine BIGINT;
BEGIN
  SELECT id INTO v_mine FROM reviews WHERE user_id = p_user_id AND parking_id = p_parking_id;
  IF v_mine IS NOT NULL THEN
    RETURN json_build_object('can_review', FALSE, 'reason', 'Ya dejaste tu reseña. Podés editarla cuando quieras.', 'my_review', review_row(v_mine));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM reservations WHERE user_id = p_user_id AND parking_id = p_parking_id AND status = 'completed') THEN
    RETURN json_build_object('can_review', FALSE, 'reason', 'Solo pueden opinar quienes completaron una reserva en este estacionamiento.', 'my_review', NULL);
  END IF;
  RETURN json_build_object('can_review', TRUE, 'reason', '', 'my_review', NULL);
END;
$$;

CREATE OR REPLACE FUNCTION create_review(p_user_id BIGINT, p_parking_id BIGINT, p_rating INTEGER, p_comment TEXT)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id BIGINT;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'El puntaje tiene que ser de 1 a 5 estrellas.';
  END IF;
  IF LENGTH(TRIM(COALESCE(p_comment, ''))) < 10 THEN
    RAISE EXCEPTION 'Contanos un poco más: el comentario necesita al menos 10 caracteres.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM reservations WHERE user_id = p_user_id AND parking_id = p_parking_id AND status = 'completed') THEN
    RAISE EXCEPTION 'Solo pueden dejar una reseña quienes completaron una reserva en este estacionamiento.';
  END IF;
  IF EXISTS (SELECT 1 FROM reviews WHERE user_id = p_user_id AND parking_id = p_parking_id) THEN
    RAISE EXCEPTION 'Ya dejaste una reseña para este estacionamiento. Podés editarla.';
  END IF;
  INSERT INTO reviews (user_id, parking_id, rating, comment)
  VALUES (p_user_id, p_parking_id, p_rating, LEFT(TRIM(p_comment), 1000))
  RETURNING id INTO v_id;
  RETURN review_row(v_id);
END;
$$;

CREATE OR REPLACE FUNCTION update_review(p_user_id BIGINT, p_review_id BIGINT, p_rating INTEGER, p_comment TEXT)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'El puntaje tiene que ser de 1 a 5 estrellas.';
  END IF;
  IF LENGTH(TRIM(COALESCE(p_comment, ''))) < 10 THEN
    RAISE EXCEPTION 'Contanos un poco más: el comentario necesita al menos 10 caracteres.';
  END IF;
  UPDATE reviews SET rating = p_rating, comment = LEFT(TRIM(p_comment), 1000)
  WHERE id = p_review_id AND user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No encontramos tu reseña.';
  END IF;
  RETURN review_row(p_review_id);
END;
$$;

-- Garages sin reservas completadas en los datos de demostración: se agregan 3 reservas pasadas
-- validadas (QR escaneado) de conductores de prueba, así pueden tener reseñas reales.
INSERT INTO reservations (booking_code, user_id, parking_id, space_id, vehicle_plate, vehicle_model, date, start_time, end_time,
                          total_hours, total_price, status, payment_method, payment_status, check_in_time, check_out_time)
SELECT 'PK-DM' || LPAD(p.id::text, 2, '0') || u.id,
       u.id, p.id,
       (SELECT s.id FROM parking_spaces s WHERE s.parking_id = p.id ORDER BY s.code LIMIT 1),
       'AD ' || (100 + p.id * 7 + u.id) || ' QK', 'Toyota Corolla',
       (CURRENT_DATE - (5 + MOD(p.id * 3 + u.id, 20))::int), '15:00:00', '17:00:00',
       2, p.price_per_hour * 2, 'completed', 'Mercado Pago', 'paid',
       ((CURRENT_DATE - (5 + MOD(p.id * 3 + u.id, 20))::int) + TIME '15:04') AT TIME ZONE 'America/Argentina/Buenos_Aires',
       ((CURRENT_DATE - (5 + MOD(p.id * 3 + u.id, 20))::int) + TIME '16:56') AT TIME ZONE 'America/Argentina/Buenos_Aires'
FROM parkings p
CROSS JOIN (
  SELECT DISTINCT u.id FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
  WHERE r.code = 'driver' ORDER BY u.id LIMIT 3
) u
WHERE p.is_active
  AND NOT EXISTS (SELECT 1 FROM reservations x WHERE x.parking_id = p.id AND x.status = 'completed')
ON CONFLICT (booking_code) DO NOTHING;

-- Reseñas de demostración: solo de conductores que completaron una reserva en ese garage (hasta 5 por garage).
INSERT INTO reviews (user_id, parking_id, rating, comment, created_at)
SELECT d.user_id, d.parking_id,
       (ARRAY[5, 5, 4, 5, 4, 3])[1 + MOD(ABS(HASHTEXT(d.user_id::text || '-' || d.parking_id::text)), 6)],
       (ARRAY[
         'Reservé antes de salir y cuando llegué la plaza estaba esperándome. Cero vueltas a la manzana.',
         'El QR en la entrada funcionó al instante. Súper rápido el acceso.',
         'Impecable: limpio, bien iluminado y el personal muy amable.',
         'Muy buen lugar, solo la rampa es un poco angosta.',
         'Buena relación precio-calidad para la zona.',
         'Excelente seguridad, se nota el monitoreo con cámaras. Me fui sin preocupaciones.',
         'Cómodo y seguro. La señalización interna podría ser más clara.',
         'Plazas amplias y fáciles de maniobrar. Muy cómodo para autos grandes.'
       ])[1 + MOD(ABS(HASHTEXT(d.parking_id::text || '/' || d.user_id::text)), 8)],
       NOW() - (MOD(ABS(HASHTEXT(d.user_id::text || d.parking_id::text)), 40) || ' days')::interval
FROM (
  SELECT user_id, parking_id, ROW_NUMBER() OVER (PARTITION BY parking_id ORDER BY user_id) AS rn
  FROM (SELECT DISTINCT user_id, parking_id FROM reservations WHERE status = 'completed' AND user_id IS NOT NULL) x
) d
WHERE d.rn <= 5
ON CONFLICT (user_id, parking_id) DO NOTHING;

SELECT recalc_parking_rating(id) FROM parkings;

-- ----------------------------------------------------------------------------
-- 4. MÉTRICAS PÚBLICAS (landing)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public_stats()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH drivers AS (
    SELECT DISTINCT u.id FROM users u
    JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
    WHERE r.code = 'driver' AND COALESCE(u.is_active, TRUE)
  ), done AS (
    SELECT COUNT(*) AS n FROM reservations WHERE status = 'completed'
  ), active_drivers AS (
    SELECT COUNT(DISTINCT res.user_id) AS n FROM reservations res JOIN drivers d ON d.id = res.user_id WHERE res.status = 'completed'
  )
  SELECT json_build_object(
    'registered_users', (SELECT COUNT(*) FROM drivers),
    'users_with_completed_reservation', (SELECT n FROM active_drivers),
    'percent_users_with_reservation', CASE WHEN (SELECT COUNT(*) FROM drivers) = 0 THEN 0
      ELSE ROUND((SELECT n FROM active_drivers) * 100.0 / (SELECT COUNT(*) FROM drivers)) END,
    'completed_reservations', (SELECT n FROM done),
    'parkings', (SELECT COUNT(*) FROM parkings WHERE is_active),
    'km_avoided', (SELECT n FROM done) * 5.0,
    'co2_avoided_kg', (SELECT n FROM done) * 1.0,
    'km_per_reservation', 5.0,
    'co2_kg_per_reservation', 1.0
  );
$$;

-- Las funciones se llaman desde la web (rol anon de Supabase).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT EXECUTE ON FUNCTION green_points_summary(BIGINT), green_points_causes(), review_eligibility(BIGINT, BIGINT),
      create_review(BIGINT, BIGINT, INTEGER, TEXT), update_review(BIGINT, BIGINT, INTEGER, TEXT), public_stats()
      TO anon, authenticated;
    GRANT SELECT ON green_point_ledger TO anon, authenticated;
    GRANT USAGE, SELECT ON SEQUENCE green_point_ledger_id_seq TO anon, authenticated;
  END IF;
END $$;
