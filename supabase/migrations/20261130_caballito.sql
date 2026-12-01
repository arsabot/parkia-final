-- ============================================================================
-- PARKIA · Nuevo estacionamiento: Caballito Parking Center (30/11/2026)
-- Se puede correr más de una vez: no duplica el garaje ni las plazas.
-- Sin reseñas: rating y reviews_count quedan en 0 y la tarjeta muestra "Sin reseñas aún".
-- ============================================================================

INSERT INTO parkings (name, address, city, latitude, longitude, description, price_per_hour, price_per_day,
                      opening_time, closing_time, is_24_hours, capacity, rating, reviews_count, is_active,
                      is_covered, has_security, has_ev_charging, has_disabled_access, has_car_wash, has_valet,
                      image_url, gallery, phone)
SELECT 'Caballito Parking Center', 'Riglos 336, Caballito', 'Buenos Aires', -34.62219, -58.43644,
       'Estacionamiento techado en Caballito, abierto las 24 horas, con plaza accesible para personas con discapacidad.',
       3900, 22000, '00:00:00', '23:59:59', TRUE, 12, 0, 0, TRUE, TRUE, FALSE, FALSE, TRUE, FALSE, FALSE,
       'https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?w=800&auto=format&fit=crop&q=80',
       '["https://images.unsplash.com/photo-1573348722427-f1d6819fdf98?w=800&auto=format&fit=crop&q=80"]'::jsonb,
       '011 3506-9772'
WHERE NOT EXISTS (SELECT 1 FROM parkings WHERE name = 'Caballito Parking Center');

-- Plazas A01-A10, B01-B02 (A01 accesible, el resto estándar).
INSERT INTO parking_spaces (parking_id, code, floor, space_type, status)
SELECT p.id,
       s.code,
       CASE WHEN s.code LIKE 'A%' THEN 'Planta Baja' ELSE 'Primer Piso' END,
       CASE WHEN s.code = 'A01' THEN 'disabled' ELSE 'standard' END,
       'available'
FROM parkings p
CROSS JOIN (
  SELECT 'A' || LPAD(n::text, 2, '0') AS code FROM generate_series(1, 10) n
  UNION ALL
  SELECT 'B' || LPAD(n::text, 2, '0') FROM generate_series(1, 2) n
) s
WHERE p.name = 'Caballito Parking Center'
ON CONFLICT (parking_id, code) DO NOTHING;
