# style(footer): aliviar el footer y pasar medios de pago a íconos chicos

## Qué cambia
- Se sacan del footer "Nos acompañan" (ahora es el carrusel de la landing), "Garantía PARKIA" y "Reserva confirmada al instante".
- La descripción queda en una línea: "Encontrá y reservá estacionamiento en CABA antes de salir.". "PARKIA es un proyecto educativo de Fundación Pescar" y "Plataforma para CABA" van en letra más chica.
- Las redes van debajo del logo y en este orden: Instagram (link real), Facebook, X y LinkedIn, todas con el mismo estilo. Las tres sin cuenta muestran "Próximamente" con el mouse o el teclado y no llevan a ningún lado. Se corrige el ícono de X.
- Medios de pago: se saca Transferencia. Mercado Pago, MODO, Ualá, Visa, Mastercard, Rapipago y Pago Fácil van como íconos chicos en una fila, sin tarjetas ni fondo blanco y con `alt`/`aria-label`. En modo claro van a color. En modo oscuro van en gris claro y a color con el mouse.
  - SVG a color: Visa, Mastercard, Ualá (Wikimedia Commons) y Pago Fácil (sitio oficial), en `src/assets/pay/`.
  - Mercado Pago, MODO y Rapipago no tienen SVG público: usan los PNG de 220 px de alto que ya estaban (a 20 px se ven nítidos). Rapipago es blanco, así que en modo claro se pinta azul con un filtro.
- Se mantienen las columnas Conductores, Dueños y garajes, Ayuda y Políticas. Entre 641 y 1200 px van las 4 en una fila debajo del logo.
- Se borran los logos viejos de `src/assets/partners/` (ya no se usan) y las claves i18n que sobran.

## Cómo probarlo
1. Mirar el footer en modo claro y oscuro, en compu, en tablet (~820 px) y en celular (375 px).
2. Pasar el mouse (o Tab) por Facebook, X y LinkedIn: aparece "Próximamente".
3. En modo oscuro, pasar el mouse por un medio de pago: se ve a color.

No necesita cuenta demo.

## SQL a correr en Supabase
Ninguno.

## Base
Sale de `feat/carrusel-nos-acompanan`. Se mergea después de esa y antes de `chore/seed-caballito-parking`.
