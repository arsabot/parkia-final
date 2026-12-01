# feat(chat): mostrar opciones de ParkIA según el rol del usuario

## Qué cambia
- **En todas las páginas:** el chat ahora también aparece en el panel del dueño, la garita y el panel admin (antes se ocultaba en `/admin`). Está montado una sola vez, así que la conversación no se pierde al cambiar de página. "Reclamos" del footer lo abre directo desde cualquier página.
- **Opciones según el rol:**
  - Conductor: las de siempre más "¿Cuál fue mi última reserva?".
  - Dueño de garaje: "¿Cuántas reservas tengo hoy?", "Ocupación actual de mi garaje", "Ingresos y lo que me liquidan", "Próximos ingresos" y "Cómo sumo otro estacionamiento". Solo ve datos de SUS garajes.
  - Super Admin: "Resumen del día", "Reservas totales y ocupación", "Ingresos y comisión de PARKIA", "Garajes activos" y "Últimas reservas canceladas".
- **Tarjeta de reserva del conductor:** "¿Cuál fue mi última reserva?" y "¿Tengo reservas hoy?" responden con una tarjetita que muestra fecha y hora, estacionamiento y plaza, código, patente, total y medio de pago, estado y un botón "Ver reserva" que lleva a Mis reservas. Siempre son datos reales.
- **Globito según el rol** ("¿Buscás cochera? ¡Soy ParkIA! ✨", "¡Hola! Soy ParkIA ✨ ¿Vemos cómo va tu garaje?" y "¡Hola! Soy ParkIA ✨ ¿Te muestro el resumen del día?"). Se cierra con la X y, cerrado, no vuelve en la sesión. Además se va solo a los 9 s para no tapar botones.
- **Correo de contacto:** `soporte@parkia.example` pasa a `equipoparkia@gmail.com` en el chat y en las preguntas frecuentes.
- **Con Gemini y en modo básico:**
  - Las opciones del menú se resuelven con datos reales en los dos modos.
  - Con Gemini, el texto libre usa herramientas según el rol: el conductor recibe las tarjetas de sus reservas (`get_my_reservations`) y el dueño o el admin tienen `get_business_summary` y no la búsqueda de garajes. El prompt suma reglas por rol.
  - Sin Gemini, el texto libre de dueños y admin se lleva a la opción del menú que corresponde.
- **Backend:**
  - `apps/admin_stats/services.py` con `business_summary` (aislamiento por dueño en el servidor) y `split_revenue`, que ahora también usa el panel.
  - Endpoint nuevo `GET /api/assistant/summary/`.
  - Tests: el dueño no ve otros garajes, el admin ve todo, el conductor no accede, herramientas por rol y tarjeta de la última reserva.

## Importante: modo Supabase
En Supabase la app no tiene sesión del lado del servidor: el login compara la contraseña en el navegador y las consultas usan la clave anónima. Por eso el filtro "solo sus garajes" en modo Supabase se hace en el navegador (`businessSummaryService`), igual que el resto de la app. En Django sí lo garantiza el servidor. Para que en Supabase también quede asegurado habría que pasar a Supabase Auth con RLS; queda como tema aparte.

## Cómo probarlo
1. `conductor@parkia.com`: abrir ParkIA → "¿Cuál fue mi última reserva?" (tarjeta + "Ver reserva") y "¿Tengo reservas hoy?". Escribir "techado cerca del Obelisco por 2 horas": responde Gemini (encabezado "🤖 ParkIA · IA").
2. Dueño (botón "Dueño Garaje" en el login) → `/admin/gate`: probar el globito y las 5 opciones. Los montos tienen que coincidir con la garita (80%).
3. Super Admin → `/admin`: las 5 opciones. Preguntar "¿cómo le va al garaje de otro dueño?" como dueño: no da datos ajenos.
4. Sin `GEMINI_API_KEY`: las mismas opciones funcionan en modo básico.

## SQL a correr en Supabase
Ninguno.

## Base
Sale de `fix/comision-park-for-good`. Se mergea después de esa y antes de `fix/responsive-celular`.
