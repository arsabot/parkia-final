# style(marca): sumar "ESTACIONÁ EN 3 PASOS" al logo

## Qué cambia
- Componente nuevo `BrandLogo`: ícono + PARKIA + "ESTACIONÁ EN 3 PASOS". Se usa en el navbar y en el footer.
- El lema va en mayúsculas con `text-transform`, con letras espaciadas (0.22em), semibold, del mismo ancho que PARKIA y en `var(--pk-acc)` (azul en modo claro, lima en modo oscuro).
- El texto del lema pasa de `footer.tagline` a `nav.tagline` (ES/EN).

## Cómo probarlo
1. `cd frontend && npm run dev`.
2. Mirar el logo del navbar y del footer en modo claro y oscuro: el lema tiene que medir lo mismo que PARKIA.
3. En celular (375px), el logo no tiene que empujar ni cortar los botones de la barra.

No necesita cuenta demo.

## SQL a correr en Supabase
Ninguno.

## Base
Sale de `vehiculos`. Es la primera de la serie del 30/11; se mergea primero, después `style/hero-boton-parkia`.
