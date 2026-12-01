# chore(seed): sumar Caballito Parking Center sin reseñas

## Qué cambia
- Estacionamiento nuevo en Django (`seed_data`) y en Supabase (migración): **Caballito Parking Center**, Riglos 336, Caballito (-34.62219, -58.43644). Abierto 24 h, con etiquetas Techado y Accesible, $3.900 por hora, teléfono 011 3506-9772 y una foto genérica de Unsplash como los demás.
- 12 plazas: A01 accesible y el resto estándar.
- **Sin reseñas:** el seed no le crea reservas pasadas ni reseñas (lista `NO_REVIEWS`), así que la calificación queda en 0.
- "Sin reseñas aún" en lugar de estrellas cuando un garaje tiene 0 reseñas: tarjetas de búsqueda y detalle (`RatingStars`), tarjetas de la landing, popup del mapa y tarjetas del chat. El chat ya no inventa "12 reseñas" cuando falta el dato.
- Test nuevo: `SeedCaballitoTests`.

## Cómo probarlo
1. Django: `python manage.py seed_data` y después `/search`. Caballito aparece en el mapa y en la lista con "Sin reseñas aún".
2. Entrar al detalle y reservar con `conductor@parkia.com` / `parkia123`.
3. Plaza accesible: reservar A01 con `valeria.discapacidad@parkia.com` / `parkia123`.

## SQL a correr en Supabase
`supabase/migrations/20261130_caballito.sql` (se puede correr más de una vez).

## Base
Sale de `style/footer-liviano`. Se mergea después de esa y antes de `fix/comision-park-for-good`.
