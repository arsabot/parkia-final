# PARKIA — Plataforma Inteligente de Búsqueda y Reserva de Estacionamientos

<div align="center">
  <h3>"Encontrá tu lugar para estacionar antes de llegar."</h3>
  <p>Solución digital integral de movilidad urbana para conductores y administradores de estacionamientos.</p>
</div>

---

<div align="center">
  <img src="assets/preview.png" alt="Parkia Preview" width="100%" style="border-radius: 12px; margin: 16px 0; border: 1px solid rgba(255,255,255,0.1);" />
</div>

## 1. Problema y Solución

* **El Problema**: Los conductores en grandes ciudades pierden un promedio de 20 minutos por viaje buscando estacionamiento libre, generando congestión vehicular, gasto innecesario de combustible y estrés. Por su parte, los garajistas sufren de ocupación irregular y falta de digitalización.
* **La Solución PARKIA**: Una plataforma web moderna donde los conductores buscan, comparan y reservan su plaza de estacionamiento en tiempo real con geolocalización, confirmación instantánea con código único `PK-XXXXXX` y garantía de lugar. Para los propietarios de estacionamientos, un panel de control con métricas en tiempo real, gestión de plazas individuales (A01, B02...) y administración de tarifas y reservas.

---

## 2. Stack Tecnológico

### Frontend
* **Core**: React 18/19, TypeScript, Vite
* **Estilos & Diseño**: Tailwind CSS, Google Fonts (*Plus Jakarta Sans*, *Inter*)
* **Enrutamiento**: React Router v6
* **Iconografía**: Lucide React
* **Mapas**: Leaflet + React-Leaflet + OpenStreetMap & CartoDB tiles
* **Gráficos & Analítica**: Recharts
* **Efectos & UX**: Canvas-Confetti, Glassmorphism, Skeleton loaders, Toast notifications

### Backend
* **Lenguaje & Framework**: Python 3.14+, Django 5+, Django REST Framework (DRF)
* **Autenticación**: JSON Web Tokens (JWT) mediante `djangorestframework-simplejwt`
* **Seguridad & CORS**: `django-cors-headers`, `python-dotenv`
* **Base de Datos**: SQLite en desarrollo (preparado y compatible para PostgreSQL)
* **Testing**: Django Test Framework (13 tests unitarios y de integración)

---

## 3. Arquitectura del Proyecto

```
parkia/
├── backend/
│   ├── config/               # Configuración de Django (settings, urls, wsgi)
│   ├── apps/
│   │   ├── users/            # Modelo User custom, JWT Auth, Roles (driver, admin)
│   │   ├── parking/          # Modelos Parking, ParkingSpace, ParkingFavorite, Seed Command
│   │   ├── reservations/     # Motor de Reservas, validación de no-superposición, códigos PK-XXXXXX
│   │   ├── reviews/          # Reseñas y calificaciones con auto-cálculo
│   │   ├── admin_stats/      # Endpoints de agregados estadísticos y KPIs para Recharts
│   │   ├── claims/           # Gestión de reclamos y soporte
│   │   ├── pagos/            # Integración de pasarelas de pago y webhooks
│   │   └── green_points/     # Programa Park for Good: libro contable de puntos, impacto ambiental y causas
│   ├── requirements.txt      # Dependencias Python
│   ├── manage.py
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/       # Navbar, Footer, Button, Badge, Modal, Skeleton, EmptyState
│   │   │   ├── layout/       # Navbar y Footer responsive
│   │   │   ├── map/          # LeafletMap interactivo con pines de precios y popups
│   │   │   ├── parking/      # ParkingCard, FilterSidebar, AmenityBadge, RatingStars
│   │   │   ├── reservations/ # BookingModal, CancelModal, Ticket Card
│   │   │   ├── greenPoints/  # GreenPointsCard, ParkForGoodModal (impacto ecológico y causas)
│   │   │   └── admin/        # AdminSidebar, KPICard
│   │   ├── context/          # AuthContext, FavoritesContext, ToastContext
│   │   ├── pages/            # LandingPage, SearchPage, ParkingDetailPage, BookingConfirmationPage,
│   │   │                     # MyReservationsPage, FavoritesPage, LoginPage, RegisterPage,
│   │   │                     # admin/AdminDashboardPage, admin/AdminParkingsPage,
│   │   │                     # admin/AdminSpacesPage, admin/AdminReservationsPage
│   │   ├── services/         # api client, authService, parkingService, reservationService, adminService
│   │   ├── types/            # Tipos TypeScript de toda la aplicación
│   │   ├── App.tsx           # Enrutador y rutas protegidas por roles
│   │   └── index.css         # Estilos globales y utilidades
│   ├── package.json
│   ├── vite.config.ts
│   └── tailwind.config.js
└── README.md
```

