// Organizaciones que acompañan a PARKIA (carrusel "Nos acompañan" de la landing y de Nosotros).
// Los logos están en public/logos-carrusel/modo-claro y modo-oscuro con el mismo nombre de archivo.
// `h` es la altura en px para que todos se vean del mismo tamaño: los logos que son solo texto
// (J.P. Morgan, EducaciónIT) van más bajos y los redondos (Edenred, NCR) un poco más altos.

export interface Partner {
  name: string;
  file: string;
  h: number;
}

export const PARTNERS: Partner[] = [
  { name: 'Fundación Pescar', file: '01-fundacion-pescar.png', h: 40 },
  { name: 'Edenred', file: '02-edenred.png', h: 46 },
  { name: 'J.P. Morgan', file: '03-jpmorgan.png', h: 26 },
  { name: 'NCR Atleos Foundation', file: '04-ncr-atleos-foundation.png', h: 50 },
  { name: 'Central Park Complejo Empresarial', file: '05-central-park.png', h: 40 },
  { name: 'Karuna Charitable Foundation', file: '06-karuna.png', h: 38 },
  { name: 'EducaciónIT', file: '07-educacionit.png', h: 30 },
];
