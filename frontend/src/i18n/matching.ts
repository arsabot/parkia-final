// Textos del matching (utils/matching.ts) en el idioma elegido.
// El matching arma los motivos en español (también los usa el chat); acá se traducen para mostrarlos.
import type { Amenity } from '../utils/matching';
import type { TFn, TKey } from './core';

const AMENITY_ORDER: Amenity[] = ['is_covered', 'has_security', 'has_ev_charging', 'has_disabled_access', 'is_24_hours'];
const ES_LABEL: Record<string, Amenity> = {
  Techado: 'is_covered',
  'CCTV 24 hs': 'has_security',
  'Cargador eléctrico': 'has_ev_charging',
  Accesible: 'has_disabled_access',
  'Abierto 24 hs': 'is_24_hours',
};

export const amenityLabelKey = (k: Amenity) => `amenity.${k}` as TKey;
export const amenityQuestionKey = (k: Amenity) => `amenity.q_${k}` as TKey;
export const amenityKeys = AMENITY_ORDER;

/** Traduce un motivo de scoreParking() ("A 300 m de tu destino", "Cumple: Techado, Accesible"...). */
export function translateReason(reason: string, t: TFn): string {
  let m = reason.match(/^Dentro de tu presupuesto \((.+)\/h\)$/);
  if (m) return t('reason.budget', { p: m[1] });
  m = reason.match(/^A ([\d.,]+) m de tu destino$/);
  if (m) return t('reason.meters', { n: m[1] });
  m = reason.match(/^A ([\d.,]+) km de tu destino$/);
  if (m) return t('reason.km', { n: m[1] });
  m = reason.match(/^Muy bien calificado \((.+)★\)$/);
  if (m) return t('reason.rated', { r: m[1] });
  if (reason === 'Completo en este momento') return t('reason.full');
  m = reason.match(/^Cumple: (.*)$/);
  if (m) {
    const list = m[1]
      .split(', ')
      .map((l) => (ES_LABEL[l] ? t(amenityLabelKey(ES_LABEL[l])) : l))
      .join(', ');
    return t('reason.meets', { list });
  }
  return reason;
}
