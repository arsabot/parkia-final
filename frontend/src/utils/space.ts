/** Texto de una plaza: "A02 (Planta Baja)", o solo "A02" si no tiene piso o sector. */
export const spaceLabel = (code: string, floor?: string | null): string => {
  const f = (floor ?? '').trim();
  return f ? `${code} (${f})` : code;
};
