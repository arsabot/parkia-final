// Estado compartido del saldo de Green Points.
// Lo usan el chip del navbar, el panel de Mis reservas y el chatbot. Así todos
// muestran el mismo número y se actualizan juntos.
// Se vuelve a pedir al montar, al volver a la pestaña y cuando alguien llama a
// refreshGreenPoints(); por ejemplo, después de un check-out o de una cancelación.
import { useEffect, useSyncExternalStore } from 'react';
import { greenPointsService } from '../services/greenPointsService';
import type { GreenPointsSummary } from '../types';

type State = { summary: GreenPointsSummary | null; loading: boolean; error: string | null };

let state: State = { summary: null, loading: false, error: null };
let inflight: Promise<GreenPointsSummary | null> | null = null;
const listeners = new Set<() => void>();

const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const getSnapshot = () => state;

/** Pide el resumen al backend (Django o Supabase). Si ya hay un pedido en curso, se reutiliza. */
export function refreshGreenPoints(): Promise<GreenPointsSummary | null> {
  if (inflight) return inflight;
  emit({ loading: true });
  inflight = greenPointsService
    .getGreenPointsSummary()
    .then((summary) => {
      emit({ summary, loading: false, error: null });
      return summary;
    })
    .catch((err: unknown) => {
      emit({ loading: false, error: err instanceof Error ? err.message : 'No se pudieron cargar los Green Points.' });
      return null;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Limpia el estado al cerrar sesión. */
export function clearGreenPoints() {
  emit({ summary: null, loading: false, error: null });
}

/** Avisa a toda la app que hay que volver a pedir el saldo. */
export function notifyGreenPointsChanged() {
  window.dispatchEvent(new Event('parkia:green-points-refresh'));
}

export function useGreenPoints(enabled: boolean) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!enabled) return;
    refreshGreenPoints();
    const onFocus = () => refreshGreenPoints();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshGreenPoints();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('parkia:green-points-refresh', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('parkia:green-points-refresh', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);

  return { ...snap, refresh: refreshGreenPoints };
}
