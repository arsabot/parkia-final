# fix(reservas): mostrar la plaza sin paréntesis vacíos cuando no tiene sector

## Qué cambia
- Si una plaza no tiene piso o sector, se muestra solo el código ("A02") en lugar de "A02 ()". Si lo tiene, sigue igual: "A02 (Planta Baja)".
- Helper nuevo `utils/space.ts` (`spaceLabel`), usado en:
  - la confirmación de la reserva;
  - la próxima reserva en Mis reservas;
  - la garita (reserva verificada por QR);
  - el título del detalle de plaza en el monitoreo de plazas.
- Selector de plazas al reservar: una plaza sin piso ya no muestra "P1" por error, y su texto para lectores de pantalla no queda con comas de más.

## Cómo probarlo
1. Reservar una plaza sin piso cargado y abrir la confirmación y Mis reservas: tiene que decir "A02", sin paréntesis.
2. Con una plaza con piso: "A02 (Planta Baja)", como siempre.
3. Dueño (`/admin/gate`): validar esa reserva por QR o código; la plaza se ve sin paréntesis.

## SQL a correr en Supabase
Ninguno.

## Base
Sale de `feat/matching-con-gemini`. Se mergea después de esa.
