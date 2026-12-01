# feat(landing): sumar carrusel "Nos acompañan" con logos en movimiento

## Qué cambia
- Componente nuevo `PartnersMarquee`: logos sueltos, sin tarjetas ni fondo blanco, sobre el fondo de la página. Avanzan solos de derecha a izquierda, se pausan con el mouse y se desvanecen en los costados.
- Usa los logos de `public/logos-carrusel/modo-claro` o `modo-oscuro` según el tema, en el orden 01→07 (Fundación Pescar, Edenred, J.P. Morgan, NCR Atleos Foundation, Central Park, Karuna, EducaciónIT). Cada logo tiene una altura propia para que todos se vean del mismo tamaño.
- Con `prefers-reduced-motion` el carrusel queda quieto y se puede deslizar a mano. Cada logo tiene `alt` con el nombre de la empresa.
- Landing: franja compacta al final, antes del footer, con el título chico "Nos acompañan".
- Nosotros: las tarjetas blancas se reemplazan por el mismo carrusel (pedido de Caro).
- `data/partners.ts`: orden nuevo, más archivo y altura de cada logo.
- Clave i18n nueva: `partners.title`.

## Cómo probarlo
1. Landing y `/nosotros` en modo claro y oscuro: los logos cambian de versión con el tema.
2. Pasar el mouse por encima: el carrusel se pausa.
3. Activar "reducir movimiento" en el sistema: queda quieto.
4. Probar en celular (375px).

No necesita cuenta demo.

## SQL a correr en Supabase
Ninguno.

## Base
Sale de `style/hero-boton-parkia`. Se mergea después de esa y antes de `style/footer-liviano`.
