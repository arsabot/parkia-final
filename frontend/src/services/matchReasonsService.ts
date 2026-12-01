// "Encontrá tu lugar ideal" con Gemini: el algoritmo (utils/matching) elige los candidatos y Gemini,
// desde el backend Django, escribe una frase corta por cada uno. La clave nunca pasa por el navegador.
// Si Gemini no está, tarda más de unos segundos o falla, se devuelve {} y se usan los motivos del algoritmo.
import { api } from './api';
import { isSupabaseConfigured } from './supabaseClient';
import type { MatchPrefs, MatchedParking } from '../utils/matching';

// Gemini acepta como mínimo 10 s de espera en el backend; el front espera lo mismo y después usa el respaldo.
const TIMEOUT_MS = 10000;

export async function getMatchReasons(prefs: MatchPrefs, candidates: MatchedParking[], lang: 'es' | 'en'): Promise<Record<number, string>> {
  // Sin Django (modo Supabase) no hay Gemini: quedan los motivos del algoritmo.
  if (isSupabaseConfigured() || !candidates.length) return {};
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await api.request<{ reasons: Record<string, string> }>('/assistant/match-reasons/', {
      method: 'POST',
      signal: ctrl.signal,
      body: JSON.stringify({
        prefs: {
          destination: prefs.destination ?? null,
          max_price: prefs.max_price ?? null,
          max_distance: prefs.max_distance ?? null,
          needs: prefs.needs,
        },
        candidates: candidates.slice(0, 6).map((p) => ({
          parking_id: p.id,
          match_score: p.match_score,
          distance_km: p.distance_km ?? null,
        })),
        lang,
      }),
    });
    return Object.fromEntries(Object.entries(res.reasons || {}).map(([k, v]) => [Number(k), v]));
  } catch {
    return {};
  } finally {
    window.clearTimeout(timer);
  }
}
