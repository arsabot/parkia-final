// Métricas de alcance de PARKIA con datos reales (Django /api/stats/public/ o Supabase public_stats()).
// Los números cuentan hacia arriba cuando el bloque entra en pantalla.
import React, { useEffect, useRef, useState } from 'react';
import { statsService } from '../../services/statsService';
import type { PublicStats } from '../../types';
import { useI18n } from '../../i18n/core';

const fmt = (n: number, decimals = 0, locale = 'es-AR') =>
  n.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

function useCountUp(target: number, run: boolean, ms = 1800) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVal(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / ms);
      setVal(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return val;
}

const ICONS = {
  users: <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />,
  check: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" /></>,
  route: <><circle cx="6" cy="19" r="3" /><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" /><circle cx="18" cy="5" r="3" /></>,
  parking: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M9 17V7h4a3 3 0 0 1 0 6H9" /></>,
  fuel: <><path d="M3 22V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17M3 22h12M6 8h6" /><path d="M15 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V8.5L19 5.5" /></>,
  leaf: <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10zM2 21c0-3 1.85-5.36 5.08-6" />,
};

type CardProps = { icon: keyof typeof ICONS; value: number; decimals?: number; suffix?: string; title: string; sub?: string; run: boolean; delay: number };

const StatCard: React.FC<CardProps> = ({ icon, value, decimals = 0, suffix = '', title, sub, run, delay }) => {
  const v = useCountUp(value, run);
  const { locale } = useI18n();
  return (
    <div className={`pk-stat ${run ? 'in' : ''}`} style={{ transitionDelay: `${delay}s` }}>
      <span className="pk-stat-ic" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICONS[icon]}</svg>
      </span>
      <strong className="pk-stat-n">
        {fmt(v, decimals, locale)}
        {suffix && <span>{suffix}</span>}
      </strong>
      <b className="pk-stat-t">{title}</b>
      {sub && <small className="pk-stat-s">{sub}</small>}
    </div>
  );
};

export const ImpactStats: React.FC = () => {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const { t, locale } = useI18n();
  const num = (n: number) => fmt(n, 0, locale);
  const [failed, setFailed] = useState(false);
  const [run, setRun] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    statsService
      .getPublicStats()
      .then((s) => alive && setStats(s))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || run) return;
    if (!('IntersectionObserver' in window)) {
      setRun(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRun(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [run, stats]);

  if (failed) return null;

  const s = stats;
  const co2Tons = s ? s.co2_avoided_kg >= 1000 : false;
  const fuel = s ? (s.fuel_avoided_l ?? s.completed_reservations * 0.5) : 0;

  return (
    <div className="pk-impact" ref={ref}>
      <div className="pk-impact-head">
        <span className="pk-eyebrow-l">{t('stats.eyebrow')}</span>
        <h3>{t('stats.title')}</h3>
        <p>{t('stats.sub')}</p>
      </div>
      <div className="pk-impact-grid">
        <StatCard
          icon="users"
          run={run && !!s}
          delay={0}
          value={s?.percent_users_with_reservation ?? 0}
          suffix="%"
          title={t('stats.usersTitle')}
          sub={s ? t('stats.usersSub', { n: num(s.registered_users) }) : t('common.loading')}
        />
        <StatCard
          icon="parking"
          run={run && !!s}
          delay={0.1}
          value={s?.parkings ?? 0}
          title={t('stats.parkingsTitle')}
          sub={s ? (s.spaces ? t('stats.spacesSub', { n: num(s.spaces) }) : t('stats.inCaba')) : t('common.loading')}
        />
        <StatCard
          icon="check"
          run={run && !!s}
          delay={0.2}
          value={s?.completed_reservations ?? 0}
          title={t('stats.bookingsTitle')}
        />
        <StatCard
          icon="route"
          run={run && !!s}
          delay={0.3}
          value={s?.km_avoided ?? 0}
          suffix=" km"
          title={t('stats.kmTitle')}
          sub={s ? t('stats.kmSub', { n: num(s.km_per_reservation) }) : t('common.loading')}
        />
        <StatCard
          icon="fuel"
          run={run && !!s}
          delay={0.35}
          value={fuel}
          decimals={Number.isInteger(fuel) ? 0 : 1}
          suffix=" L"
          title={t('stats.fuelTitle')}
          sub={s ? t('stats.fuelSub', { n: fmt(s.fuel_l_per_reservation ?? 0.5, 1, locale) }) : t('common.loading')}
        />
        <StatCard
          icon="leaf"
          run={run && !!s}
          delay={0.4}
          value={s ? (co2Tons ? s.co2_avoided_kg / 1000 : s.co2_avoided_kg) : 0}
          decimals={co2Tons ? 1 : 0}
          suffix={co2Tons ? ' t' : ' kg'}
          title={t('stats.co2Title')}
          sub={s ? t('stats.co2Sub', { n: num(s.co2_kg_per_reservation) }) : t('common.loading')}
        />
      </div>
    </div>
  );
};
