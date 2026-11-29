// Mi perfil: datos de la cuenta y, para conductores, el nivel según los Green Points
// ganados, el avance al próximo 10% OFF, el impacto y el historial de puntos.
// Los datos son de solo lectura.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Accessibility, Bean, Check, Sprout, TreeDeciduous, Trees } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGreenPoints } from '../hooks/useGreenPoints';
import { GreenProgress } from '../components/greenPoints/GreenProgress';
import { ParkForGoodModal } from '../components/greenPoints/ParkForGoodModal';
import { Button } from '../components/common/Button';
import { GREEN_LEVELS, earnedPoints, getGreenLevel } from '../utils/greenLevels';
import type { GreenLevelId } from '../utils/greenLevels';
import type { GreenPointsSummary, GreenPointsTransaction, User } from '../types';

const LEVEL_ICONS: Record<GreenLevelId, LucideIcon> = {
  semilla: Bean,
  brote: Sprout,
  arbol: TreeDeciduous,
  bosque: Trees,
};

const HISTORY_PREVIEW = 5;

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
const textButton =
  'inline-flex min-h-11 items-center rounded-lg px-1 -mx-1 text-sm font-bold text-emerald-700 dark:text-emerald-400 underline-offset-4 hover:underline transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer';

export const ProfilePage: React.FC = () => {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const isDriver = isAuthenticated && !isAdmin;
  const { summary, loading, error, refresh } = useGreenPoints(isDriver);
  const [infoOpen, setInfoOpen] = useState(false);

  if (!user) return null;

  const initial = (user.first_name?.[0] || user.email?.[0] || 'U').toUpperCase();
  const fullName = user.full_name || `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.email;
  const since = formatMonthYear(user.created_at);
  const showSkeleton = isDriver && loading && !summary;
  const showError = isDriver && !loading && !summary && !!error;

  return (
    <div className="pk-bg min-h-screen py-10 text-[var(--pk-tx)] transition-colors">
      <div className="mx-auto max-w-3xl space-y-6 px-4 sm:px-6 lg:px-8">
        <h1 className="pk-title pk-load text-3xl sm:text-4xl">Mi perfil</h1>

        {/* Quién sos y tu nivel */}
        <section className="pk-card p-5 sm:p-7" aria-labelledby="perfil-nombre">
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
              <h2 id="perfil-nombre" className="truncate text-xl font-extrabold tracking-[-0.02em] sm:text-2xl">
                {fullName}
              </h2>
              <p className="text-sm text-[var(--pk-tx2)]">
                {roleLabel(user.role)}
                {since ? ` en PARKIA desde ${since}` : ''}
              </p>
            </div>
          </div>

          {showSkeleton && <LevelSkeleton />}
          {isDriver && summary && <LevelBlock summary={summary} />}
        </section>

        {showSkeleton && <div className="pk-card h-64 animate-pulse" aria-hidden="true" />}

        {showError && (
          <div className="pk-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <p className="text-sm text-[var(--pk-tx2)]">
              No pudimos cargar tus Green Points. Revisá tu conexión y probá de nuevo.
            </p>
            <Button variant="outline" size="sm" onClick={() => refresh()}>
              Reintentar
            </Button>
          </div>
        )}

        {isDriver && summary && (
          <>
            <BalanceCard summary={summary} onOpenInfo={() => setInfoOpen(true)} />
            <HistoryCard history={summary.history ?? []} />
          </>
        )}

        {/* Datos de la cuenta */}
        <section className="pk-card p-5 sm:p-7" aria-labelledby="perfil-datos">
          <h2 id="perfil-datos" className={sectionTitle}>Tus datos</h2>
          <dl className="mt-3 divide-y divide-[rgba(var(--pk-fg-rgb),0.08)]">
            <DataRow label="Nombre">{fullName}</DataRow>
            <DataRow label="Email">{user.email}</DataRow>
            <DataRow label="Teléfono">
              {user.phone || <span className="text-[var(--pk-tx3)]">Sin cargar</span>}
            </DataRow>
            <DataRow label="Tipo de cuenta">{roleLabel(user.role)}</DataRow>
            {user.cud_number && (
              <DataRow label="CUD">
                {user.cud_verified ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    Verificado
                    {formatExpiry(user.cud_expiration) ? `, vence ${formatExpiry(user.cud_expiration)}` : ''}
                  </span>
                ) : (
                  'Pendiente de verificación'
                )}
              </DataRow>
            )}
          </dl>
        </section>
      </div>

      <ParkForGoodModal isOpen={infoOpen} onClose={() => setInfoOpen(false)} />
    </div>
  );
};

const DataRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid gap-0.5 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
    <dt className="text-sm text-[var(--pk-tx3)]">{label}</dt>
    <dd className="text-[15px] font-semibold [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

const LevelSkeleton: React.FC = () => (
  <div className="mt-6 space-y-3 border-t border-[rgba(var(--pk-fg-rgb),0.08)] pt-6" aria-hidden="true">
    <div className="h-6 w-40 animate-pulse rounded-lg bg-[rgba(var(--pk-fg-rgb),0.08)]" />
    <div className="h-2 w-full animate-pulse rounded-full bg-[rgba(var(--pk-fg-rgb),0.08)]" />
    <div className="h-16 w-full animate-pulse rounded-xl bg-[rgba(var(--pk-fg-rgb),0.05)]" />
  </div>
);

const LevelBlock: React.FC<{ summary: GreenPointsSummary }> = ({ summary }) => {
  const points = earnedPoints(summary);
  const level = getGreenLevel(points);
  const Icon = LEVEL_ICONS[level.current.id];

  return (
    <div className="mt-6 border-t border-[rgba(var(--pk-fg-rgb),0.08)] pt-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <p className="text-lg font-extrabold leading-tight">Nivel {level.current.name}</p>
          <p className="text-sm text-[var(--pk-tx2)] tabular-nums">{num(points)} puntos ganados</p>
        </div>
      </div>

      <GreenProgress
        className="mt-4"
        value={level.progress}
        label={level.next ? `Avance hacia el nivel ${level.next.name}` : 'Nivel máximo alcanzado'}
      />
      <p className="mt-2 text-sm text-[var(--pk-tx2)]">
        {level.next ? (
          <>
            Te faltan <b className="font-bold text-[var(--pk-tx)] tabular-nums">{num(level.pointsToNext)} puntos</b> para{' '}
            {level.next.name}.
          </>
        ) : (
          'Llegaste al nivel más alto. Cada llegada directa sigue sumando para tu 10% OFF.'
        )}
      </p>

      <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Niveles de Green Points">
        {GREEN_LEVELS.map((lvl, i) => {
          const StepIcon = LEVEL_ICONS[lvl.id];
          const reached = i <= level.index;
          const isCurrent = i === level.index;
          return (
            <li key={lvl.id} className="flex flex-col items-center text-center" aria-current={isCurrent ? 'step' : undefined}>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full ${
                  isCurrent
                    ? 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-emerald-950'
                    : reached
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'bg-[rgba(var(--pk-fg-rgb),0.06)] text-[var(--pk-tx3)]'
                }`}
              >
                <StepIcon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className={`mt-1.5 text-[13px] font-bold ${reached ? 'text-[var(--pk-tx)]' : 'text-[var(--pk-tx3)]'}`}>
                {lvl.name}
              </span>
              <span className="text-xs text-[var(--pk-tx3)] tabular-nums">{lvl.min} pts</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

