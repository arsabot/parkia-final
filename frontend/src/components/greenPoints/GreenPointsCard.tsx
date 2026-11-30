// Franja de Green Points en Mis reservas: saldo, avance al 10% OFF e impacto en una línea.
// El detalle (nivel, causas e historial) está en Mi perfil.
import React from 'react';
import { Link } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { GreenPointsSummary } from '../../types';
import { GreenProgress } from './GreenProgress';

interface GreenPointsCardProps {
  summary: GreenPointsSummary | null;
  loading?: boolean;
  onOpenInfoModal: () => void;
}

const num = (n: number) => n.toLocaleString('es-AR');
const linkClass =
  'inline-flex min-h-11 items-center rounded-lg px-1 -mx-1 text-sm font-bold text-emerald-700 dark:text-emerald-400 underline-offset-4 hover:underline transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer';

export const GreenPointsCard: React.FC<GreenPointsCardProps> = ({ summary, loading = false, onOpenInfoModal }) => {
  if (loading) {
    return (
      <div className="pk-card p-4 sm:p-5" aria-hidden="true">
        <div className="flex h-11 items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-xl bg-[rgba(var(--pk-fg-rgb),0.08)]" />
          <div className="h-6 w-40 animate-pulse rounded-lg bg-[rgba(var(--pk-fg-rgb),0.08)]" />
        </div>
        <div className="mt-3 h-2 w-full animate-pulse rounded-full bg-[rgba(var(--pk-fg-rgb),0.08)]" />
        <div className="mt-2 h-5 w-64 max-w-full animate-pulse rounded-md bg-[rgba(var(--pk-fg-rgb),0.06)]" />
      </div>
    );
  }

  const balance = summary?.balance ?? 0;
  const threshold = summary?.redemption_threshold || 100;
  const discount = summary?.discount_percent || 10;
  const ready = summary?.has_discount_available ?? false;
  const pointsToNext = summary?.points_to_next_discount ?? threshold - balance;
  const trips = summary?.completed_direct_trips ?? 0;

  return (
    <section className="pk-card p-4 sm:p-5" aria-labelledby="gp-strip-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="gp-strip-title" className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-[-0.02em] tabular-nums">{num(balance)}</span>
            <span className="text-sm font-bold text-[var(--pk-tx2)]">Green Points</span>
          </h2>
        </div>
        <div className="flex items-center gap-5">
          <button type="button" onClick={onOpenInfoModal} className={linkClass}>
            Cómo funciona
          </button>
          <Link to="/perfil" className={linkClass}>
            Ver mi perfil
          </Link>
        </div>
      </div>

      <GreenProgress
        className="mt-3"
        value={ready ? 1 : balance / threshold}
        label={`Avance hacia el ${discount}% de descuento`}
      />

      <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
        {ready ? (
          <p className="font-bold text-emerald-700 dark:text-emerald-400">Tenés {discount}% OFF en tu próxima reserva.</p>
        ) : (
          <p className="text-[var(--pk-tx2)]">
            Te faltan <b className="font-bold text-[var(--pk-tx)] tabular-nums">{num(pointsToNext)} puntos</b> para tu {discount}% OFF.
          </p>
        )}
        <p className="text-[var(--pk-tx3)] tabular-nums">
          {trips > 0
            ? `${num(summary?.km_saved ?? 0)} km, ${num(summary?.fuel_saved_l ?? trips * 0.5)} L de nafta y ${num(summary?.co2_saved_kg ?? 0)} kg de CO₂ evitados`
            : 'Sumás 10 por cada llegada directa'}
        </p>
      </div>
    </section>
  );
};
