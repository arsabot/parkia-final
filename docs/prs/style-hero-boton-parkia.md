# style(landing): dejar un solo botón de ParkIA en el hero

## Qué cambia
- Debajo del buscador ya no están la barra con el texto de ejemplo que se escribía solo ni el botón "Probar".
- Queda un solo botón centrado: "¿No sabés cuál elegir? Preguntale a ParkIA". Abre el chat de ParkIA.
- El botón tiene fondo sólido, así se lee sobre la escena 3D en los dos modos. En celular el texto puede ir en dos líneas.
- Se sacan del i18n las claves `aiHero.q1-3/try/ask` y se agrega `aiHero.cta` (ES/EN).

## Cómo probarlo
1. Abrir la landing en modo claro y oscuro: debajo del buscador tiene que haber solo ese botón.
2. Hacer clic: se abre el chat de ParkIA.
3. Repetir en celular (375px).

No necesita cuenta demo.

## SQL a correr en Supabase
Ninguno.

## Base
Sale de `style/logo-tagline`. Se mergea después de esa y antes de `feat/carrusel-nos-acompanan`.