const BalanceCard: React.FC<{ summary: GreenPointsSummary; onOpenInfo: () => void }> = ({ summary, onOpenInfo }) => {
  const threshold = summary.redemption_threshold || 100;
  const balance = summary.balance ?? 0;
  const ready = summary.has_discount_available;
  const discount = summary.discount_percent || 10;
  const causes = summary.causes;

  return (
    <section className="pk-card p-5 sm:p-7" aria-labelledby="perfil-gp">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="perfil-gp" className={sectionTitle}>Tus Green Points</h2>
        <p className="text-sm text-[var(--pk-tx2)]">
          <span className="text-2xl font-extrabold text-[var(--pk-tx)] tabular-nums">{num(balance)}</span> disponibles
        </p>
      </div>

      <GreenProgress
        className="mt-4"
        value={ready ? 1 : balance / threshold}
        label={`Avance hacia el ${discount}% de descuento`}
      />
      <p className="mt-2 text-sm text-[var(--pk-tx2)]">
        {ready ? (
          <b className="font-bold text-emerald-700 dark:text-emerald-400">
            Tenés {discount}% OFF en tu próxima reserva. Se aplica solo.
          </b>
        ) : (
          <>
            Te faltan <b className="font-bold text-[var(--pk-tx)] tabular-nums">{num(summary.points_to_next_discount)} puntos</b> para
            tu {discount}% OFF.
          </>
        )}
      </p>

      <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-[rgba(var(--pk-fg-rgb),0.08)] pt-5">
        <div>
          <dt className="text-[13px] text-[var(--pk-tx3)]">CO₂ evitado</dt>
          <dd className="text-lg font-extrabold tabular-nums">{num(summary.co2_saved_kg)} kg</dd>
        </div>
        <div>
          <dt className="text-[13px] text-[var(--pk-tx3)]">Sin dar vueltas</dt>
          <dd className="text-lg font-extrabold tabular-nums">{num(summary.km_saved)} km</dd>
        </div>
        <div>
          <dt className="text-[13px] text-[var(--pk-tx3)]">Llegadas directas</dt>
          <dd className="text-lg font-extrabold tabular-nums">{num(summary.completed_direct_trips)}</dd>
        </div>
      </dl>

      {causes && (
        <div className="mt-5 space-y-2 border-t border-[rgba(var(--pk-fg-rgb),0.08)] pt-5">
          <p className="text-sm text-[var(--pk-tx2)]">Con todas las reservas, PARKIA ya destinó:</p>
          <ul className="space-y-1.5 text-sm">
            <li className="flex items-center gap-2">
              <Trees className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span className="flex-1">Ambiente, árboles nativos</span>
              <b className="font-bold tabular-nums">{money(causes.total_donated_environment)}</b>
            </li>
            <li className="flex items-center gap-2">
              <Accessibility className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span className="flex-1">Inclusión, accesibilidad universal</span>
              <b className="font-bold tabular-nums">{money(causes.total_donated_inclusion)}</b>
            </li>
          </ul>
        </div>
      )}

      <button type="button" onClick={onOpenInfo} className={`${textButton} mt-3`}>
        Cómo funciona Park for Good
      </button>
    </section>
  );
};

