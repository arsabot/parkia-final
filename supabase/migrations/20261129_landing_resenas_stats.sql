-- ============================================================================
-- PARKIA · Landing: reseñas sin género y plazas en "PARKIA en números"
-- Se puede correr más de una vez (idempotente). Pegar en el SQL Editor de Supabase.
--
--  1. Reseñas: el texto de demo "Me fui tranquila." se asignaba al azar a
--     conductores de cualquier género. Pasa a "Me fui sin preocupaciones.".
--  2. public_stats(): suma 'spaces' (plazas de los estacionamientos activos).
-- ============================================================================

-- 1. RESEÑAS
UPDATE reviews
SET comment = REPLACE(comment, 'Me fui tranquila.', 'Me fui sin preocupaciones.')
WHERE comment LIKE '%Me fui tranquila.%';

-- 2. MÉTRICAS PÚBLICAS (misma firma: no hace falta volver a dar permisos)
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
    'km_per_reservation', 5.0,
    'co2_kg_per_reservation', 1.0
  );
$$;
