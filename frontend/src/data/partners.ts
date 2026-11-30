// Organizaciones que acompañan a PARKIA (carrusel "Nos acompañan" de la landing y de Nosotros).
// Los logos están en public/logos-carrusel/modo-claro y modo-oscuro con el mismo nombre de archivo.
// `h` es la altura en px para que todos se vean del mismo tamaño: los logos que son solo texto
// (J.P. Morgan, EducaciónIT) van más bajos y los redondos (Edenred, NCR) un poco más altos.
import pescar from '../assets/partners/fundacion-pescar.png';
import jpmorgan from '../assets/partners/jpmorgan.png';
import edenred from '../assets/partners/edenred.png';
import ncr from '../assets/partners/ncr-atleos-foundation.png';
import educacionit from '../assets/partners/educacionit.png';
import centralPark from '../assets/partners/central-park.png';
import karuna from '../assets/partners/karuna.png';

export interface Partner {
  name: string;
  file: string;
  h: number;
  /** Logo viejo del footer (se va cuando el footer deje de mostrar "Nos acompañan"). */
  logo: string;
}

export const PARTNERS: Partner[] = [
  { name: 'Fundación Pescar', file: '01-fundacion-pescar.png', h: 40, logo: pescar },
  { name: 'Edenred', file: '02-edenred.png', h: 46, logo: edenred },
  { name: 'J.P. Morgan', file: '03-jpmorgan.png', h: 26, logo: jpmorgan },
  { name: 'NCR Atleos Foundation', file: '04-ncr-atleos-foundation.png', h: 50, logo: ncr },
  { name: 'Central Park Complejo Empresarial', file: '05-central-park.png', h: 40, logo: centralPark },
  { name: 'Karuna Charitable Foundation', file: '06-karuna.png', h: 38, logo: karuna },
  { name: 'EducaciónIT', file: '07-educacionit.png', h: 30, logo: educacionit },
];
