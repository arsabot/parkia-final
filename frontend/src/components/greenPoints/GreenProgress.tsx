// Barra de progreso de Green Points (franja de Mis reservas y Mi perfil).
// El relleno entra una sola vez al montar, deslizándose desde la izquierda.
// Se mueve con transform, así el extremo redondeado no se deforma y no recalcula layout.
import React, { useEffect, useState } from 'react';

interface GreenProgressProps {
  /** Avance de 0 a 1. */
  value: number;
  /** Qué mide la barra, para lectores de pantalla. */
  label: string;
  className?: string;
}

const clamp = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

export const GreenProgress: React.FC<GreenProgressProps> = ({ value, label, className = '' }) => {
  const target = clamp(value);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(id);
  }, [target]);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(target * 100)}
      className={`h-2 w-full overflow-hidden rounded-full bg-[rgba(var(--pk-fg-rgb),0.08)] ${className}`}
    >
      <div
        className="h-full w-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-transform duration-[600ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
        style={{ transform: `translateX(${(shown - 1) * 100}%)` }}
      />
    </div>
  );
};
