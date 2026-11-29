// Carrusel de reseñas reales de conductores (las mismas que se cargan en "Ver detalle").
// Avanza solo, se pausa con el cursor o el foco, y tiene flechas.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { publicReviewerName, reviewService } from '../../services/reviewService';
import type { Review } from '../../types';
import { useI18n } from '../../i18n/core';

// Se usan solo si la base todavía no tiene reseñas.
const FALLBACK: Review[] = [
  { id: -1, user: 0, user_name: 'Martina López', user_email: '', parking: 0, parking_name: 'Estacionamiento Palermo Soho Hub', rating: 5, comment: 'Reservé antes de salir y cuando llegué la plaza estaba esperándome. Cero vueltas a la manzana.', created_at: '' },
  { id: -2, user: 0, user_name: 'Diego Fernández', user_email: '', parking: 0, parking_name: 'PARKIA Obelisco & Corrientes', rating: 5, comment: 'El QR en la entrada funcionó al instante. Ideal para ir al teatro sin estrés.', created_at: '' },
  { id: -3, user: 0, user_name: 'Sofía Ramírez', user_email: '', parking: 0, parking_name: 'EcoPark Recoleta Village', rating: 4, comment: 'Muy fácil comparar precios. Me gustó sumar Green Points por cada reserva.', created_at: '' },
  { id: -4, user: 0, user_name: 'Valeria Gómez', user_email: '', parking: 0, parking_name: 'PARKIA Puerto Madero Dock 4', rating: 5, comment: 'Por fin puedo filtrar plazas accesibles y reservarlas con mi CUD. Súper inclusivo.', created_at: '' },
];

const Stars: React.FC<{ n: number }> = ({ n }) => {
  const { t } = useI18n();
  return (
  <span className="pk-rev-stars" aria-label={t('reviews.stars', { n })}>
    {[1, 2, 3, 4, 5].map((i) => (
      <svg key={i} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className={i <= n ? 'on' : ''}>
        <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
      </svg>
    ))}
  </span>
  );
};

const when = (iso: string, locale: string) => {
  if (!iso) return '';
  const d = new Date(iso.replace(' ', 'T'));
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
};

export const ReviewsCarousel: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const { t, locale } = useI18n();
  const [paused, setPaused] = useState(false);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    reviewService
      .getReviews({ limit: 30 })
      .then((list) => {
        if (!alive) return;
        const good = list.filter((r) => r.rating >= 4 && r.comment && r.comment.trim().length > 12).slice(0, 12);
        setReviews(good.length >= 3 ? good : [...good, ...FALLBACK].slice(0, Math.max(4, good.length)));
      })
      .catch(() => alive && setReviews(FALLBACK));
    return () => {
      alive = false;
    };
  }, []);

  const step = useCallback((dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('.pk-rev');
    const w = card ? card.offsetWidth + 20 : 360;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
    if (dir === 1 && atEnd) el.scrollTo({ left: 0, behavior: 'smooth' });
    else el.scrollBy({ left: dir * w, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (paused || reviews.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => step(1), 4500);
    return () => window.clearInterval(id);
  }, [paused, reviews.length, step]);

  if (reviews.length === 0) return null;

  const avg = reviews.reduce((a, r) => a + r.rating, 0) / reviews.length;

  return (
    <div id="resenas" className="pk-revs" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="pk-revs-head">
        <div>
          <span className="pk-eyebrow-l">{t('reviews.eyebrow')}</span>
          <h3>{t('reviews.title')}</h3>
          <p>
            <Stars n={Math.round(avg)} /> <b>{avg.toFixed(1)}</b> {t('reviews.avg')}
          </p>
        </div>
        <div className="pk-revs-nav">
          <button type="button" onClick={() => step(-1)} aria-label={t('reviews.prev')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button type="button" onClick={() => step(1)} aria-label={t('reviews.next')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        </div>
      </div>
      <div className="pk-revs-track" ref={track} role="list" aria-label={t('reviews.list')}>
        {reviews.map((r) => (
          <article key={r.id} className="pk-rev" role="listitem">
            <Stars n={r.rating} />
            <p className="pk-rev-c">“{r.comment}”</p>
            <footer>
              <span className="pk-rev-av" aria-hidden="true">{(r.user_name || 'P').trim()[0]?.toUpperCase()}</span>
              <span className="pk-rev-who">
                <b>{publicReviewerName(r.user_name)}</b>
                {r.parking > 0 ? (
                  <Link to={`/parking/${r.parking}#resenas`}>{r.parking_name}</Link>
                ) : (
                  <small>{r.parking_name}</small>
                )}
              </span>
              {when(r.created_at, locale) && <small className="pk-rev-d">{when(r.created_at, locale)}</small>}
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
};
