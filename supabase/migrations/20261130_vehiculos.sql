-- ============================================================================
-- PARKIA · Vehículos: Mis vehículos, plazas de moto y bici, precio por tipo
-- Se puede correr más de una vez (idempotente). Pegar en el SQL Editor de Supabase.
--
--  1. Tabla vehicles (Mis vehículos del conductor).
--  2. parkings: precio por hora para moto y bici.
--  3. reservations: tipo de vehículo (car, suv, ev, moto, bike). La patente de bici queda vacía.
--  4. confirm_reservation_with_lock: recibe el tipo de vehículo, valida que la plaza
--     sirva y cobra el precio del tipo de plaza.
--  5. Datos de prueba: plazas M01-M04 (moto) y BI01-BI04 (bici) en algunos garajes.
-- ============================================================================

-- 1. MIS VEHÍCULOS
CREATE TABLE IF NOT EXISTS vehicles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(10) NOT NULL DEFAULT 'car',
    model VARCHAR(100) NOT NULL DEFAULT '',
    plate VARCHAR(20) NOT NULL DEFAULT '',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vehicles_user ON vehicles(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS unique_vehicle_plate_per_user ON vehicles(user_id, plate) WHERE plate <> '';

ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Read Vehicles" ON vehicles;
DROP POLICY IF EXISTS "Public Modify Vehicles" ON vehicles;
CREATE POLICY "Public Read Vehicles" ON vehicles FOR SELECT USING (true);
CREATE POLICY "Public Modify Vehicles" ON vehicles FOR ALL USING (true);

-- 2. PRECIO POR HORA PARA MOTO Y BICI
ALTER TABLE parkings ADD COLUMN IF NOT EXISTS price_per_hour_moto NUMERIC(10,2);
ALTER TABLE parkings ADD COLUMN IF NOT EXISTS price_per_hour_bike NUMERIC(10,2);

-- 3. TIPO DE VEHÍCULO EN LA RESERVA
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(10) NOT NULL DEFAULT 'car';

-- 4. CONFIRMAR RESERVA CON TIPO DE VEHÍCULO (se reemplaza la firma vieja)
DROP FUNCTION IF EXISTS confirm_reservation_with_lock(BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS confirm_reservation_with_lock(BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION confirm_reservation_with_lock(
    p_lock_id BIGINT,
    p_session_id TEXT,
    p_user_id BIGINT,
    p_vehicle_plate TEXT,
    p_vehicle_model TEXT DEFAULT 'Auto Particular',
    p_payment_method TEXT DEFAULT 'Mercado Pago',
    p_payment_status TEXT DEFAULT 'paid',
    p_reservation_status TEXT DEFAULT 'confirmed',
    p_vehicle_type TEXT DEFAULT 'car'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_lock RECORD;
    v_parking RECORD;
    v_space RECORD;
    v_allowed TEXT[];
    v_hourly NUMERIC(10,2);
    v_plate TEXT;
    v_hours NUMERIC(6,2);
    v_total_price NUMERIC(10,2);
    v_booking_code VARCHAR(20);
    v_reservation_id BIGINT;
    v_new_reservation RECORD;
BEGIN
    PERFORM cleanup_expired_locks();

    IF p_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        p_user_id := NULL;
    END IF;

    p_vehicle_type := COALESCE(NULLIF(p_vehicle_type, ''), 'car');

    SELECT * INTO v_lock FROM space_locks WHERE id = p_lock_id FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'code', 'LOCK_NOT_FOUND', 'message', 'El bloqueo de la plaza no existe o fue liberado.');
    END IF;

    IF v_lock.status <> 'active' THEN
        RETURN jsonb_build_object('success', false, 'code', 'LOCK_INACTIVE', 'message', 'El bloqueo ya no se encuentra activo.');
    END IF;

    IF v_lock.expires_at < NOW() THEN
        UPDATE space_locks SET status = 'expired', updated_at = NOW() WHERE id = p_lock_id;
        UPDATE parking_spaces SET status = 'available' WHERE id = v_lock.space_id AND status = 'locked';
        RETURN jsonb_build_object('success', false, 'code', 'LOCK_EXPIRED',
            'message', 'El tiempo de 5 minutos para completar la reserva ha expirado. Por favor, selecciona una plaza nuevamente.');
    END IF;

    IF v_lock.session_id <> p_session_id AND (p_user_id IS NULL OR v_lock.user_id <> p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'code', 'LOCK_FORBIDDEN', 'message', 'No tienes permiso para confirmar este bloqueo.');
    END IF;

    SELECT * INTO v_parking FROM parkings WHERE id = v_lock.parking_id;
    SELECT * INTO v_space FROM parking_spaces WHERE id = v_lock.space_id;

    -- La plaza tiene que servir para el vehículo: moto y bici tienen las suyas.
    v_allowed := CASE p_vehicle_type
        WHEN 'moto' THEN ARRAY['moto']
        WHEN 'bike' THEN ARRAY['bike']
        ELSE ARRAY['standard', 'large', 'ev', 'disabled']
    END;
    IF NOT (COALESCE(v_space.space_type, 'standard') = ANY(v_allowed)) THEN
        RETURN jsonb_build_object('success', false, 'code', 'SPACE_VEHICLE_MISMATCH', 'message', 'La plaza elegida no es para este tipo de vehículo.');
    END IF;

    -- Patente obligatoria salvo para bicicleta.
    v_plate := upper(trim(COALESCE(p_vehicle_plate, '')));
    IF p_vehicle_type <> 'bike' AND v_plate = '' THEN
        RETURN jsonb_build_object('success', false, 'code', 'PLATE_REQUIRED', 'message', 'La patente es obligatoria (salvo para bicicleta).');
    END IF;

    v_hourly := CASE
        WHEN v_space.space_type = 'moto' AND v_parking.price_per_hour_moto IS NOT NULL THEN v_parking.price_per_hour_moto
        WHEN v_space.space_type = 'bike' AND v_parking.price_per_hour_bike IS NOT NULL THEN v_parking.price_per_hour_bike
        ELSE v_parking.price_per_hour
    END;

    v_hours := EXTRACT(EPOCH FROM (v_lock.end_time - v_lock.start_time)) / 3600.0;
    IF v_hours < 0.5 THEN
        v_hours := 1.0;
    END IF;

    v_total_price := ROUND(v_hours * v_hourly, 2);
    v_booking_code := 'PK-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

    IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        SELECT id INTO p_user_id FROM users ORDER BY id ASC LIMIT 1;
    END IF;

    INSERT INTO reservations (
        booking_code, user_id, parking_id, space_id, vehicle_type, vehicle_plate, vehicle_model,
        date, start_time, end_time, total_hours, total_price, status, payment_method, payment_status,
        created_at, updated_at
    ) VALUES (
        v_booking_code, p_user_id, v_lock.parking_id, v_lock.space_id, p_vehicle_type, v_plate, p_vehicle_model,
        v_lock.date, v_lock.start_time, v_lock.end_time, v_hours, v_total_price, p_reservation_status, p_payment_method, p_payment_status,
        NOW(), NOW()
    )
    RETURNING id INTO v_reservation_id;

    UPDATE space_locks SET status = 'converted', updated_at = NOW() WHERE id = p_lock_id;
    UPDATE parking_spaces SET status = 'reserved' WHERE id = v_lock.space_id;

    SELECT
        r.id, r.booking_code, r.user_id AS user, r.parking_id AS parking,
        p.name AS parking_name, p.address AS parking_address, p.city AS parking_city, p.phone AS parking_phone,
        r.space_id AS space, ps.code AS space_code, r.vehicle_type, r.vehicle_plate, r.vehicle_model,
        r.date, r.start_time, r.end_time, r.total_hours, r.total_price, r.status, r.payment_method, r.payment_status, r.created_at
    INTO v_new_reservation
    FROM reservations r
    JOIN parkings p ON p.id = r.parking_id
    LEFT JOIN parking_spaces ps ON ps.id = r.space_id
    WHERE r.id = v_reservation_id;

    RETURN jsonb_build_object('success', true, 'message', '¡Reserva confirmada con éxito!', 'reservation', row_to_json(v_new_reservation));
END;
$$;

-- 5. DATOS DE PRUEBA: plazas de moto y bici con su precio
UPDATE parkings SET price_per_hour_moto = ROUND(price_per_hour * 0.5, -2)
WHERE name IN ('PARKIA Obelisco & Corrientes', 'Estacionamiento Palermo Soho Hub', 'PARKIA Puerto Madero Dock 4', 'EcoPark Recoleta Village', 'PARKIA Congreso');
UPDATE parkings SET price_per_hour_bike = ROUND(price_per_hour * 0.15, -1)
WHERE name IN ('PARKIA Obelisco & Corrientes', 'Estacionamiento Palermo Soho Hub', 'EcoPark Recoleta Village', 'PARKIA Congreso');

INSERT INTO parking_spaces (parking_id, code, floor, space_type, status, created_at)
SELECT p.id, s.code, 'Planta Baja', s.kind, 'available', NOW()
FROM parkings p
JOIN (VALUES
    ('PARKIA Obelisco & Corrientes', 'M01', 'moto'), ('PARKIA Obelisco & Corrientes', 'M02', 'moto'),
    ('PARKIA Obelisco & Corrientes', 'M03', 'moto'), ('PARKIA Obelisco & Corrientes', 'M04', 'moto'),
    ('PARKIA Obelisco & Corrientes', 'BI01', 'bike'), ('PARKIA Obelisco & Corrientes', 'BI02', 'bike'),
    ('PARKIA Obelisco & Corrientes', 'BI03', 'bike'), ('PARKIA Obelisco & Corrientes', 'BI04', 'bike'),
    ('Estacionamiento Palermo Soho Hub', 'M01', 'moto'), ('Estacionamiento Palermo Soho Hub', 'M02', 'moto'),
    ('Estacionamiento Palermo Soho Hub', 'M03', 'moto'), ('Estacionamiento Palermo Soho Hub', 'M04', 'moto'),
    ('Estacionamiento Palermo Soho Hub', 'BI01', 'bike'), ('Estacionamiento Palermo Soho Hub', 'BI02', 'bike'),
    ('Estacionamiento Palermo Soho Hub', 'BI03', 'bike'), ('Estacionamiento Palermo Soho Hub', 'BI04', 'bike'),
    ('PARKIA Puerto Madero Dock 4', 'M01', 'moto'), ('PARKIA Puerto Madero Dock 4', 'M02', 'moto'),
    ('PARKIA Puerto Madero Dock 4', 'M03', 'moto'), ('PARKIA Puerto Madero Dock 4', 'M04', 'moto'),
    ('EcoPark Recoleta Village', 'M01', 'moto'), ('EcoPark Recoleta Village', 'M02', 'moto'),
    ('EcoPark Recoleta Village', 'BI01', 'bike'), ('EcoPark Recoleta Village', 'BI02', 'bike'),
    ('EcoPark Recoleta Village', 'BI03', 'bike'), ('EcoPark Recoleta Village', 'BI04', 'bike'),
    ('PARKIA Congreso', 'M01', 'moto'), ('PARKIA Congreso', 'M02', 'moto'),
    ('PARKIA Congreso', 'M03', 'moto'), ('PARKIA Congreso', 'M04', 'moto'),
    ('PARKIA Congreso', 'BI01', 'bike'), ('PARKIA Congreso', 'BI02', 'bike'),
    ('PARKIA Congreso', 'BI03', 'bike'), ('PARKIA Congreso', 'BI04', 'bike')
) AS s(parking_name, code, kind) ON s.parking_name = p.name
ON CONFLICT (parking_id, code) DO NOTHING;

-- Permisos para la web (rol anon de Supabase).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT EXECUTE ON FUNCTION confirm_reservation_with_lock(BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON vehicles TO anon, authenticated;
    GRANT USAGE, SELECT ON SEQUENCE vehicles_id_seq TO anon, authenticated;
  END IF;
END $$;
