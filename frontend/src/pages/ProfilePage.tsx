// Mi perfil: los datos de la cuenta y un resumen según el rol.
// Conductor: nivel y Green Points; el impacto, los niveles y los movimientos quedan en "Ver más".
// Dueño de garaje: sus estacionamientos y plazas. Admin: un resumen de la plataforma.
// Los datos son de solo lectura.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bean, Check, Sprout, TreeDeciduous, Trees } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGreenPoints } from '../hooks/useGreenPoints';
import { GreenProgress } from '../components/greenPoints/GreenProgress';
import { ParkForGoodModal } from '../components/greenPoints/ParkForGoodModal';
import { Button } from '../components/common/Button';
import { parkingService } from '../services/parkingService';
import { adminService } from '../services/adminService';
import { GREEN_LEVELS, earnedPoints, getGreenLevel, levelLabel } from '../utils/greenLevels';
import type { GreenLevelId } from '../utils/greenLevels';
import type { AdminDashboardData, GreenPointsTransaction, Parking, User } from '../types';

const LEVEL_ICONS: Record<GreenLevelId, LucideIcon> = {
  semilla: Bean,
  brote: Sprout,
  arbol: TreeDeciduous,
  bosque: Trees,
};

const HISTORY_PREVIEW = 5;
const PARKINGS_PREVIEW = 3;

const TRANSACTION_LABELS: Record<GreenPointsTransaction['transaction_type'], string> = {
  earned: 'Llegada directa',
  redeemed: 'Canje del 10% OFF',
  refunded: 'Reserva reembolsada',
  restored: 'Puntos devueltos',
  adjustment: 'Ajuste',
};

const num = (n: number) => n.toLocaleString('es-AR');
const money = (n: number) => '$ ' + Math.round(n).toLocaleString('es-AR');

/** Lee "YYYY-MM-DD" o "YYYY-MM-DD HH:MM" como fecha local (sin correrla por la zona horaria). */
function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(value);
  if (m) {
    const [, y, mo, d, h = '0', mi = '0'] = m;
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const formatMonthYear = (value?: string | null) => {
  const date = parseDate(value);
  return date ? new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(date) : null;
};

const formatDay = (value?: string | null) => {
  const date = parseDate(value);
  return date ? new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }).format(date) : value ?? '';
};

const formatExpiry = (value?: string | null) => {
  const date = parseDate(value);
  return date ? new Intl.DateTimeFormat('es-AR', { month: '2-digit', year: 'numeric' }).format(date) : null;
};

const roleLabel = (role: User['role']) =>
  role === 'admin' ? 'Super Admin' : role === 'owner' ? 'Dueño de garaje' : 'Conductor';

const sectionTitle = 'text-lg font-extrabold tracking-[-0.02em] text-[var(--pk-tx)]';
const subTitle = 'text-[15px] font-bold text-[var(--pk-tx)]';
const divider = 'border-t border-[rgba(var(--pk-fg-rgb),0.08)]';
const textButton =
  'inline-flex min-h-11 items-center rounded-lg px-1 -mx-1 text-sm font-bold text-emerald-700 dark:text-emerald-400 underline-offset-4 hover:underline transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer';