---

## 4. Usuarios de Prueba y Acceso Rápido

El sistema incluye accesos con un solo click en la barra de navegación (**"Demo Conductor"** y **"Demo Admin"**) o con las siguientes credenciales:

| Rol | Correo Electrónico | Contraseña | Capacidades |
| :--- | :--- | :--- | :--- |
| **Conductor** | `conductor@parkia.com` | `parkia123` | Buscar en mapa, filtrar, reservar plazas, ver ticket `PK-XXXXXX`, cancelar reservas, guardar favoritos. |
| **Administrador** | `admin@parkia.com` | `parkia123` | Dashboard con gráficos Recharts, KPIs de ingresos/ocupación, CRUD de estacionamientos, matriz de plazas en tiempo real (A01, B02...), control de reservas. |

---

## 5. Instalación y Ejecución

### Prerrequisitos
* **Python 3.10+**
* **Node.js 18+ y npm**

### 1. Configuración del Backend (Django)

```bash
# Navegar a la carpeta backend
cd backend

# Crear y activar entorno virtual
python3 -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate

# Instalar dependencias
pip install -r requirements.txt

# Ejecutar migraciones
python manage.py migrate

# Poblar la base de datos con 10+ estacionamientos, plazas, usuarios y reservas
python manage.py seed_data

# Iniciar servidor backend en puerto 8000
python manage.py runserver 127.0.0.1:8000
```

### 2. Configuración del Frontend (React + Vite)

```bash
# Abrir una nueva terminal y navegar a la carpeta frontend
cd frontend

# Instalar dependencias npm
npm install

# Iniciar servidor de desarrollo
npm run dev
```

La aplicación estará disponible en: **`http://localhost:5173`** (o `http://127.0.0.1:5173`).

---

## 6. Ejecución de Tests Automatizados

Para ejecutar la suite de pruebas unitarias y de integración de backend:

```bash
cd backend
source venv/bin/activate
python manage.py test apps.green_points
```

*Resultados: 8 tests de Green Points ejecutados y aprobados (acreditación con check-in, prevención de duplicación, rechazo de check-in en reservas canceladas, canje de 10% de descuento a los 100 pts, reintegro de puntos ante cancelación y descuento de puntos sin saldo negativo).*

---

## 7. Programa Park for Good & Green Points

**Park for Good** es el programa de triple impacto de Parkia que premia a los usuarios por reservar con anticipación e ir directo al estacionamiento:
* **Ahorro Estimado por Reserva**: Cada llegada directa con check-in validado por QR ahorra **5 km de tráfico urbano**, **1 kg de emisiones de CO₂** y suma **10 Green Points**.
* **10% de Descuento Automático**: Al acumular **100 puntos**, la siguiente reserva recibe un 10% de descuento automático. **Parkia absorbe el 100% del descuento**, garantizando que el dueño del garaje perciba su 85% sobre el precio completo.
* **Causas Sociales y Ambientales**: Cada reserva destina automáticamente el **5% de la comisión de Parkia** a dos causas:
  1. **Ambiente**: Reforestación nativa en Argentina (ONGs: *PlantArg*, *Plantarse*).
  2. **Inclusión**: Accesibilidad universal para personas con discapacidad visual, auditiva e intelectual (ONGs: *Fundación Rumbos*, *Acceso Ya*, *Fundación TINC*).

