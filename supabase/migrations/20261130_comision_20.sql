-- ============================================================================
-- PARKIA · Comisión 20% / dueño 80%, Park for Good 2,5% + 2,5% y nafta evitada (30/11/2026)
-- Se puede correr más de una vez. Pegar en el SQL Editor de Supabase.
--
--  1. reservations: las columnas calculadas commission_amount y owner_payout pasan a 20% / 80%.
--  2. green_points_causes(): 5% de la comisión en total, 2,5% para cada causa.
--  3. green_points_summary(): suma 'fuel_saved_l' (0,5 L por llegada directa).
--  4. public_stats(): suma 'fuel_avoided_l' y 'fuel_l_per_reservation'.
-- Las funciones mantienen su firma: no hace falta volver a dar permisos.
-- ============================================================================

-- 1. COLUMNAS CALCULADAS (una columna generada no se puede modificar: se borra y se vuelve a crear)
ALTER TABLE reservations DROP COLUMN IF EXISTS commission_amount;
ALTER TABLE reservations DROP COLUMN IF EXISTS owner_payout;
ALTER TABLE reservations
  ADD COLUMN commission_amount NUMERIC(10,2) GENERATED ALWAYS AS (ROUND(total_price * 0.20, 2)) STORED,
  ADD COLUMN owner_payout NUMERIC(10,2) GENERATED ALWAYS AS (ROUND(total_price * 0.80, 2)) STORED;

-- 2. PARK FOR GOOD: 2,5% de la comisión (20%) para cada causa, sobre reservas confirmadas o completadas no reembolsadas.
CREATE OR REPLACE FUNCTION green_points_causes()
RETURNS JSON LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH base AS (
    SELECT COALESCE(SUM(total_price), 0) AS total
    FROM reservations
    WHERE status IN ('confirmed', 'completed') AND COALESCE(payment_status, '') <> 'refunded'
  ), t AS (SELECT ROUND(total * 0.20 * 0.025, 2) AS each_cause FROM base)
  SELECT json_build_object(
    'total_donated_environment', t.each_cause,
    'total_donated_inclusion', t.each_cause,
    'parkia_commission_percent', 20,
    'cause_share_percent', 2.5,
    'causes', json_build_array(
      json_build_object('id', 'ambiente', 'name', 'Ambiente', 'ong_options', json_build_array('PlantArg', 'Plantarse'),
        'tagline', 'Plantación de árboles nativos de Argentina',
        'description', 'Apoyamos a ONGs ambientales para reforestar bosques nativos en Argentina, absorbiendo CO2 y regenerando la biodiversidad.',
        'total_donated', t.each_cause, 'share_percent', 2.5),
      json_build_object('id', 'inclusion', 'name', 'Inclusión', 'ong_options', json_build_array('Fundación Rumbos', 'Acceso Ya', 'Fundación TINC'),
        'tagline', 'Accesibilidad universal para personas con discapacidad',
        'description', 'Apoyamos la accesibilidad para personas con discapacidad visual, auditiva e intelectual, eliminando barreras en la movilidad y los estacionamientos.',
        'total_donated', t.each_cause, 'share_percent', 2.5)
    )
  ) FROM t;
$$;

-- 3. RESUMEN DE GREEN POINTS (igual que antes + litros de nafta evitados)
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
    'fuel_saved_l', v_trips * 0.5,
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

-- 4. MÉTRICAS PÚBLICAS ("PARKIA en números" y fila de impacto del panel admin)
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
    'spaces', (SELECT COUNT(*) FROM parking_spaces ps JOIN parkings pk ON pk.id = ps.parking_id WHERE pk.is_active),
    'km_avoided', (SELECT n FROM done) * 5.0,
    'co2_avoided_kg', (SELECT n FROM done) * 1.0,
    'fuel_avoided_l', (SELECT n FROM done) * 0.5,
    'km_per_reservation', 5.0,
    'co2_kg_per_reservation', 1.0,
    'fuel_l_per_reservation', 0.5
  );
$$;
