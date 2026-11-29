// Niveles de Green Points para "Mi perfil".
// El nivel sale de los puntos ganados en total, no del saldo: el saldo baja 100
// cada vez que se canjea el 10% OFF, pero lo ganado no baja nunca.
// Es solo un reconocimiento: el único premio sigue siendo el 10% OFF.
import type { GreenPointsSummary } from '../types';

/** Puntos por llegada directa (GREEN_POINTS_PER_RESERVATION en Django; fijo en la función de Supabase). */
export const POINTS_PER_TRIP = 10;

export type GreenLevelId = 'semilla' | 'brote' | 'arbol' | 'bosque';

export interface GreenLevel {
  id: GreenLevelId;
  /** Número del nivel, de 1 a 4. */
  number: number;
  name: string;
  /** Puntos ganados en total necesarios para llegar a este nivel. */
  min: number;
}

export const GREEN_LEVELS: GreenLevel[] = [
  { id: 'semilla', number: 1, name: 'Semilla', min: 0 },
  { id: 'brote', number: 2, name: 'Brote', min: 50 },
  { id: 'arbol', number: 3, name: 'Árbol', min: 150 },
  { id: 'bosque', number: 4, name: 'Bosque', min: 300 },
];

/** "Nivel 2 · Brote" */
export const levelLabel = (level: GreenLevel) => `Nivel ${level.number} · ${level.name}`;

/**
 * Puntos ganados en total. completed_direct_trips cuenta los movimientos "earned"
 * (uno por llegada directa), tanto en Django como en Supabase.
 */
export function earnedPoints(summary: GreenPointsSummary | null | undefined): number {
  return Math.max(0, (summary?.completed_direct_trips ?? 0) * POINTS_PER_TRIP);
}

export interface GreenLevelProgress {
  current: GreenLevel;
  index: number;
  next: GreenLevel | null;
  /** Avance hacia el próximo nivel, de 0 a 1 (1 en el último nivel). */
  progress: number;
  pointsToNext: number;
}

export function getGreenLevel(points: number): GreenLevelProgress {
  const safe = Math.max(0, points);
  let index = 0;
  GREEN_LEVELS.forEach((level, i) => {
    if (safe >= level.min) index = i;
  });
  const current = GREEN_LEVELS[index];
  const next = GREEN_LEVELS[index + 1] ?? null;
  if (!next) return { current, index, next: null, progress: 1, pointsToNext: 0 };
  const span = next.min - current.min;
  return {
    current,
    index,
    next,
    progress: Math.min(1, (safe - current.min) / span),
    pointsToNext: next.min - safe,
  };
}
