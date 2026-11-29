-- ============================================================================
-- PARKIA: PROGRAMA PARK FOR GOOD & GREEN POINTS (100% SUPABASE SERVERLESS)
-- Migración: tablas de configuración y ledger, políticas RLS, triggers,
-- funciones transaccionales de descuento, check-in/out, cancelación y causas.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- B1.1 TABLA DE CONFIGURACIÓN DEL SISTEMA (SIN HARDCODEAR VALORES EN FUNCIONES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.green_points_config (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    points_per_reservation INTEGER NOT NULL DEFAULT 10 CHECK (points_per_reservation >= 0),
    km_saved_per_reservation NUMERIC(6,2) NOT NULL DEFAULT 5.00 CHECK (km_saved_per_reservation >= 0),
    co2_saved_kg_per_reservation NUMERIC(6,2) NOT NULL DEFAULT 1.00 CHECK (co2_saved_kg_per_reservation >= 0),
    redemption_threshold INTEGER NOT NULL DEFAULT 100 CHECK (redemption_threshold > 0),
    discount_percent NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (discount_percent >= 0 AND discount_percent <= 100),
    parkia_commission_percent NUMERIC(5,2) NOT NULL DEFAULT 15.00 CHECK (parkia_commission_percent >= 0 AND parkia_commission_percent <= 100),
    environment_cause_share_percent NUMERIC(5,2) NOT NULL DEFAULT 5.00 CHECK (environment_cause_share_percent >= 0 AND environment_cause_share_percent <= 100),
    inclusion_cause_share_percent NUMERIC(5,2) NOT NULL DEFAULT 5.00 CHECK (inclusion_cause_share_percent >= 0 AND inclusion_cause_share_percent <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.green_points_config (
    id,
    points_per_reservation,
    km_saved_per_reservation,
    co2_saved_kg_per_reservation,
    redemption_threshold,
    discount_percent,
    parkia_commission_percent,
    environment_cause_share_percent,
    inclusion_cause_share_percent
)
VALUES (1, 10, 5.00, 1.00, 100, 10.00, 15.00, 5.00, 5.00)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- B1.2 LEDGER DE PUNTOS (LIBRO MAYOR INMUTABLE DE AUDITORÍA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.green_point_ledger (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reservation_id BIGINT REFERENCES public.reservations(id) ON DELETE SET NULL,
    points INTEGER NOT NULL,
    km_saved NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    co2_saved_kg NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    transaction_type VARCHAR(20) NOT NULL DEFAULT 'earned'
        CHECK (transaction_type IN ('earned', 'redeemed', 'refunded', 'restored', 'adjustment')),
    reason VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_green_point_ledger_user_created
    ON public.green_point_ledger (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_green_point_ledger_reservation_type
    ON public.green_point_ledger (reservation_id, transaction_type);

-- B6: Restricciones únicas para evitar acreditar, canjear, reembolsar o reintegrar dos veces la misma reserva
CREATE UNIQUE INDEX IF NOT EXISTS uq_green_point_ledger_earned_reservation
    ON public.green_point_ledger (reservation_id)
    WHERE transaction_type = 'earned' AND reservation_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_green_point_ledger_redeemed_reservation
    ON public.green_point_ledger (reservation_id)
    WHERE transaction_type = 'redeemed' AND reservation_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_green_point_ledger_refunded_reservation
    ON public.green_point_ledger (reservation_id)
    WHERE transaction_type = 'refunded' AND reservation_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_green_point_ledger_restored_reservation
    ON public.green_point_ledger (reservation_id)
    WHERE transaction_type = 'restored' AND reservation_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- B3.1 TABLA DE DESCUENTOS APLICADOS (SEPARADA DEL PRECIO FINAL EN RESERVATIONS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.green_points_discounts (
    id BIGSERIAL PRIMARY KEY,
    reservation_id BIGINT NOT NULL UNIQUE REFERENCES public.reservations(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    points_redeemed INTEGER NOT NULL,
    original_price NUMERIC(10,2) NOT NULL,
    discount_amount NUMERIC(10,2) NOT NULL,
    discount_percent NUMERIC(5,2) NOT NULL,
    final_price NUMERIC(10,2) NOT NULL,
    owner_payout_amount NUMERIC(10,2) NOT NULL,
    platform_commission_amount NUMERIC(10,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_green_points_discounts_user
    ON public.green_points_discounts (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- B1.3 POLÍTICAS RLS (CADA USUARIO SOLO VE SUS PROPIOS PUNTOS Y DESCUENTOS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.green_points_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.green_point_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.green_points_discounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read green points config" ON public.green_points_config;
CREATE POLICY "Public read green points config"
    ON public.green_points_config
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users read own green point ledger" ON public.green_point_ledger;
CREATE POLICY "Users read own green point ledger"
    ON public.green_point_ledger
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM public.users u
            WHERE u.id = green_point_ledger.user_id
              AND lower(u.email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
        )
    );

DROP POLICY IF EXISTS "Users read own green points discounts" ON public.green_points_discounts;
CREATE POLICY "Users read own green points discounts"
    ON public.green_points_discounts
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM public.users u
            WHERE u.id = green_points_discounts.user_id
              AND lower(u.email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
        )
    );

-- ----------------------------------------------------------------------------
-- HELPER INTERNO: SALDO ACTUAL DE PUNTOS (NUNCA NEGATIVO)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_user_green_points_balance(p_user_id BIGINT)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT GREATEST(0, COALESCE(SUM(points), 0)::INTEGER)
    FROM public.green_point_ledger
    WHERE user_id = p_user_id;
$$;

-- ----------------------------------------------------------------------------
-- B4 & B6: SINCRONIZACIÓN TRANSACCIONAL DE PUNTOS POR USUARIO
-- - Suma puntos al terminar la reserva solo si hubo check-in y no fue cancelada/reembolsada.
-- - Descuenta puntos si una reserva que sumó puntos luego se cancela/reembolsa (sin saldo negativo).
-- - Reintegra puntos canjeados si una reserva con descuento se cancela/reembolsa.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_user_green_points(p_user_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cfg RECORD;
    v_now_ar TIMESTAMP;
    v_today DATE;
    v_now_time TIME;
    v_res RECORD;
    v_entry RECORD;
    v_balance INTEGER;
    v_deduct INTEGER;
    v_restore INTEGER;
BEGIN
    IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
        RETURN;
    END IF;

    SELECT * INTO v_cfg FROM public.green_points_config WHERE id = 1;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    v_now_ar := NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires';
    v_today := v_now_ar::DATE;
    v_now_time := v_now_ar::TIME;

    -- 1. Acreditar puntos por reservas terminadas con check-in validado
    FOR v_res IN
        SELECT r.id, r.booking_code, p.name AS parking_name
        FROM public.reservations r
        JOIN public.parkings p ON p.id = r.parking_id
        WHERE r.user_id = p_user_id
          AND r.check_in_time IS NOT NULL
          AND r.status <> 'cancelled'
          AND COALESCE(r.payment_status, 'paid') <> 'refunded'
          AND (
              r.status = 'completed'
              OR r.date < v_today
              OR (r.date = v_today AND r.end_time <= v_now_time)
          )
          AND NOT EXISTS (
              SELECT 1
              FROM public.green_point_ledger l
              WHERE l.reservation_id = r.id
                AND l.transaction_type = 'earned'
          )
    LOOP
        INSERT INTO public.green_point_ledger (
            user_id,
            reservation_id,
            points,
            km_saved,
            co2_saved_kg,
            transaction_type,
            reason
        )
        VALUES (
            p_user_id,
            v_res.id,
            v_cfg.points_per_reservation,
            v_cfg.km_saved_per_reservation,
            v_cfg.co2_saved_kg_per_reservation,
            'earned',
            'Reserva completada con check-in en ' || v_res.parking_name || ' (' || v_res.booking_code || ')'
        )
        ON CONFLICT DO NOTHING;
    END LOOP;

    -- 2. Descontar puntos de reservas que sumaron pero fueron canceladas o reembolsadas (sin saldo negativo)
    FOR v_entry IN
        SELECT l.id, l.reservation_id, l.points, l.km_saved, l.co2_saved_kg, r.booking_code
        FROM public.green_point_ledger l
        JOIN public.reservations r ON r.id = l.reservation_id
        WHERE l.user_id = p_user_id
          AND l.transaction_type = 'earned'
          AND l.reservation_id IS NOT NULL
          AND (r.status = 'cancelled' OR COALESCE(r.payment_status, '') = 'refunded')
          AND NOT EXISTS (
              SELECT 1
              FROM public.green_point_ledger l2
              WHERE l2.reservation_id = l.reservation_id
                AND l2.transaction_type = 'refunded'
          )
    LOOP
        v_balance := public.get_user_green_points_balance(p_user_id);
        v_deduct := LEAST(GREATEST(0, v_entry.points), v_balance);

        INSERT INTO public.green_point_ledger (
            user_id,
            reservation_id,
            points,
            km_saved,
            co2_saved_kg,
            transaction_type,
            reason
        )
        VALUES (
            p_user_id,
            v_entry.reservation_id,
            -v_deduct,
            -v_entry.km_saved,
            -v_entry.co2_saved_kg,
            'refunded',
            CASE
                WHEN v_deduct > 0 THEN 'Puntos descontados por cancelación/reembolso de reserva ' || v_entry.booking_code
                ELSE 'Reserva cancelada/reembolsada ' || v_entry.booking_code || ' (saldo en 0, sin saldo negativo)'
            END
        )
        ON CONFLICT DO NOTHING;
    END LOOP;

    -- 3. Reintegrar puntos canjeados si la reserva con descuento fue cancelada o reembolsada
    FOR v_entry IN
        SELECT l.id, l.reservation_id, l.points, r.booking_code
        FROM public.green_point_ledger l
        JOIN public.reservations r ON r.id = l.reservation_id
        WHERE l.user_id = p_user_id
          AND l.transaction_type = 'redeemed'
          AND l.reservation_id IS NOT NULL
          AND (r.status = 'cancelled' OR COALESCE(r.payment_status, '') = 'refunded')
          AND NOT EXISTS (
              SELECT 1
              FROM public.green_point_ledger l2
              WHERE l2.reservation_id = l.reservation_id
                AND l2.transaction_type = 'restored'
          )
    LOOP
        v_restore := GREATEST(0, ABS(v_entry.points));
        IF v_restore = 0 THEN
            v_restore := v_cfg.redemption_threshold;
        END IF;

        INSERT INTO public.green_point_ledger (
            user_id,
            reservation_id,
            points,
            km_saved,
            co2_saved_kg,
            transaction_type,
            reason
        )
        VALUES (
            p_user_id,
            v_entry.reservation_id,
            v_restore,
            0,
            0,
            'restored',
            'Reintegro de ' || v_restore || ' puntos por cancelación/reembolso de reserva ' || v_entry.booking_code
        )
        ON CONFLICT DO NOTHING;
    END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- BF1: TOTAL DONADO A CADA CAUSA (5% DE LA COMISIÓN DE PARKIA LEÍDA DE CONFIG)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_green_points_causes_summary()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cfg RECORD;
    v_total_revenue NUMERIC(14,2);
    v_parkia_commission NUMERIC(14,2);
    v_total_environment NUMERIC(14,2);
    v_total_inclusion NUMERIC(14,2);
BEGIN
    SELECT * INTO v_cfg FROM public.green_points_config WHERE id = 1;

    SELECT COALESCE(SUM(r.total_price), 0)
    INTO v_total_revenue
    FROM public.reservations r
    WHERE r.status IN ('confirmed', 'completed')
      AND COALESCE(r.payment_status, 'paid') <> 'refunded';

    v_parkia_commission := ROUND(v_total_revenue * (v_cfg.parkia_commission_percent / 100.0), 2);
    v_total_environment := ROUND(v_parkia_commission * (v_cfg.environment_cause_share_percent / 100.0), 2);
    v_total_inclusion := ROUND(v_parkia_commission * (v_cfg.inclusion_cause_share_percent / 100.0), 2);

    RETURN jsonb_build_object(
        'total_donated_environment', v_total_environment,
        'total_donated_inclusion', v_total_inclusion,
        'parkia_commission_percent', v_cfg.parkia_commission_percent,
        'cause_share_percent', v_cfg.environment_cause_share_percent,
        'causes', jsonb_build_array(
            jsonb_build_object(
                'id', 'ambiente',
                'name', 'Ambiente',
                'ong_options', jsonb_build_array('PlantArg', 'Plantarse'),
                'tagline', 'Plantación de árboles nativos de Argentina',
                'description', 'Apoyamos a ONGs ambientales para reforestar bosques nativos en Argentina, absorbiendo CO2 y regenerando la biodiversidad.',
                'total_donated', v_total_environment,
                'share_percent', v_cfg.environment_cause_share_percent
            ),
            jsonb_build_object(
                'id', 'inclusion',
                'name', 'Inclusión',
                'ong_options', jsonb_build_array('Fundación Rumbos', 'Acceso Ya', 'Fundación TINC'),
                'tagline', 'Accesibilidad universal para personas con discapacidad',
                'description', 'Apoyamos la accesibilidad para personas con discapacidad visual, auditiva e intelectual, eliminando barreras en la movilidad y los estacionamientos.',
                'total_donated', v_total_inclusion,
                'share_percent', v_cfg.inclusion_cause_share_percent
            )
        )
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- B2.1 VISTA SQL: RESUMEN POR USUARIO (SALDO, FALTANTE, DISPONIBILIDAD, KM, CO2)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_user_green_points_summary AS
SELECT
    u.id AS user_id,
    u.email,
    GREATEST(0, COALESCE(SUM(l.points), 0))::INTEGER AS balance,
    CASE
        WHEN GREATEST(0, COALESCE(SUM(l.points), 0)) >= cfg.redemption_threshold THEN 0
        ELSE (cfg.redemption_threshold - GREATEST(0, COALESCE(SUM(l.points), 0)))::INTEGER
    END AS points_to_next_discount,
    (GREATEST(0, COALESCE(SUM(l.points), 0)) >= cfg.redemption_threshold) AS has_discount_available,
    GREATEST(0, COALESCE(SUM(l.km_saved), 0))::NUMERIC(10,1) AS km_saved,
    GREATEST(0, COALESCE(SUM(l.co2_saved_kg), 0))::NUMERIC(10,1) AS co2_saved_kg,
    GREATEST(
        0,
        COUNT(*) FILTER (WHERE l.transaction_type = 'earned') -
        COUNT(*) FILTER (WHERE l.transaction_type = 'refunded' AND l.reservation_id IS NOT NULL)
    )::INTEGER AS completed_direct_trips
FROM public.users u
CROSS JOIN public.green_points_config cfg
LEFT JOIN public.green_point_ledger l ON l.user_id = u.id
WHERE cfg.id = 1
GROUP BY u.id, u.email, cfg.redemption_threshold;

-- ----------------------------------------------------------------------------
-- B2.2 FUNCIÓN RPC: RESUMEN COMPLETO PARA EL FRONTEND (SALDO, HISTORIAL, CAUSAS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_user_green_points_summary(p_user_id BIGINT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cfg RECORD;
    v_user_id BIGINT := p_user_id;
    v_jwt_email TEXT;
    v_balance INTEGER := 0;
    v_has_discount BOOLEAN := FALSE;
    v_points_to_next INTEGER := 0;
    v_km_saved NUMERIC(10,1) := 0.0;
    v_co2_saved NUMERIC(10,1) := 0.0;
    v_completed_trips INTEGER := 0;
    v_history JSONB := '[]'::JSONB;
    v_causes JSONB;
BEGIN
    SELECT * INTO v_cfg FROM public.green_points_config WHERE id = 1;

    IF v_user_id IS NULL THEN
        v_jwt_email := COALESCE(auth.jwt() ->> 'email', '');
        IF v_jwt_email <> '' THEN
            SELECT id INTO v_user_id
            FROM public.users
            WHERE lower(email) = lower(v_jwt_email)
            LIMIT 1;
        END IF;
    END IF;

    v_causes := public.get_green_points_causes_summary();

    IF v_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = v_user_id) THEN
        RETURN jsonb_build_object(
            'balance', 0,
            'points_to_next_discount', v_cfg.redemption_threshold,
            'has_discount_available', false,
            'discount_percent', v_cfg.discount_percent,
            'redemption_threshold', v_cfg.redemption_threshold,
            'km_saved', 0.0,
            'co2_saved_kg', 0.0,
            'completed_direct_trips', 0,
            'history', '[]'::JSONB,
            'causes', v_causes
        );
    END IF;

    PERFORM public.sync_user_green_points(v_user_id);

    SELECT
        GREATEST(0, COALESCE(SUM(points), 0))::INTEGER,
        GREATEST(0, COALESCE(SUM(km_saved), 0))::NUMERIC(10,1),
        GREATEST(0, COALESCE(SUM(co2_saved_kg), 0))::NUMERIC(10,1),
        GREATEST(
            0,
            COUNT(*) FILTER (WHERE transaction_type = 'earned') -
            COUNT(*) FILTER (WHERE transaction_type = 'refunded' AND reservation_id IS NOT NULL)
        )::INTEGER
    INTO v_balance, v_km_saved, v_co2_saved, v_completed_trips
    FROM public.green_point_ledger
    WHERE user_id = v_user_id;

    v_has_discount := v_balance >= v_cfg.redemption_threshold;
    v_points_to_next := CASE WHEN v_has_discount THEN 0 ELSE (v_cfg.redemption_threshold - v_balance) END;

    SELECT COALESCE(jsonb_agg(item), '[]'::JSONB)
    INTO v_history
    FROM (
        SELECT jsonb_build_object(
            'id', l.id,
            'points', l.points,
            'km_saved', l.km_saved,
            'co2_saved_kg', l.co2_saved_kg,
            'transaction_type', l.transaction_type,
            'transaction_type_display', CASE l.transaction_type
                WHEN 'earned' THEN 'Puntos sumados por reserva'
                WHEN 'redeemed' THEN 'Puntos canjeados por descuento'
                WHEN 'refunded' THEN 'Puntos descontados por reembolso/cancelación'
                WHEN 'restored' THEN 'Puntos devueltos por cancelación'
                ELSE 'Ajuste manual'
            END,
            'description', l.reason,
            'created_at', to_char(l.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD HH24:MI'),
            'booking_code', r.booking_code,
            'parking_name', p.name
        ) AS item
        FROM public.green_point_ledger l
        LEFT JOIN public.reservations r ON r.id = l.reservation_id
        LEFT JOIN public.parkings p ON p.id = r.parking_id
        WHERE l.user_id = v_user_id
        ORDER BY l.created_at DESC, l.id DESC
        LIMIT 50
    ) sub;

    RETURN jsonb_build_object(
        'balance', v_balance,
        'points_to_next_discount', v_points_to_next,
        'has_discount_available', v_has_discount,
        'discount_percent', v_cfg.discount_percent,
        'redemption_threshold', v_cfg.redemption_threshold,
        'km_saved', v_km_saved,
        'co2_saved_kg', v_co2_saved,
        'completed_direct_trips', v_completed_trips,
        'history', v_history,
        'causes', v_causes
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- F3 HELPER RPC: PREVISUALIZAR DESCUENTO ANTES DE CONFIRMAR RESERVA
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.preview_green_points_discount(
    p_user_id BIGINT,
    p_original_price NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cfg RECORD;
    v_balance INTEGER := 0;
    v_eligible BOOLEAN := FALSE;
    v_discount_amount NUMERIC(10,2) := 0;
    v_final_price NUMERIC(10,2);
BEGIN
    SELECT * INTO v_cfg FROM public.green_points_config WHERE id = 1;
    v_final_price := ROUND(COALESCE(p_original_price, 0), 2);

    IF p_user_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
        PERFORM public.sync_user_green_points(p_user_id);
        v_balance := public.get_user_green_points_balance(p_user_id);
        v_eligible := v_balance >= v_cfg.redemption_threshold;
    END IF;

    IF v_eligible THEN
        v_discount_amount := ROUND(v_final_price * (v_cfg.discount_percent / 100.0), 2);
        v_final_price := v_final_price - v_discount_amount;
    END IF;

    RETURN jsonb_build_object(
        'eligible', v_eligible,
        'user_balance', v_balance,
        'threshold', v_cfg.redemption_threshold,
        'discount_percent', v_cfg.discount_percent,
        'original_price', ROUND(COALESCE(p_original_price, 0), 2),
        'discount_amount', v_discount_amount,
        'final_price', v_final_price
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- HELPER RPC: OBTENER DESCUENTOS DE RESERVAS PARA ENRIQUECER LISTADOS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_green_points_discounts_map(
    p_reservation_ids BIGINT[] DEFAULT NULL,
    p_user_id BIGINT DEFAULT NULL
)
RETURNS TABLE (
    reservation_id BIGINT,
    points_redeemed INTEGER,
    original_price NUMERIC(10,2),
    discount_amount NUMERIC(10,2),
    discount_percent NUMERIC(5,2),
    final_price NUMERIC(10,2),
    owner_payout_amount NUMERIC(10,2),
    platform_commission_amount NUMERIC(10,2)
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        d.reservation_id,
        d.points_redeemed,
        d.original_price,
        d.discount_amount,
        d.discount_percent,
        d.final_price,
        d.owner_payout_amount,
        d.platform_commission_amount
    FROM public.green_points_discounts d
    WHERE (p_user_id IS NULL OR d.user_id = p_user_id)
      AND (p_reservation_ids IS NULL OR d.reservation_id = ANY(p_reservation_ids));
$$;

-- ----------------------------------------------------------------------------
-- HELPER INTERNO: SERIALIZAR RESERVA COMPLETA CON DETALLE DE DESCUENTO
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.build_reservation_json(p_reservation_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_res JSONB;
BEGIN
    SELECT jsonb_build_object(
        'id', r.id,
        'booking_code', r.booking_code,
        'user', r.user_id,
        'user_name', COALESCE(u.first_name || ' ' || u.last_name, 'Conductor'),
        'user_email', COALESCE(u.email, ''),
        'parking', r.parking_id,
        'parking_name', p.name,
        'parking_address', p.address,
        'parking_city', p.city,
        'parking_phone', COALESCE(p.phone, ''),
        'parking_image_url', COALESCE(p.image_url, ''),
        'parking_latitude', p.latitude,
        'parking_longitude', p.longitude,
        'space', r.space_id,
        'space_code', COALESCE(ps.code, 'P-01'),
        'space_floor', COALESCE(ps.floor, 'PB'),
        'vehicle_plate', r.vehicle_plate,
        'vehicle_model', COALESCE(r.vehicle_model, 'Auto Particular'),
        'date', r.date,
        'start_time', r.start_time,
        'end_time', r.end_time,
        'total_hours', r.total_hours,
        'total_price', r.total_price,
        'status', r.status,
        'cancellation_reason', r.cancellation_reason,
        'check_in_time', r.check_in_time,
        'check_out_time', r.check_out_time,
        'has_check_in', (r.check_in_time IS NOT NULL),
        'payment_method', r.payment_method,
        'payment_status', r.payment_status,
        'staff_notes', COALESCE(r.staff_notes, ''),
        'created_at', r.created_at,
        'updated_at', r.updated_at,
        'green_points_discount', CASE
            WHEN d.id IS NOT NULL THEN jsonb_build_object(
                'points_redeemed', d.points_redeemed,
                'original_price', d.original_price,
                'discount_amount', d.discount_amount,
                'discount_percent', d.discount_percent,
                'final_price', d.final_price
            )
            ELSE NULL
        END
    )
    INTO v_res
    FROM public.reservations r
    JOIN public.parkings p ON p.id = r.parking_id
    LEFT JOIN public.parking_spaces ps ON ps.id = r.space_id
    LEFT JOIN public.users u ON u.id = r.user_id
    LEFT JOIN public.green_points_discounts d ON d.reservation_id = r.id
    WHERE r.id = p_reservation_id;

    RETURN v_res;
END;
$$;

-- ----------------------------------------------------------------------------
-- B3.2 HELPER INTERNO TRANSACCIONAL: APLICAR DESCUENTO SI SALDO >= UMBRAL
-- Bloquea la fila del usuario FOR UPDATE para evitar dobles descuentos concurrentes.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_green_points_discount_to_reservation(
    p_user_id BIGINT,
    p_reservation_id BIGINT,
    p_booking_code TEXT,
    p_original_price NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cfg RECORD;
    v_balance INTEGER := 0;
    v_discount_amount NUMERIC(10,2) := 0;
    v_final_price NUMERIC(10,2);
    v_owner_payout NUMERIC(10,2);
    v_platform_commission NUMERIC(10,2);
BEGIN
    SELECT * INTO v_cfg FROM public.green_points_config WHERE id = 1;
    v_final_price := ROUND(p_original_price, 2);

    IF p_user_id IS NULL THEN
        RETURN jsonb_build_object('applied', false, 'final_price', v_final_price);
    END IF;

    -- Bloqueo pesimista sobre el usuario para evitar condiciones de carrera (doble descuento)
    PERFORM 1 FROM public.users WHERE id = p_user_id FOR UPDATE;
    PERFORM public.sync_user_green_points(p_user_id);

    v_balance := public.get_user_green_points_balance(p_user_id);

    IF v_balance < v_cfg.redemption_threshold THEN
        RETURN jsonb_build_object('applied', false, 'final_price', v_final_price);
    END IF;

    v_discount_amount := ROUND(p_original_price * (v_cfg.discount_percent / 100.0), 2);
    v_final_price := ROUND(p_original_price - v_discount_amount, 2);
    v_owner_payout := ROUND(p_original_price * ((100.0 - v_cfg.parkia_commission_percent) / 100.0), 2);
    v_platform_commission := ROUND(v_final_price - v_owner_payout, 2);

    UPDATE public.reservations
    SET total_price = v_final_price,
        commission_rate = v_cfg.parkia_commission_percent,
        updated_at = NOW()
    WHERE id = p_reservation_id;

    INSERT INTO public.green_points_discounts (
        reservation_id,
        user_id,
        points_redeemed,
        original_price,
        discount_amount,
        discount_percent,
        final_price,
        owner_payout_amount,
        platform_commission_amount
    )
    VALUES (
        p_reservation_id,
        p_user_id,
        v_cfg.redemption_threshold,
        ROUND(p_original_price, 2),
        v_discount_amount,
        v_cfg.discount_percent,
        v_final_price,
        v_owner_payout,
        v_platform_commission
    );

    INSERT INTO public.green_point_ledger (
        user_id,
        reservation_id,
        points,
        km_saved,
        co2_saved_kg,
        transaction_type,
        reason
    )
    VALUES (
        p_user_id,
        p_reservation_id,
        -v_cfg.redemption_threshold,
        0,
        0,
        'redeemed',
        'Descuento automático del ' || v_cfg.discount_percent || '% en reserva ' || p_booking_code
    );

    RETURN jsonb_build_object(
        'applied', true,
        'original_price', ROUND(p_original_price, 2),
        'discount_amount', v_discount_amount,
        'discount_percent', v_cfg.discount_percent,
        'final_price', v_final_price,
        'points_redeemed', v_cfg.redemption_threshold
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- B3.3 CONFIRMAR RESERVA CON LOCK + DESCUENTO AUTOMÁTICO TRANSACCIONAL
-- Mantiene exactamente la firma de 20261113_space_locking_system.sql
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.confirm_reservation_with_lock(
    p_lock_id BIGINT,
    p_session_id TEXT,
    p_user_id BIGINT,
    p_vehicle_plate TEXT,
    p_vehicle_model TEXT DEFAULT 'Auto Particular',
    p_payment_method TEXT DEFAULT 'Mercado Pago',
    p_payment_status TEXT DEFAULT 'paid',
    p_reservation_status TEXT DEFAULT 'confirmed'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_lock RECORD;
    v_parking RECORD;
    v_cfg RECORD;
    v_hours NUMERIC(6,2);
    v_original_price NUMERIC(10,2);
    v_booking_code VARCHAR(20);
    v_reservation_id BIGINT;
BEGIN
    PERFORM public.cleanup_expired_locks();
    SELECT * INTO v_cfg FROM public.green_points_config WHERE id = 1;

    IF p_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
        p_user_id := NULL;
    END IF;

    SELECT * INTO v_lock
    FROM public.space_locks
    WHERE id = p_lock_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'LOCK_NOT_FOUND',
            'message', 'El bloqueo de la plaza no existe o fue liberado.'
        );
    END IF;

    IF v_lock.status <> 'active' THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'LOCK_INACTIVE',
            'message', 'El bloqueo ya no se encuentra activo.'
        );
    END IF;

    IF v_lock.expires_at < NOW() THEN
        UPDATE public.space_locks SET status = 'expired', updated_at = NOW() WHERE id = p_lock_id;
        UPDATE public.parking_spaces SET status = 'available' WHERE id = v_lock.space_id AND status = 'locked';
        RETURN jsonb_build_object(
            'success', false,
            'code', 'LOCK_EXPIRED',
            'message', 'El tiempo de 5 minutos para completar la reserva ha expirado. Por favor, selecciona una plaza nuevamente.'
        );
    END IF;

    IF v_lock.session_id <> p_session_id AND (p_user_id IS NULL OR v_lock.user_id <> p_user_id) THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'LOCK_FORBIDDEN',
            'message', 'No tienes permiso para confirmar este bloqueo.'
        );
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.reservations
        WHERE space_id = v_lock.space_id
          AND date = v_lock.date
          AND status IN ('pending', 'confirmed')
          AND start_time < v_lock.end_time
          AND end_time > v_lock.start_time
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'ALREADY_RESERVED',
            'message', 'Esta plaza ya cuenta con una reserva confirmada en este horario.'
        );
    END IF;

    SELECT * INTO v_parking FROM public.parkings WHERE id = v_lock.parking_id;

    v_hours := EXTRACT(EPOCH FROM (v_lock.end_time - v_lock.start_time)) / 3600.0;
    IF v_hours < 0.5 THEN
        v_hours := 1.0;
    END IF;

    v_original_price := ROUND(v_hours * v_parking.price_per_hour, 2);
    v_booking_code := 'PK-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

    IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
        SELECT id INTO p_user_id FROM public.users ORDER BY id ASC LIMIT 1;
    END IF;

    INSERT INTO public.reservations (
        booking_code,
        user_id,
        parking_id,
        space_id,
        vehicle_plate,
        vehicle_model,
        date,
        start_time,
        end_time,
        total_hours,
        total_price,
        status,
        payment_method,
        payment_status,
        commission_rate,
        created_at,
        updated_at
    ) VALUES (
        v_booking_code,
        p_user_id,
        v_lock.parking_id,
        v_lock.space_id,
        upper(trim(p_vehicle_plate)),
        COALESCE(NULLIF(trim(p_vehicle_model), ''), 'Auto Particular'),
        v_lock.date,
        v_lock.start_time,
        v_lock.end_time,
        v_hours,
        v_original_price,
        p_reservation_status,
        p_payment_method,
        p_payment_status,
        v_cfg.parkia_commission_percent,
        NOW(),
        NOW()
    )
    RETURNING id INTO v_reservation_id;

    -- Descuento automático transaccional del 10% si el usuario tiene >= umbral puntos
    PERFORM public.apply_green_points_discount_to_reservation(
        p_user_id,
        v_reservation_id,
        v_booking_code,
        v_original_price
    );

    UPDATE public.space_locks
    SET status = 'converted',
        updated_at = NOW()
    WHERE id = p_lock_id;

    UPDATE public.parking_spaces
    SET status = 'reserved'
    WHERE id = v_lock.space_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', '¡Reserva confirmada con éxito!',
        'reservation', public.build_reservation_json(v_reservation_id)
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- B3.4 CREAR RESERVA DIRECTA SIN LOCK + DESCUENTO AUTOMÁTICO TRANSACCIONAL
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_reservation_with_green_points(
    p_user_id BIGINT,
    p_parking_id BIGINT,
    p_space_id BIGINT DEFAULT NULL,
    p_vehicle_plate TEXT DEFAULT '',
    p_vehicle_model TEXT DEFAULT 'Auto Particular',
    p_date DATE DEFAULT CURRENT_DATE,
    p_start_time TIME DEFAULT '10:00:00',
    p_end_time TIME DEFAULT '12:00:00',
    p_payment_method TEXT DEFAULT 'Mercado Pago',
    p_payment_status TEXT DEFAULT 'paid',
    p_reservation_status TEXT DEFAULT 'confirmed'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cfg RECORD;
    v_parking RECORD;
    v_space_id BIGINT := p_space_id;
    v_hours NUMERIC(6,2);
    v_original_price NUMERIC(10,2);
    v_booking_code VARCHAR(20);
    v_reservation_id BIGINT;
BEGIN
    SELECT * INTO v_cfg FROM public.green_points_config WHERE id = 1;
    SELECT * INTO v_parking FROM public.parkings WHERE id = p_parking_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Estacionamiento no encontrado.');
    END IF;

    IF p_end_time <= p_start_time THEN
        RETURN jsonb_build_object('success', false, 'message', 'La hora de salida debe ser posterior a la de entrada.');
    END IF;

    IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
        SELECT id INTO p_user_id FROM public.users ORDER BY id ASC LIMIT 1;
    END IF;

    IF v_space_id IS NULL THEN
        SELECT ps.id
        INTO v_space_id
        FROM public.parking_spaces ps
        WHERE ps.parking_id = p_parking_id
          AND ps.status <> 'maintenance'
          AND NOT EXISTS (
              SELECT 1 FROM public.reservations r
              WHERE r.space_id = ps.id
                AND r.date = p_date
                AND r.status IN ('pending', 'confirmed')
                AND r.start_time < p_end_time
                AND r.end_time > p_start_time
          )
        ORDER BY CASE WHEN ps.space_type = 'disabled' THEN 1 ELSE 0 END, ps.id ASC
        LIMIT 1;
    END IF;

    IF v_space_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'No hay plazas disponibles para esa franja horaria.');
    END IF;

    PERFORM 1 FROM public.parking_spaces WHERE id = v_space_id FOR UPDATE;

    IF EXISTS (
        SELECT 1 FROM public.reservations
        WHERE space_id = v_space_id
          AND date = p_date
          AND status IN ('pending', 'confirmed')
          AND start_time < p_end_time
          AND end_time > p_start_time
    ) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Esta plaza ya cuenta con una reserva confirmada para este horario.');
    END IF;

    v_hours := EXTRACT(EPOCH FROM (p_end_time - p_start_time)) / 3600.0;
    IF v_hours < 0.5 THEN
        v_hours := 1.0;
    END IF;

    v_original_price := ROUND(v_hours * v_parking.price_per_hour, 2);
    v_booking_code := 'PK-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

    INSERT INTO public.reservations (
        booking_code,
        user_id,
        parking_id,
        space_id,
        vehicle_plate,
        vehicle_model,
        date,
        start_time,
        end_time,
        total_hours,
        total_price,
        status,
        payment_method,
        payment_status,
        commission_rate,
        created_at,
        updated_at
    ) VALUES (
        v_booking_code,
        p_user_id,
        p_parking_id,
        v_space_id,
        upper(trim(p_vehicle_plate)),
        COALESCE(NULLIF(trim(p_vehicle_model), ''), 'Auto Particular'),
        p_date,
        p_start_time,
        p_end_time,
        v_hours,
        v_original_price,
        p_reservation_status,
        p_payment_method,
        p_payment_status,
        v_cfg.parkia_commission_percent,
        NOW(),
        NOW()
    )
    RETURNING id INTO v_reservation_id;

    PERFORM public.apply_green_points_discount_to_reservation(
        p_user_id,
        v_reservation_id,
        v_booking_code,
        v_original_price
    );

    UPDATE public.parking_spaces SET status = 'reserved' WHERE id = v_space_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Reserva creada exitosamente en Supabase.',
        'reservation', public.build_reservation_json(v_reservation_id)
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- B4: CANCELAR / REEMBOLSAR RESERVA CON REVERSIÓN SEGURA DE PUNTOS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_reservation_with_green_points(
    p_reservation_id BIGINT,
    p_reason TEXT DEFAULT 'Cancelado por usuario'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_res RECORD;
    v_is_paid BOOLEAN;
    v_new_payment_status TEXT;
    v_msg TEXT;
BEGIN
    SELECT * INTO v_res
    FROM public.reservations
    WHERE id = p_reservation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Reserva no encontrada.');
    END IF;

    IF v_res.status = 'completed' THEN
        RETURN jsonb_build_object('success', false, 'message', 'No se puede cancelar una reserva que ya ha finalizado.');
    END IF;

    v_is_paid := COALESCE(v_res.payment_status, '') = 'paid';
    v_new_payment_status := CASE WHEN v_is_paid THEN 'refunded' ELSE COALESCE(v_res.payment_status, 'pending') END;

    UPDATE public.reservations
    SET status = 'cancelled',
        payment_status = v_new_payment_status,
        cancellation_reason = COALESCE(NULLIF(trim(p_reason), ''), 'Cancelado por usuario'),
        updated_at = NOW()
    WHERE id = p_reservation_id;

    IF v_res.space_id IS NOT NULL THEN
        UPDATE public.parking_spaces SET status = 'available' WHERE id = v_res.space_id;
    END IF;

    PERFORM public.sync_user_green_points(v_res.user_id);

    v_msg := CASE
        WHEN v_is_paid THEN 'Reserva cancelada con éxito. Reembolso del 100% procesado a tu cuenta.'
        ELSE 'Reserva cancelada correctamente.'
    END;

    RETURN jsonb_build_object(
        'success', true,
        'refunded', v_is_paid,
        'message', v_msg,
        'reservation', public.build_reservation_json(p_reservation_id)
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- B5: CHECK-IN (RECHAZA RESERVAS CANCELADAS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_in_reservation(
    p_reservation_id BIGINT,
    p_notes TEXT DEFAULT '',
    p_payment_method TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_res RECORD;
BEGIN
    SELECT * INTO v_res
    FROM public.reservations
    WHERE id = p_reservation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND', 'message', 'Reserva no encontrada.');
    END IF;

    IF v_res.status = 'cancelled' THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'RESERVATION_CANCELLED',
            'message', 'No se puede registrar el ingreso de una reserva cancelada.'
        );
    END IF;

    UPDATE public.reservations
    SET check_in_time = COALESCE(check_in_time, NOW()),
        status = CASE WHEN status = 'completed' THEN 'completed' ELSE 'confirmed' END,
        payment_method = COALESCE(NULLIF(trim(p_payment_method), ''), payment_method),
        payment_status = CASE WHEN NULLIF(trim(p_payment_method), '') IS NOT NULL THEN 'paid' ELSE payment_status END,
        staff_notes = COALESCE(NULLIF(trim(p_notes), ''), staff_notes),
        updated_at = NOW()
    WHERE id = p_reservation_id;

    IF v_res.space_id IS NOT NULL THEN
        UPDATE public.parking_spaces SET status = 'occupied' WHERE id = v_res.space_id;
    END IF;

    PERFORM public.sync_user_green_points(v_res.user_id);

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Ingreso registrado exitosamente.',
        'reservation', public.build_reservation_json(p_reservation_id)
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- B6: CHECK-OUT (TERMINA RESERVA Y ACREDITA PUNTOS SOLO SI HUBO CHECK-IN)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_out_reservation(
    p_reservation_id BIGINT,
    p_notes TEXT DEFAULT '',
    p_payment_method TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_res RECORD;
BEGIN
    SELECT * INTO v_res
    FROM public.reservations
    WHERE id = p_reservation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'code', 'NOT_FOUND', 'message', 'Reserva no encontrada.');
    END IF;

    IF v_res.status = 'cancelled' THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'RESERVATION_CANCELLED',
            'message', 'No se puede registrar el egreso de una reserva cancelada.'
        );
    END IF;

    UPDATE public.reservations
    SET check_out_time = COALESCE(check_out_time, NOW()),
        status = 'completed',
        payment_method = COALESCE(NULLIF(trim(p_payment_method), ''), payment_method, 'Mercado Pago'),
        payment_status = CASE WHEN COALESCE(payment_status, '') = 'refunded' THEN 'refunded' ELSE 'paid' END,
        staff_notes = COALESCE(NULLIF(trim(p_notes), ''), staff_notes),
        updated_at = NOW()
    WHERE id = p_reservation_id;

    IF v_res.space_id IS NOT NULL THEN
        UPDATE public.parking_spaces SET status = 'available' WHERE id = v_res.space_id;
    END IF;

    -- Solo acreditará puntos si check_in_time IS NOT NULL, y nunca dos veces (unique index)
    PERFORM public.sync_user_green_points(v_res.user_id);

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Egreso y cobro registrado exitosamente.',
        'reservation', public.build_reservation_json(p_reservation_id)
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- F5: CAMBIO DE ESTADO ADMIN DESDE SUPABASE (SIN DEPENDER DE DJANGO)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.change_reservation_status(
    p_reservation_id BIGINT,
    p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_res RECORD;
BEGIN
    IF p_status NOT IN ('pending', 'confirmed', 'completed', 'cancelled') THEN
        RETURN jsonb_build_object('success', false, 'message', 'Estado no válido.');
    END IF;

    IF p_status = 'cancelled' THEN
        RETURN public.cancel_reservation_with_green_points(p_reservation_id, 'Cancelada por el administrador / operador');
    END IF;

    SELECT * INTO v_res
    FROM public.reservations
    WHERE id = p_reservation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Reserva no encontrada.');
    END IF;

    UPDATE public.reservations
    SET status = p_status,
        check_out_time = CASE WHEN p_status = 'completed' THEN COALESCE(check_out_time, NOW()) ELSE check_out_time END,
        updated_at = NOW()
    WHERE id = p_reservation_id;

    IF p_status = 'completed' AND v_res.space_id IS NOT NULL THEN
        UPDATE public.parking_spaces SET status = 'available' WHERE id = v_res.space_id;
    END IF;

    PERFORM public.sync_user_green_points(v_res.user_id);

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Estado de reserva actualizado a ' || p_status || '.',
        'reservation', public.build_reservation_json(p_reservation_id)
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- TRIGGERS DE INTEGRIDAD EN RESERVATIONS (B4, B5, B6)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_checkin_on_cancelled_reservation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'cancelled' AND NEW.check_in_time IS NOT NULL AND (
        TG_OP = 'INSERT'
        OR OLD.check_in_time IS NULL
        OR NEW.check_in_time IS DISTINCT FROM OLD.check_in_time
    ) THEN
        RAISE EXCEPTION 'No se puede registrar el ingreso (check-in) de una reserva cancelada.';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_checkin_on_cancelled ON public.reservations;
CREATE TRIGGER trg_prevent_checkin_on_cancelled
BEFORE INSERT OR UPDATE ON public.reservations
FOR EACH ROW
EXECUTE FUNCTION public.prevent_checkin_on_cancelled_reservation();

CREATE OR REPLACE FUNCTION public.trg_sync_green_points_on_reservation_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.sync_user_green_points(NEW.user_id);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_green_points_after_res_update ON public.reservations;
CREATE TRIGGER trg_sync_green_points_after_res_update
AFTER UPDATE OF status, payment_status, check_in_time, check_out_time ON public.reservations
FOR EACH ROW
EXECUTE FUNCTION public.trg_sync_green_points_on_reservation_change();

-- ----------------------------------------------------------------------------
-- PERMISOS PARA EL CLIENTE SUPABASE (anon / authenticated)
-- ----------------------------------------------------------------------------
GRANT SELECT ON public.green_points_config TO anon, authenticated;
GRANT SELECT ON public.v_user_green_points_summary TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_user_green_points_balance(BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_user_green_points(BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_green_points_causes_summary() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_green_points_summary(BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.preview_green_points_discount(BIGINT, NUMERIC) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_green_points_discounts_map(BIGINT[], BIGINT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_reservation_with_lock(BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_reservation_with_green_points(BIGINT, BIGINT, BIGINT, TEXT, TEXT, DATE, TIME, TIME, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_reservation_with_green_points(BIGINT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_reservation(BIGINT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_out_reservation(BIGINT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.change_reservation_status(BIGINT, TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- SINCRONIZACIÓN INICIAL DE USUARIOS EXISTENTES (IDEMPOTENTE)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_uid BIGINT;
BEGIN
    FOR v_uid IN SELECT id FROM public.users LOOP
        PERFORM public.sync_user_green_points(v_uid);
    END LOOP;
END $$;