> Para más detalles técnicos, fórmulas y flujos, consultar [docs/green-points-tecnico.md](file:///C:/Users/PC/Desktop/carpeta%205/parkia-final/docs/green-points-tecnico.md).

---

## 7.1 Despliegue Serverless en Cloudflare Pages + Supabase (Sin Django)

Cuando el frontend se despliega en **Cloudflare Pages** (`https://parkia.pages.dev`), toda la plataforma —incluidas reservas, bloqueos en tiempo real, pagos simulados y **Park for Good (Green Points)**— funciona 100% contra **Supabase**, sin depender de Django ni de `127.0.0.1`.

### A. Ejecutar las migraciones SQL en Supabase
En el **SQL Editor** de tu proyecto en [supabase.com](https://supabase.com), ejecutá en orden:
1. [`supabase/schema_and_seed.sql`](./supabase/schema_and_seed.sql) — Esquema base y datos iniciales.
2. [`supabase/migrations/20261113_space_locking_system.sql`](./supabase/migrations/20261113_space_locking_system.sql) — Bloqueo de plazas en tiempo real (`space_locks` y Realtime).
3. [`supabase/migrations/20261129_park_for_good_green_points.sql`](./supabase/migrations/20261129_park_for_good_green_points.sql) — Tablas `green_points_config`, `green_point_ledger`, `green_points_discounts`, políticas RLS, vista `v_user_green_points_summary` y funciones RPC transaccionales.

### B. Configurar variables en Cloudflare Pages
1. Ingresá al panel de **Cloudflare Dashboard** → **Workers & Pages** → tu proyecto (`parkia`).
2. Andá a **Settings** → **Variables and Secrets** (o **Environment variables**).
3. Agregá las siguientes variables tanto para **Production** como para **Preview**:
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-anon-key-publica
   ```
   *(No definas `VITE_API_URL` apuntando a `127.0.0.1`: cuando `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` están configuradas, `isSupabaseConfigured()` enruta automáticamente todas las operaciones a Supabase).*
4. Hacé clic en **Save** y luego ejecutá un nuevo deploy (desde el dashboard con **Retry deployment** o localmente desde `frontend/` con `npm run deploy`).

> Para probar el modo Supabase en desarrollo local antes de subirlo, copiá `frontend/.env.example` a `frontend/.env`, completá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, y ejecutá `npm run dev` dentro de `frontend/`.

### C. Cómo probar Park for Good (Green Points) paso a paso
1. **Verificar configuración en Supabase:** en **Table Editor** → `green_points_config` comprobá la fila `id = 1` (`points_per_reservation = 10`, `km_saved_per_reservation = 5.00`, `co2_saved_kg_per_reservation = 1.00`, `redemption_threshold = 100`, `discount_percent = 10.00`, `parkia_commission_percent = 15.00`, `environment_cause_share_percent = 5.00`, `inclusion_cause_share_percent = 5.00`).
2. **Consultar saldo, impacto y causas:** entrá a `https://parkia.pages.dev/login`, iniciá sesión con **Demo Conductor** (`conductor@parkia.com`) y navegá a **Mis Reservas** (`/my-reservations`). En la tarjeta **Tus Green Points e Impacto** verás el saldo actual, el mensaje *"Te faltan X puntos para tu próximo 10% de descuento"*, `CO₂ No Emitido`, `Distancia Ahorrada`, el **Historial** y los montos en **Ambiente** e **Inclusión**.
3. **Acreditar puntos con Check-in + Check-out (y validar anti-duplicado):**
   - Creá una reserva nueva como Conductor en cualquier estacionamiento (`/search` → detalle → elegí plaza y confirmá).
   - Iniciá sesión como Administrador/Operador, entrá al control de garita (`/admin/gate`), validá el código QR o hacé **Check-in** sobre esa reserva, y luego **Check-out** para finalizarla.
   - Volvé a `/my-reservations` como Conductor: verás el badge **`Check-in validado • +10 Green Points`** en la reserva y **+10 puntos / +5 km / +1 kg CO₂** acreditados una sola vez (repetir el cierre o sincronización no vuelve a sumar).
   - Si intentás hacer **Check-in** sobre una reserva cancelada, Supabase lo rechaza con error.
4. **Probar el descuento automático del 10% (con ≥ 100 puntos):**
   - Asegurá que el usuario tenga al menos `100` puntos (completando reservas con check-in o insertando un ajuste de prueba en `green_point_ledger` para ese `user_id`).
   - Entrá al detalle de un estacionamiento (`/parking/:id`): antes de confirmar verás en el resumen el bloque **`Descuento Green Points (10%)`** con el monto descontado y la aclaración de que **Parkia absorbe el descuento** (el dueño conserva el 85% sobre el precio original en `green_points_discounts`).
   - Confirmá la reserva: el precio final guardado en `reservations` tiene el 10% descontado y el saldo en `green_point_ledger` baja `100` puntos.
5. **Probar cancelación y reembolso:**
   - Cancelá la reserva con descuento desde **Mis Reservas**: se procesa el reembolso y los `100` puntos se reintegran (`restored`) automáticamente.
   - Si cancelás o reembolsás una reserva que ya había sumado puntos, los puntos se descuentan (`refunded`) sin dejar nunca el saldo en negativo.

---

## 8. Endpoints de la API REST

### Autenticación & Perfil
* `POST /api/auth/register/` — Registro de conductor o administrador.
* `POST /api/auth/login/` — Inicio de sesión con JWT.
* `POST /api/auth/demo-login/` — Login rápido para conductor (`role="driver"`) o admin (`role="admin"`).
* `GET  /api/auth/me/` — Consulta de perfil del usuario autenticado.

### Estacionamientos & Espacios
* `GET  /api/parking/` — Listado con filtros (search, max_price, max_distance, lat/lng, techado, cctv, ev, accesible, 24hs, sorting).
* `GET  /api/parking/<id>/` — Detalle completo con galería, servicios y horarios.
* `POST /api/parking/` — [Admin] Crear nuevo estacionamiento.
* `PATCH /api/parking/<id>/` — [Admin] Modificar estacionamiento y estado activo/inactivo.
* `DELETE /api/parking/<id>/` — [Admin] Eliminar estacionamiento.
* `GET  /api/parking/<id>/spaces/` — Consulta de espacios de un estacionamiento.
* `PATCH /api/parking/spaces/<id>/set_status/` — [Admin] Cambiar estado de plaza (`available`, `occupied`, `reserved`, `maintenance`).
* `POST /api/parking/<id>/toggle_favorite/` — Añadir / remover de favoritos.
* `GET  /api/parking/favorites/` — Listar estacionamientos favoritos del usuario.

### Motor de Reservas
* `GET  /api/reservations/check_availability/` — Verificación en tiempo real de espacios disponibles, cálculo de precio y estado de elegibilidad de descuento Green Points.
* `GET  /api/reservations/` — Reservas del conductor o todas las reservas para administradores.
* `POST /api/reservations/` — Creación de reserva con validación de no solapamiento, generación de código `PK-XXXXXX` y aplicación automática de 10% de descuento por Green Points.
* `PATCH /api/reservations/<id>/cancel/` — Cancelación de reserva con motivo y reintegro/ajuste de puntos.
* `POST  /api/reservations/<id>/check_in/` — Validación de ingreso por QR (bloqueado si está cancelada) y acreditación de puntos al completar.
* `POST  /api/reservations/<id>/check_out/` — Registro de egreso vehicular y acreditación de puntos.

### Green Points & Park for Good
* `GET  /api/green-points/` — Consulta de saldo, progreso al 10% de descuento, CO₂ evitado, km no conducidos e historial del usuario.
* `GET  /api/green-points/causes/` — Total general acumulado y causas apoyadas (Ambiente e Inclusión).

### Panel de Administración
* `GET  /api/admin/dashboard/` — Métricas clave (KPIs), recaudación neta del dueño (85% precio completo sin verse afectada por descuentos de Parkia) y comisión de Parkia.

---

## 9. Roadmap & Futuras Funcionalidades

* [ ] Integración de pasarela de pagos digitales (Mercado Pago / Stripe).
* [ ] Conectividad con sensores IoT y cámaras con reconocimiento de matrícula (LPR / ANPR).
* [ ] Notificaciones Push y recordatorios SMS/WhatsApp antes del inicio de la reserva.
* [ ] Algoritmo de tarifas dinámicas y predicción de demanda mediante Inteligencia Artificial.
* [ ] Soporte para flotas corporativas y abonos mensuales recurrentes.

---

## 10. Licencia

Desarrollado como MVP de alta fidelidad para el ecosistema de movilidad urbana **PARKIA**. Todos los derechos reservados.
