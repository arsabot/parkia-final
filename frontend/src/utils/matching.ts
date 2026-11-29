// Matching guiado de PARKIA: con las respuestas del conductor (precio, distancia y
// servicios) deja solo los estacionamientos que cumplen y los ordena como "Recomendados".
// Lo usan la búsqueda (asistente paso a paso) y el chatbot ParkIA.
import type { Parking, SearchFilters } from '../types';
import { PLACES, type Place } from '../data/places';

export type Amenity = 'is_covered' | 'has_security' | 'has_ev_charging' | 'has_disabled_access' | 'is_24_hours';

export const AMENITIES: Array<{ key: Amenity; label: string; question: string }> = [
  { key: 'is_covered', label: 'Techado', question: '¿Necesitás un lugar techado o cubierto?' },
  { key: 'has_security', label: 'CCTV 24 hs', question: '¿Querés seguridad con cámaras (CCTV) las 24 horas?' },
  { key: 'has_ev_charging', label: 'Cargador eléctrico', question: '¿Necesitás cargador para auto eléctrico?' },
  { key: 'has_disabled_access', label: 'Accesible', question: '¿Necesitás accesibilidad para movilidad reducida?' },
  { key: 'is_24_hours', label: 'Abierto 24 hs', question: '¿Tiene que estar abierto las 24 horas?' },
];

export interface MatchPrefs {
  destination?: string;
  lat?: number;
  lng?: number;
  max_price?: number;
  max_distance?: number;
  needs: Amenity[];
}

export type MatchedParking = Parking & { match_score: number; match_reasons: string[] };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/** Busca un barrio o lugar conocido de CABA dentro del texto ("cerca del Obelisco" → Obelisco). */
export function resolvePlace(text: string): Place | null {
  const t = norm(text || '');
  if (!t) return null;
  const sorted = [...PLACES].sort((a, b) => b.name.length - a.name.length);
  return sorted.find((p) => t.includes(norm(p.name).replace(/^av\. /, ''))) ?? sorted.find((p) => norm(p.name).startsWith(t)) ?? null;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const distanceOf = (p: Parking, lat?: number, lng?: number) =>
  lat != null && lng != null ? haversineKm(lat, lng, p.latitude, p.longitude) : p.distance_km;

/** Puntaje de 0 a 100 y los motivos que se muestran en la tarjeta. */
export function scoreParking(p: Parking, prefs: MatchPrefs): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  const price = Number(p.price_per_hour);
  const dist = distanceOf(p, prefs.lat, prefs.lng);

  // Precio (25): cuanto más por debajo del máximo, mejor. Sin máximo, se compara contra $6.000.
  const cap = prefs.max_price ?? 6000;
  const priceScore = Math.max(0, Math.min(1, (cap - price) / (cap * 0.4) + 0.5));
  if (prefs.max_price && price <= prefs.max_price) reasons.push(`Dentro de tu presupuesto ($${price.toLocaleString('es-AR')}/h)`);

  // Distancia (25): a menos de 300 m es ideal.
  let distScore = 0.5;
  if (dist != null) {
    const ref = prefs.max_distance ?? 3;
    distScore = Math.max(0, 1 - Math.max(0, dist - 0.3) / Math.max(ref, 0.5));
    reasons.push(dist < 1 ? `A ${Math.round(dist * 1000)} m de tu destino` : `A ${dist.toFixed(1)} km de tu destino`);
  }

  // Calificación real de las reseñas (25).
  const ratingScore = Math.max(0, (Number(p.rating) - 3) / 2);
  if (Number(p.rating) >= 4.5) reasons.push(`Muy bien calificado (${Number(p.rating).toFixed(1)}★)`);

  // Disponibilidad (15).
  const total = p.total_spaces || p.capacity || 1;
  const free = p.available_spaces ?? 0;
  const availScore = free <= 0 ? 0 : Math.min(1, 0.4 + free / total);
  if (free <= 0) reasons.push('Completo en este momento');

  // Servicios pedidos (10) + extras.
  const met = prefs.needs.filter((k) => Boolean(p[k]));
  if (prefs.needs.length) reasons.push(`Cumple: ${met.map((k) => AMENITIES.find((a) => a.key === k)?.label).join(', ')}`);
  const extras = AMENITIES.filter((a) => !prefs.needs.includes(a.key) && p[a.key]).length;
  const needScore = prefs.needs.length ? met.length / prefs.needs.length : Math.min(1, extras / 4);

  const score = Math.round(25 * priceScore + 25 * distScore + 25 * ratingScore + 15 * availScore + 10 * needScore);
  return { score: Math.max(0, Math.min(100, score)), reasons };
}

/** Deja solo los que cumplen lo pedido y los ordena por puntaje (los completos al final). */
export function applyMatching(parkings: Parking[], prefs: MatchPrefs): MatchedParking[] {
  return parkings
    .filter((p) => {
      if (prefs.max_price && Number(p.price_per_hour) > prefs.max_price) return false;
      const d = distanceOf(p, prefs.lat, prefs.lng);
      if (prefs.max_distance && d != null && d > prefs.max_distance) return false;
      return prefs.needs.every((k) => Boolean(p[k]));
    })
    .map((p) => {
      const { score, reasons } = scoreParking(p, prefs);
      const d = distanceOf(p, prefs.lat, prefs.lng);
      return { ...p, distance_km: d != null ? Math.round(d * 100) / 100 : p.distance_km, match_score: score, match_reasons: reasons };
    })
    .sort((a, b) => Number(b.available_spaces > 0) - Number(a.available_spaces > 0) || b.match_score - a.match_score);
}

/** Preferencias implícitas a partir de los filtros manuales (para ordenar "Recomendados"). */
export function prefsFromFilters(f: SearchFilters): MatchPrefs {
  return {
    lat: f.lat,
    lng: f.lng,
    max_price: f.max_price,
    max_distance: f.max_distance,
    needs: AMENITIES.map((a) => a.key).filter((k) => f[k] === true),
  };
}

export function prefsToSearch(prefs: MatchPrefs): string {
  const q = new URLSearchParams({ match: '1' });
  if (prefs.destination) q.set('dest', prefs.destination);
  if (prefs.lat != null && prefs.lng != null) {
    q.set('lat', String(prefs.lat));
    q.set('lng', String(prefs.lng));
  }
  if (prefs.max_price) q.set('max_price', String(prefs.max_price));
  if (prefs.max_distance) q.set('max_distance', String(prefs.max_distance));
  if (prefs.needs.length) q.set('needs', prefs.needs.join(','));
  return q.toString();
}

export function prefsFromSearch(params: URLSearchParams): MatchPrefs | null {
  if (params.get('match') !== '1') return null;
  const num = (k: string) => {
    const v = params.get(k);
    return v && !isNaN(Number(v)) ? Number(v) : undefined;
  };
  const keys = AMENITIES.map((a) => a.key) as string[];
  return {
    destination: params.get('dest') || undefined,
    lat: num('lat'),
    lng: num('lng'),
    max_price: num('max_price'),
    max_distance: num('max_distance'),
    needs: (params.get('needs') || '').split(',').filter((k): k is Amenity => keys.includes(k)),
  };
}

export const amenityLabel = (k: Amenity) => AMENITIES.find((a) => a.key === k)?.label ?? k;