const HistoryCard: React.FC<{ history: GreenPointsTransaction[] }> = ({ history }) => {
  const [expanded, setExpanded] = useState(false);
  const items = expanded ? history : history.slice(0, HISTORY_PREVIEW);

  return (
    <section className="pk-card p-5 sm:p-7" aria-labelledby="perfil-historial">
      <h2 id="perfil-historial" className={sectionTitle}>Historial de puntos</h2>

      {history.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--pk-tx2)]">
          Todavía no sumaste puntos. Mostrá tu QR al llegar y, cuando termine la reserva, sumás 10.{' '}
          <Link to="/search" className="font-bold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
            Buscar lugar
          </Link>
        </p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-[rgba(var(--pk-fg-rgb),0.08)]">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold">{item.description}</p>
                  <p className="text-[13px] text-[var(--pk-tx3)]">
                    {formatDay(item.created_at)}
                    {item.parking_name ? `, ${item.parking_name}` : ''}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[15px] font-extrabold tabular-nums ${
                    item.points >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {item.points > 0 ? `+${item.points}` : item.points} pts
                </span>
              </li>
            ))}
          </ul>
          {history.length > HISTORY_PREVIEW && (
            <button type="button" className={`${textButton} mt-1`} onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              {expanded ? 'Ver menos' : `Ver todos (${history.length})`}
            </button>
          )}
        </>
      )}
    </section>
  );
};
