// Fila "Impacto" del panel del Super Admin: km, CO₂ y litros de nafta evitados con las reservas
// completadas de toda la plataforma. Usa las mismas métricas reales que "PARKIA en números"
// (Django /api/stats/public/ o Supabase public_stats()).
import React, { useEffect, useState } from 'react';
import { Droplet, Leaf, Route } from 'lucide-react';
import { statsService } from '../../services/statsService';
import type { PublicStats } from '../../types';

const num = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 });

export const ImpactRow: React.FC = () => {
  const [s, setS] = useState<PublicStats | null>(null);

  useEffect(() => {
    let alive = true;
    statsService
      .getPublicStats()
      .then((r) => alive && setS(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!s) return null;

  const fuel = s.fuel_avoided_l ?? s.completed_reservations * 0.5;
  const items = [
    { icon: Route, value: `${num(s.km_avoided)} km`, label: 'Km de vueltas evitados', sub: `${num(s.km_per_reservation)} km por reserva` },
    { icon: Leaf, value: `${num(s.co2_avoided_kg)} kg`, label: 'CO₂ evitado', sub: `${num(s.co2_kg_per_reservation)} kg por reserva` },
    { icon: Droplet, value: `${num(fuel)} L`, label: 'Litros de nafta evitados', sub: `${num(s.fuel_l_per_reservation ?? 0.5)} L por reserva` },
  ];

  return (
    <section aria-labelledby="pk-impact-row-t" className="pk-card rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 id="pk-impact-row-t" className="text-lg font-black text-slate-900 dark:text-white">Impacto de las llegadas directas</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {num(s.completed_reservations)} reservas completadas · estimaciones iguales para todas las reservas
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {items.map(({ icon: Icon, value, label, sub }) => (
          <div key={label} className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-xl font-black text-slate-900 dark:text-white tabular-nums">{value}</span>
              <span className="block text-xs font-bold text-emerald-700 dark:text-emerald-300">{label}</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">{sub}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