export const ProfilePage: React.FC = () => {
  const { user, isAuthenticated, isAdmin, isOwner, isSuperAdmin } = useAuth();
  const isDriver = isAuthenticated && !isAdmin;

  if (!user) return null;

  const initial = (user.first_name?.[0] || user.email?.[0] || 'U').toUpperCase();
  const fullName = user.full_name || `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.email;
  const since = formatMonthYear(user.created_at);
  const expiry = formatExpiry(user.cud_expiration);

  return (
    <div className="pk-bg min-h-screen py-8 text-[var(--pk-tx)] transition-colors">
      <div className="mx-auto max-w-2xl space-y-4 px-4 sm:px-6">
        <h1 className="pk-title pk-load text-3xl">Mi perfil</h1>

        {/* Tus datos */}
        <section className="pk-card p-5 sm:p-6" aria-labelledby="perfil-nombre">
          <div className="flex items-center gap-4">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--pk-acc)] text-xl font-extrabold text-[var(--pk-on-acc)]"
              >
                {initial}
              </span>
            )}
            <div className="min-w-0">
              <h2 id="perfil-nombre" className="truncate text-xl font-extrabold tracking-[-0.02em]">
                {fullName}
              </h2>
              <p className="text-sm text-[var(--pk-tx2)]">
                {roleLabel(user.role)}
                {since ? ` · en PARKIA desde ${since}` : ''}
              </p>
            </div>
          </div>

          <dl className={`mt-4 divide-y divide-[rgba(var(--pk-fg-rgb),0.08)] ${divider}`}>
            <DataRow label="Email">{user.email}</DataRow>
            <DataRow label="Teléfono">
              {user.phone || <span className="font-normal text-[var(--pk-tx3)]">Sin cargar</span>}
            </DataRow>
            {user.cud_number && (
              <DataRow label="CUD">
                {user.cud_verified ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    Verificado{expiry ? `, vence ${expiry}` : ''}
                  </span>
                ) : (
                  'Pendiente de verificación'
                )}
              </DataRow>
            )}
          </dl>
        </section>

        {isDriver && <DriverSummary />}
        {isOwner && <OwnerSummary />}
        {isSuperAdmin && <AdminSummary />}
      </div>
    </div>
  );
};

const DataRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-baseline justify-between gap-4 py-2.5">
    <dt className="shrink-0 text-sm text-[var(--pk-tx3)]">{label}</dt>
    <dd className="min-w-0 text-right text-[15px] font-semibold [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

const CardSkeleton: React.FC = () => (
  <div className="pk-card space-y-3 p-5 sm:p-6" aria-hidden="true">
    <div className="h-11 w-48 animate-pulse rounded-xl bg-[rgba(var(--pk-fg-rgb),0.08)]" />
    <div className="h-2 w-full animate-pulse rounded-full bg-[rgba(var(--pk-fg-rgb),0.08)]" />
    <div className="h-5 w-64 max-w-full animate-pulse rounded-md bg-[rgba(var(--pk-fg-rgb),0.06)]" />
  </div>
);

const RetryCard: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div className="pk-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
    <p className="text-sm text-[var(--pk-tx2)]">{message} Revisá tu conexión y probá de nuevo.</p>
    <Button variant="outline" size="sm" onClick={onRetry}>
      Reintentar
    </Button>
  </div>
);

/** Conductor: nivel, saldo y avance; el detalle queda plegado en "Ver más". */
const DriverSummary: React.FC = () => {
  const { summary, loading, error, refresh } = useGreenPoints(true);
  const [expanded, setExpanded] = useState(false);
  const [allHistory, setAllHistory] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  if (loading && !summary) return <CardSkeleton />;
  if (!summary) {
    return error ? <RetryCard message="No pudimos cargar tus Green Points." onRetry={() => refresh()} /> : null;
  }

  const points = earnedPoints(summary);
  const level = getGreenLevel(points);
  const Icon = LEVEL_ICONS[level.current.id];
  const discount = summary.discount_percent || 10;
  const trips = summary.completed_direct_trips ?? 0;
  const history = summary.history ?? [];
  const shownHistory = allHistory ? history : history.slice(0, HISTORY_PREVIEW);

  return (
    <>
      <section className="pk-card p-5 sm:p-6" aria-labelledby="perfil-nivel">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="perfil-nivel" className="text-lg font-extrabold leading-tight">
                {levelLabel(level.current)}
              </h2>
              <p className="text-sm text-[var(--pk-tx2)] tabular-nums">{num(points)} puntos ganados</p>
            </div>
          </div>
          <p className="shrink-0 text-right leading-tight">
            <span className="block text-2xl font-extrabold tabular-nums">{num(summary.balance ?? 0)}</span>
            <span className="text-sm text-[var(--pk-tx2)]">Green Points</span>
          </p>
        </div>

        <GreenProgress
          className="mt-4"
          value={level.progress}
          label={level.next ? `Avance hacia ${levelLabel(level.next)}` : 'Nivel máximo alcanzado'}
        />
        <div className="mt-2 space-y-0.5 text-sm text-[var(--pk-tx2)]">
          <p>
            {level.next ? (
              <>
                Te faltan <b className="font-bold text-[var(--pk-tx)] tabular-nums">{num(level.pointsToNext)} puntos</b> para{' '}
                {levelLabel(level.next)}.
              </>
            ) : (
              'Llegaste al nivel más alto.'
            )}
          </p>
          <p>
            {summary.has_discount_available ? (
              <b className="font-bold text-emerald-700 dark:text-emerald-400">
                Tenés {discount}% OFF en tu próxima reserva. Se aplica solo.
              </b>
            ) : (
              <>
                Te faltan{' '}
                <b className="font-bold text-[var(--pk-tx)] tabular-nums">{num(summary.points_to_next_discount)} puntos</b> para tu{' '}
                {discount}% OFF.
              </>
            )}
          </p>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-6">
          <button type="button" className={textButton} onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
            {expanded ? 'Ver menos' : 'Ver más'}
          </button>
          <button type="button" className={textButton} onClick={() => setInfoOpen(true)}>
            Cómo funciona
          </button>
        </div>

        {expanded && (
          <div className={`mt-2 space-y-5 pt-4 text-sm ${divider}`}>
            {trips > 0 && (
              <p className="text-[var(--pk-tx2)] tabular-nums">
                Tu impacto: {num(summary.co2_saved_kg)} kg de CO₂ y {num(summary.km_saved)} km evitados en {num(trips)}{' '}
                {trips === 1 ? 'llegada directa' : 'llegadas directas'}.
              </p>
            )}

            <div>
              <h3 className={subTitle}>Niveles</h3>
              <ol className="mt-1.5 space-y-1">
                {GREEN_LEVELS.map((lvl) => {
                  const isCurrent = lvl.id === level.current.id;
                  return (
                    <li
                      key={lvl.id}
                      className={`flex justify-between gap-4 ${isCurrent ? 'font-bold text-[var(--pk-tx)]' : 'text-[var(--pk-tx2)]'}`}
                      aria-current={isCurrent ? 'step' : undefined}
                    >
                      <span>
                        {levelLabel(lvl)}
                        {isCurrent ? ' (tu nivel)' : ''}
                      </span>
                      <span className="tabular-nums text-[var(--pk-tx3)]">{num(lvl.min)} pts</span>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div>
              <h3 className={subTitle}>Últimos movimientos</h3>
              {history.length === 0 ? (
                <p className="mt-1.5 text-[var(--pk-tx2)]">
                  Todavía no sumaste puntos. Mostrá tu QR al llegar y, cuando termine la reserva, sumás 10.{' '}
                  <Link to="/search" className="font-bold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
                    Buscar lugar
                  </Link>
                </p>
              ) : (
                <>
                  <ul className="mt-1 divide-y divide-[rgba(var(--pk-fg-rgb),0.08)]">
                    {shownHistory.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-4 py-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--pk-tx)]">{item.parking_name || item.description}</p>
                          <p className="text-[13px] text-[var(--pk-tx3)]">
                            {TRANSACTION_LABELS[item.transaction_type] ?? item.transaction_type_display}, {formatDay(item.created_at)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-extrabold tabular-nums ${
                            item.points >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {item.points > 0 ? `+${item.points}` : item.points} pts
                        </span>
                      </li>
                    ))}
                  </ul>
                  {history.length > HISTORY_PREVIEW && (
                    <button
                      type="button"
                      className={textButton}
                      onClick={() => setAllHistory((v) => !v)}
                      aria-expanded={allHistory}
                    >
                      {allHistory ? 'Ver menos movimientos' : `Ver todos (${history.length})`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <ParkForGoodModal isOpen={infoOpen} onClose={() => setInfoOpen(false)} />
    </>
  );
};

// Se definen afuera para que la referencia sea estable entre renders.
const loadMyParkings = () => parkingService.getMyParkings();
const loadDashboard = () => adminService.getDashboardStats();

/** Carga datos una vez; retry vuelve a pedirlos. */
function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    load()
      .then((result) => alive && setData(result))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [load, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  return { data, failed, retry };
}

/** Cifra arriba y etiqueta abajo: si una etiqueta ocupa dos líneas, las cifras siguen alineadas. */
const Stats: React.FC<{ items: { value: string; label: string }[]; className: string }> = ({ items, className }) => (
  <dl className={`mt-3 grid gap-3 ${className}`}>
    {items.map((stat) => (
      <div key={stat.label} className="flex flex-col-reverse justify-end">
        <dt className="text-[13px] leading-snug text-[var(--pk-tx3)]">{stat.label}</dt>
        <dd className="text-lg font-extrabold tabular-nums">{stat.value}</dd>
      </div>
    ))}
  </dl>
);

/** Dueño de garaje: cuántos estacionamientos tiene, plazas y lugares libres. */
const OwnerSummary: React.FC = () => {
  const { data, failed, retry } = useLoad<Parking[]>(loadMyParkings);
  const [expanded, setExpanded] = useState(false);

  if (failed) return <RetryCard message="No pudimos cargar tus estacionamientos." onRetry={retry} />;
  if (!data) return <CardSkeleton />;

  const totalSpaces = data.reduce((sum, p) => sum + (p.total_spaces ?? 0), 0);
  const freeSpaces = data.reduce((sum, p) => sum + (p.available_spaces ?? 0), 0);
  const shown = expanded ? data : data.slice(0, PARKINGS_PREVIEW);

  return (
    <section className="pk-card p-5 sm:p-6" aria-labelledby="perfil-garajes">
      <h2 id="perfil-garajes" className={sectionTitle}>Tus estacionamientos</h2>
      <Stats
        className="grid-cols-3"
        items={[
          { value: num(data.length), label: data.length === 1 ? 'estacionamiento' : 'estacionamientos' },
          { value: num(totalSpaces), label: 'plazas' },
          { value: num(freeSpaces), label: 'libres ahora' },
        ]}
      />

      {data.length === 0 ? (
        <p className={`mt-4 pt-4 text-sm text-[var(--pk-tx2)] ${divider}`}>Todavía no tenés estacionamientos asignados.</p>
      ) : (
        <ul className={`mt-4 divide-y divide-[rgba(var(--pk-fg-rgb),0.08)] ${divider}`}>
          {shown.map((p) => (
            <li key={p.id} className="flex items-baseline justify-between gap-4 py-2.5">
              <span className="min-w-0 truncate text-[15px] font-semibold">{p.name}</span>
              <span className="shrink-0 text-sm text-[var(--pk-tx2)] tabular-nums">
                {num(p.available_spaces ?? 0)} de {num(p.total_spaces ?? 0)} libres
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex flex-wrap gap-x-6">
        {data.length > PARKINGS_PREVIEW && (
          <button type="button" className={textButton} onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
            {expanded ? 'Ver menos' : `Ver más (${data.length - PARKINGS_PREVIEW})`}
          </button>
        )}
        <Link to="/admin/spaces" className={textButton}>
          Ir a Plazas en vivo
        </Link>
      </div>
    </section>
  );
};

/** Admin: resumen de la plataforma; el detalle está en el panel. */
const AdminSummary: React.FC = () => {
  const { data, failed, retry } = useLoad<AdminDashboardData>(loadDashboard);

  if (failed) return <RetryCard message="No pudimos cargar el resumen de la plataforma." onRetry={retry} />;
  if (!data) return <CardSkeleton />;

  const k = data.kpis;

  return (
    <section className="pk-card p-5 sm:p-6" aria-labelledby="perfil-plataforma">
      <h2 id="perfil-plataforma" className={sectionTitle}>Resumen de la plataforma</h2>
      <Stats
        className="grid-cols-2 sm:grid-cols-4"
        items={[
          { value: `${num(k.active_parkings)} de ${num(k.total_parkings)}`, label: 'garajes activos' },
          { value: num(k.total_reservations), label: `reservas, ${num(k.today_reservations)} hoy` },
          { value: `${k.occupancy_rate}%`, label: 'de ocupación ahora' },
          { value: money(Number(k.total_revenue) || 0), label: 'en ingresos' },
        ]}
      />
      <Link to="/admin" className={`${textButton} mt-2`}>
        Ver panel completo
      </Link>
    </section>
  );
};
