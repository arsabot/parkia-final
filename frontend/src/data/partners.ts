// Organizaciones que acompañan a PARKIA ("Nos acompañan" en Nosotros y en el footer).
import pescar from '../assets/partners/fundacion-pescar.png';
import jpmorgan from '../assets/partners/jpmorgan.png';
import edenred from '../assets/partners/edenred.png';
import ncr from '../assets/partners/ncr-atleos-foundation.png';
import educacionit from '../assets/partners/educacionit.png';
import centralPark from '../assets/partners/central-park.png';
import karuna from '../assets/partners/karuna.png';

export interface Partner {
  name: string;
  logo: string;
}

export const PARTNERS: Partner[] = [
  { name: 'Fundación Pescar', logo: pescar },
  { name: 'J.P. Morgan', logo: jpmorgan },
  { name: 'Edenred', logo: edenred },
  { name: 'NCR Atleos Foundation', logo: ncr },
  { name: 'EducaciónIT', logo: educacionit },
  { name: 'Central Park Complejo Empresarial', logo: centralPark },
  { name: 'Karuna Charitable Foundation', logo: karuna },
];
