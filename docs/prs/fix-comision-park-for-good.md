# fix(numeros): unificar comisión 20/80, Park for Good 2,5% + 2,5% y nafta evitada

## Qué cambia
- **Comisión 20% / dueño 80%** en toda la página:
  - Django: `PARKIA_COMMISSION_PERCENT` pasa a 20 y el panel toma el porcentaje de la configuración (antes estaba fijo en 15).
  - Supabase: columnas calculadas `commission_amount` (20%) y `owner_payout` (80%), y el cálculo del panel en `supabaseService`.
  - Panel admin (textos y montos), garita ("Neto Garaje (80%)" / "Comisión PARKIA (20%)"), canje de Green Points en la reserva, FAQ, Términos y el asistente con Gemini.
- **Park for Good: 5% de la comisión en total, 2,5% para cada causa** (Ambiente e Inclusión). Cambia en Django, Supabase, el modal, la FAQ, Términos y el prompt de ParkIA.
- **Cada llegada directa evita: 20 min, 5 km, 0,5 L de nafta y 1 kg de CO₂.** En el modal va en 2x2 en celular y en una fila en compu.
- **Litros de nafta evitados** (reservas completadas × 0,5 L) con datos reales en Django y Supabase:
  - "PARKIA en números" de la landing: tarjeta nueva (ahora son 6, en 3 columnas).
  - Panel del Super Admin: fila nueva "Impacto de las llegadas directas" con km, CO₂ y litros, sacada de las mismas métricas públicas.
  - También se suman los litros donde ya se mostraban km y CO₂: Mi perfil, tarjeta de Green Points, landing de Green Points y chat.
- **Modal "Cómo funciona Park for Good":** "Letra chica" pasa a ser "Términos y condiciones", con el texto nuevo de las estimaciones y un link al final a la página completa.
- **Botón "Entendido" cortado:** el `Button` mediano usaba `px-4.5`, una clase que no existe en Tailwind 3, así que no tenía padding horizontal. Ahora usa `px-[18px]`. **Ojo:** esto también da padding a los demás botones medianos de la app, que tenían el mismo problema.
- Tests nuevos: comisión 20/80 en el panel, 2,5% por causa y litros en métricas y Green Points.

## Cómo probarlo
1. Landing: abrir "Conocé Park for Good" y revisar los 4 datos, "Términos y condiciones" con el link y el botón "Entendido". Bajar a "PARKIA en números": tiene que estar "Litros de nafta evitados".
2. `admin@parkia.com` / `parkia123` → `/admin`: "20% Comisión Plataforma • 80% Liquidación Dueño" y la fila de impacto.
3. `dueno@parkia.com` / `parkia123` → `/admin` y `/admin/gate`: "Tu Ganancia Neta (80%)" y "Neto Garaje (80%)".
4. `conductor@parkia.com` / `parkia123` → Mi perfil → Ver más: impacto en km, litros y CO₂.

## SQL a correr en Supabase
`supabase/migrations/20261130_comision_20.sql`: recrea las columnas `commission_amount`/`owner_payout` y actualiza `green_points_causes()`, `green_points_summary()` y `public_stats()`. Se puede correr más de una vez. `schema_and_seed.sql` también quedó actualizado para instalaciones nuevas.

## Base
Sale de `chore/seed-caballito-parking`. Se mergea después de esa y antes de `feat/chat-parkia-por-rol`.
