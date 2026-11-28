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

const LABELS = ['', 'Muy malo', 'Malo', 'Regular', 'Muy bueno', 'Excelente'];

const StarPicker: React.FC<{ value: number; onChange: (n: number) => void }> = ({ value, onChange }) => {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="pkr-picker" role="radiogroup" aria-label="Puntaje" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}: ${LABELS[n]}`}
          className={n <= shown ? 'on' : ''}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
        >
          <Star size={30} />
        </button>
      ))}
      <span className="pkr-picker-l">{shown ? LABELS[shown] : 'Elegí de 1 a 5 estrellas'}</span>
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

const when = (iso: string) => {
  const d = new Date((iso || '').replace(' ', 'T'));
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
};

interface Props {
  parkingId: number;
  onRatingChange?: (rating: number, count: number) => void;
}

export const ParkingReviews: React.FC<Props> = ({ parkingId, onRatingChange }) => {
  const { isAuthenticated, user } = useAuth();
  const { success, error } = useToast();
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
    if (!rating) return error('Elegí un puntaje de 1 a 5 estrellas.');
    if (comment.trim().length < 10) return error('Contanos un poco más: al menos 10 caracteres.');
    setSending(true);
    try {
      const mine = elig?.my_review;
      const saved = mine
        ? await reviewService.updateReview(mine.id, { rating, comment: comment.trim() })
        : await reviewService.createReview({ parking: parkingId, rating, comment: comment.trim() });
      success(mine ? '¡Actualizaste tu reseña!' : '¡Gracias por tu reseña! Ya se ve en la calificación.');
      setEditing(false);
      setElig({ can_review: false, reason: 'Ya dejaste tu reseña. Podés editarla cuando quieras.', my_review: saved });
      const list = await load();
      const avg = list.length ? list.reduce((a, r) => a + r.rating, 0) / list.length : 0;
      onRatingChange?.(Math.round(avg * 10) / 10, list.length);
    } catch (err) {
      error(err instanceof Error ? err.message : 'No se pudo guardar la reseña.');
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
          <h3>Reseñas</h3>
          <p>Opiniones reales: solo reseñan quienes completaron una reserva acá.</p>
        </div>
      </header>

      <div className="pkr-summary">
        <div className="pkr-avg">
          <strong>{stats.count ? stats.avg.toFixed(1) : '—'}</strong>
          <Stars n={stats.avg} size={20} />
          <small>{stats.count} {stats.count === 1 ? 'reseña' : 'reseñas'}</small>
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
          <Link to="/login" state={{ from: location }} className="pk-btn-ghost">Iniciá sesión</Link>
          <span>para dejar tu reseña si ya estacionaste acá.</span>
        </div>
      ) : formOpen ? (
        <form className="pkr-form pk-in" onSubmit={submit}>
          <b>{elig?.my_review ? 'Editá tu reseña' : '¿Qué te pareció este estacionamiento?'}</b>
          <StarPicker value={rating} onChange={setRating} />
          <textarea
            className="pk-input"
            rows={4}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Contá cómo fue tu experiencia: acceso, seguridad, limpieza, atención…"
            aria-label="Tu comentario"
          />
          <div className="pkr-form-foot">
            <small>{comment.trim().length}/1000</small>
            {editing && (
              <button type="button" className="pk-btn-ghost" onClick={() => setEditing(false)}>Cancelar</button>
            )}
            <button type="submit" className="pk-btn" disabled={sending}>{sending ? 'Publicando…' : elig?.my_review ? 'Guardar cambios' : 'Publicar reseña'}</button>
          </div>
        </form>
      ) : elig?.my_review ? (
        <div className="pkr-note mine">
          <span>Ya dejaste tu reseña ({elig.my_review.rating}★).</span>
          <button type="button" className="pk-btn-ghost" onClick={startEdit}><PencilLine size={16} /> Editar</button>
        </div>
      ) : elig ? (
        <div className="pkr-note"><span>{elig.reason}</span></div>
      ) : null}

      {/* Lista */}
      {loading ? (
        <p className="pkr-empty">Cargando reseñas…</p>
      ) : reviews.length === 0 ? (
        <p className="pkr-empty">Todavía no hay reseñas. ¡Completá una reserva y sé la primera persona en opinar!</p>
      ) : (
        <ul className="pkr-list">
          {shown.map((r) => (
            <li key={r.id} className={r.user === user?.id ? 'mine' : ''}>
              <span className="pkr-av" aria-hidden="true">{(r.user_name || 'P').trim()[0]?.toUpperCase()}</span>
              <div>
                <div className="pkr-li-head">
                  <b>{publicReviewerName(r.user_name)}{r.user === user?.id && <em> · Vos</em>}</b>
                  <small>{when(r.created_at)}</small>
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
          {showAll ? 'Ver menos' : `Ver las ${reviews.length} reseñas`}
        </button>
      )}
    </section>
  );
};
