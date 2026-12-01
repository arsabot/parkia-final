# fix(celular): menú visible y legible, navbar fija y botones de 44 px

## Qué cambia
- **Búsqueda (y cualquier página con sesión iniciada) a 360 px:** el idioma, los puntos y la hamburguesa no entraban y la hamburguesa quedaba 9 px afuera de la pantalla. En pantallas de 400 px o menos se achican un poco los botones ES/EN, la pastilla de puntos y el espacio entre ellos. "Filtros" ya quedaba visible y fijo, con 44 px.
- **Menú de las 3 rayitas:** la hamburguesa tiene más contraste en modo claro (fondo blanco y borde visible) y, abierta, se marca con el color de acento. El panel del menú pasa a tener fondo sólido (antes era semitransparente y en modo claro se mezclaba con la página). Mientras el menú está abierto, el botón del chat se oculta para no tapar "Ingresar"/"Registrate".
- **Navbar fija:** ya era `sticky`. Se verificó que queda arriba al bajar en todas las páginas y que `scroll-padding-top` evita que tape los títulos de los links internos.
- **Footer en acordeón:** ya estaba (cerrado por defecto y con flecha que gira). Se verificó a 360–430 px.
- **Botones de mínimo 44 px en celular** (solo en pantallas chicas, la compu no cambia): `Button` chico, paginación, Lista/Mapa de la búsqueda, pestañas y QR/Cancelar de Mis reservas, "Guardado" del detalle, chips de vehículo, corazones de favoritos, puntos del carrusel de garajes (área táctil de 44 px sin cambiar el dibujo), ES/EN y la pastilla de puntos.
- **Revisión general:** 16 páginas (público, conductor, dueño y Super Admin) a 360, 375 y 430 px, sin scroll horizontal.

## Cómo probarlo
1. En el celular o en DevTools a 360 px, entrar con `conductor@parkia.com` / `parkia123` y abrir `/search`: tienen que verse la hamburguesa, ES/EN y los puntos.
2. Abrir el menú en modo claro y en modo oscuro: fondo sólido y links legibles.
3. Bajar en cualquier página: la barra queda fija arriba.
4. Footer: las columnas se abren y cierran.

## SQL a correr en Supabase
Ninguno.

## Base
Sale de `feat/chat-parkia-por-rol`. Es la última de la serie: se mergea al final.
