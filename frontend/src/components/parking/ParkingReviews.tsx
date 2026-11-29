// Reseñas de un estacionamiento: resumen, formulario (solo para quien completó una
// reserva ahí) y lista. Al publicar se recalcula la calificación de la tarjeta.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageSquareText, PencilLine, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { publicReviewerName, reviewService } from '../../services/reviewService';
import type { Review, ReviewEligibility } from '../../types';
import './parkingReviews.css';
import { useI18n, type TKey } from '../../i18n/core';

const LABELS: TKey[] = ['rev.l1', 'rev.l1', 'rev.l2', 'rev.l3', 'rev.l4', 'rev.l5'];

const StarPicker: React.FC<{ value: number; onChange: (n: number) => void }> = ({ value, onChange }) => {
  const { t } = useI18n();
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="pkr-picker" role="radiogroup" aria-label={t('rev.score')} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={n === 1 ? t('rev.starAriaOne', { label: t(LABELS[n]) }) : t('rev.starAria', { n, label: t(LABELS[n]) })}
          className={n <= shown ? 'on' : ''}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
        >
          <Star size={30} />
        </button>
      ))}
      <span className="pkr-picker-l">{shown ? t(LABELS[shown]) : t('rev.pick')}</span>
    </div>
  );
};

const Stars: React.FC<{ n: number; size?: number }> = ({ n, size = 16 }) => (
  <span className="pkr-stars" aria-label={`${n} de 5 estrellas`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} size={size} className={i <= Math.round(n) ? 'on' : ''} aria-hidden="true" />
    ))}
  </span>
);

const when = (iso: string, locale: string) => {
  const d = new Date((iso || '').replace(' ', 'T'));
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
};

interface Props {
  parkingId: number;
  onRatingChange?: (rating: number, count: number) => void;
}

export const ParkingReviews: React.FC<Props> = ({ parkingId, onRatingChange }) => {
  const { isAuthenticated, user } = useAuth();
  const { success, error } = useToast();
  const { t, locale } = useI18n();
  const location = useLocation();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [elig, setElig] = useState<ReviewEligibility | null>(null);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await reviewService.getReviews({ parking_id: parkingId });
      setReviews(list);
      return list;
    } catch {
      return [];
    } finally {
      setLoading(false);
    }
  }, [parkingId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isAuthenticated) {
      setElig(null);
      return;
    }
    reviewService.getEligibility(parkingId).then(setElig).catch(() => setElig(null));
  }, [isAuthenticated, parkingId, user?.id]);

  const stats = useMemo(() => {
    const count = reviews.length;
    const avg = count ? reviews.reduce((a, r) => a + r.rating, 0) / count : 0;
    const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: reviews.filter((r) => r.rating === n).length }));
    return { count, avg, dist };
  }, [reviews]);

  const startEdit = () => {
    if (elig?.my_review) {
      setRating(elig.my_review.rating);
      setComment(elig.my_review.comment);
    }
    setEditing(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return error(t('rev.errScore'));
    if (comment.trim().length < 10) return error(t('rev.errShort'));
    setSending(true);
    try {
      const mine = elig?.my_review;
      const saved = mine
        ? await reviewService.updateReview(mine.id, { rating, comment: comment.trim() })
        : await reviewService.createReview({ parking: parkingId, rating, comment: comment.trim() });
      success(mine ? t('rev.updated') : t('rev.thanks'));
      setEditing(false);
      setElig({ can_review: false, reason: t('rev.already'), my_review: saved });
      const list = await load();
      const avg = list.length ? list.reduce((a, r) => a + r.rating, 0) / list.length : 0;
      onRatingChange?.(Math.round(avg * 10) / 10, list.length);
    } catch (err) {
      error(err instanceof Error ? err.message : t('rev.saveFail'));
    } finally {
      setSending(false);
    }
  };

  const shown = showAll ? reviews : reviews.slice(0, 4);
  const canWrite = !!elig?.can_review;
  const formOpen = canWrite || editing;

  return (
    <section id="resenas" className="pk-card pkr">
      <header className="pkr-head">
        <span className="pk-icon-tile"><MessageSquareText size={22} /></span>
        <div>
          <h3>{t('rev.title')}</h3>
          <p>{t('rev.sub')}</p>
        </div>
      </header>

      <div className="pkr-summary">
        <div className="pkr-avg">
          <strong>{stats.count ? stats.avg.toFixed(1) : '—'}</strong>
          <Stars n={stats.avg} size={20} />
          <small>{stats.count === 1 ? t('rev.one') : t('rev.many', { n: stats.count })}</small>
        </div>
        <div className="pkr-dist">
          {stats.dist.map(({ n, c }) => (
            <div key={n} className="pkr-bar">
              <span>{n}</span>
              <Star size={13} className="on" aria-hidden="true" />
              <i><b style={{ width: stats.count ? `${(c / stats.count) * 100}%` : '0%' }} /></i>
              <em>{c}</em>
            </div>
          ))}
        </div>
      </div>

      {/* Escribir o editar la propia reseña */}
      {!isAuthenticated ? (
        <div className="pkr-note">
          <Link to="/login" state={{ from: location }} className="pk-btn-ghost">{t('rev.login')}</Link>
          <span>{t('rev.loginTail')}</span>
        </div>
      ) : formOpen ? (
        <form className="pkr-form pk-in" onSubmit={submit}>
          <b>{elig?.my_review ? t('rev.editYours') : t('rev.question')}</b>
          <StarPicker value={rating} onChange={setRating} />
          <textarea
            className="pk-input"
            rows={4}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('rev.placeholder')}
            aria-label="Tu comentario"
          />
          <div className="pkr-form-foot">
            <small>{comment.trim().length}/1000</small>
            {editing && (
              <button type="button" className="pk-btn-ghost" onClick={() => setEditing(false)}>{t('rev.cancel')}</button>
            )}
            <button type="submit" className="pk-btn" disabled={sending}>{sending ? t('rev.publishing') : elig?.my_review ? t('rev.saveChanges') : t('rev.publish')}</button>
          </div>
        </form>
      ) : elig?.my_review ? (
        <div className="pkr-note mine">
          <span>{t('rev.yours', { r: elig.my_review.rating })}</span>
          <button type="button" className="pk-btn-ghost" onClick={startEdit}><PencilLine size={16} /> {t('rev.edit')}</button>
        </div>
      ) : elig ? (
        <div className="pkr-note"><span>{elig.reason}</span></div>
      ) : null}

      {/* Lista */}
      {loading ? (
        <p className="pkr-empty">{t('rev.loading')}</p>
      ) : reviews.length === 0 ? (
        <p className="pkr-empty">{t('rev.empty')}</p>
      ) : (
        <ul className="pkr-list">
          {shown.map((r) => (
            <li key={r.id} className={r.user === user?.id ? 'mine' : ''}>
              <span className="pkr-av" aria-hidden="true">{(r.user_name || 'P').trim()[0]?.toUpperCase()}</span>
              <div>
                <div className="pkr-li-head">
                  <b>{publicReviewerName(r.user_name)}{r.user === user?.id && <em>{t('rev.you')}</em>}</b>
                  <small>{when(r.created_at, locale)}</small>
                </div>
                <Stars n={r.rating} size={15} />
                <p>{r.comment}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {reviews.length > 4 && (
        <button type="button" className="pk-btn-ghost pkr-more" onClick={() => setShowAll((v) => !v)}>
          {showAll ? t('rev.less') : t('rev.all', { n: reviews.length })}
        </button>
      )}
    </section>
  );
};
