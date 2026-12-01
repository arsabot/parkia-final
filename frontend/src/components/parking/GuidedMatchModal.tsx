// Matching guiado con IA: ParkIA hace preguntas cortas (una por pantalla) y, con las
// respuestas, la búsqueda muestra solo los estacionamientos que cumplen, ordenados como
// "Recomendados". Las preguntas salen de los filtros de "Filtros y Orden".
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, LocateFixed, MapPin, Sparkles, X } from 'lucide-react';
import { AMENITIES, resolvePlace, type Amenity, type MatchPrefs } from '../../utils/matching';
import { POPULAR_PLACES, PLACES } from '../../data/places';
import './guidedMatch.css';
import { useI18n, type TKey, type TVars } from '../../i18n/core';
import { amenityLabelKey, amenityQuestionKey } from '../../i18n/matching';

interface Props {
  isOpen: boolean;
  initial?: MatchPrefs | null;
  onClose: () => void;
  onApply: (prefs: MatchPrefs) => void;
}

type StepId = 'dest' | 'price' | 'dist' | Amenity | 'done';

const PRICE_OPTS: Array<{ v: number; l: TKey; vars?: TVars }> = [
  { v: 3500, l: 'match.upTo', vars: { p: '$3.500' } },
  { v: 4000, l: 'match.upTo', vars: { p: '$4.000' } },
  { v: 4500, l: 'match.upTo', vars: { p: '$4.500' } },
  { v: 5000, l: 'match.upTo', vars: { p: '$5.000' } },
  { v: 0, l: 'match.anyPrice' },
];
const DIST_OPTS: Array<{ v: number; l: TKey; vars?: TVars }> = [
  { v: 0.5, l: 'match.under500' },
  { v: 1, l: 'match.upToKm', vars: { n: 1 } },
  { v: 2, l: 'match.upToKm', vars: { n: 2 } },
  { v: 5, l: 'match.upToKm', vars: { n: 5 } },
  { v: 0, l: 'match.anyDist' },
];

const empty = (): MatchPrefs => ({ needs: [] });

export const GuidedMatchModal: React.FC<Props> = ({ isOpen, initial, onClose, onApply }) => {
  const { t } = useI18n();
  const [prefs, setPrefs] = useState<MatchPrefs>(initial ?? empty());
  const [idx, setIdx] = useState(0);
  const [destText, setDestText] = useState(initial?.destination ?? '');
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPrefs(initial ?? empty());
    setDestText(initial?.destination ?? '');
    setIdx(0);
    setLocError('');
  }, [isOpen, initial]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen, onClose]);

  const hasOrigin = prefs.lat != null && prefs.lng != null;
  const steps: StepId[] = useMemo(
    () => ['dest', 'price', ...(hasOrigin ? (['dist'] as StepId[]) : []), ...AMENITIES.map((a) => a.key), 'done'],
    [hasOrigin]
  );
  const step = steps[Math.min(idx, steps.length - 1)];
  const progress = Math.round((Math.min(idx, steps.length - 1) / (steps.length - 1)) * 100);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [step, isOpen]);

  if (!isOpen) return null;

  const next = () => setIdx((i) => Math.min(i + 1, steps.length - 1));
  const back = () => setIdx((i) => Math.max(0, i - 1));
  const set = (patch: Partial<MatchPrefs>) => setPrefs((p) => ({ ...p, ...patch }));
  const setNeed = (k: Amenity, yes: boolean) =>
    setPrefs((p) => ({ ...p, needs: yes ? [...new Set([...p.needs, k])] : p.needs.filter((n) => n !== k) }));

  const chooseDest = (name: string) => {
    const place = resolvePlace(name) ?? PLACES.find((p) => p.name === name) ?? null;
    if (!place) {
      setLocError(t('match.errPlace'));
      return;
    }
    setLocError('');
    setDestText(place.name);
    set({ destination: place.name, lat: place.lat, lng: place.lng });
    next();
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocError(t('match.errNoGeo'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setDestText(t('search.myLocation'));
        set({ destination: 'Mi ubicación', lat: pos.coords.latitude, lng: pos.coords.longitude });
        next();
      },
      () => {
        setLocating(false);
        setLocError(t('match.errGeo'));
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const amenity = AMENITIES.find((a) => a.key === step);
  const suggestions = destText.trim().length > 1 ? PLACES.filter((p) => p.name.toLowerCase().includes(destText.trim().toLowerCase())).slice(0, 5) : [];

  return (
    <div className="pkg-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pkg pk-in" role="dialog" aria-modal="true" aria-labelledby="pkg-title" ref={dialogRef}>
        <header className="pkg-head">
          <span className="pkg-badge"><Sparkles size={16} /> {t('match.badge')}</span>
          <button type="button" className="pkg-x" onClick={onClose} aria-label={t('match.close')}><X size={20} /></button>
        </header>
        <div className="pkg-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
        <p className="pkg-count">{step === 'done' ? t('match.done') : t('match.question', { n: idx + 1, total: steps.length - 1 })}</p>

        <div className="pkg-body" key={step}>
          {step === 'dest' && (
            <>
              <h2 id="pkg-title">{t('match.whereTo')}</h2>
              <p className="pkg-sub">{t('match.whereSub')}</p>
              <form
                className="pkg-dest"
                onSubmit={(e) => {
                  e.preventDefault();
                  chooseDest(destText);
                }}
              >
                <MapPin size={20} aria-hidden="true" />
                <input data-autofocus value={destText} onChange={(e) => setDestText(e.target.value)} placeholder={t('match.destPlaceholder')} aria-label={t('match.destAria')} />
                <button type="submit" className="pk-btn">{t('match.ok')}</button>
              </form>
              {suggestions.length > 0 && (
                <div className="pkg-opts row">
                  {suggestions.map((p) => (
                    <button key={p.name} type="button" className="pk-chip" onClick={() => chooseDest(p.name)}>{p.name}</button>
                  ))}
                </div>
              )}
              <div className="pkg-opts row">
                {POPULAR_PLACES.map((n) => (
                  <button key={n} type="button" className="pk-chip" aria-pressed={prefs.destination === n} onClick={() => chooseDest(n)}>{n}</button>
                ))}
              </div>
              <button type="button" className="pkg-opt pkg-loc" onClick={useMyLocation} disabled={locating}>
                <LocateFixed size={18} /> {locating ? t('match.locating') : t('match.useLocation')}
              </button>
              {locError && <p className="pkg-err" role="alert">{locError}</p>}
            </>
          )}

          {step === 'price' && (
            <>
              <h2 id="pkg-title">{t('match.priceQ')}</h2>
              <div className="pkg-opts">
                {PRICE_OPTS.map((o, i) => (
                  <button
                    key={o.v}
                    type="button"
                    data-autofocus={i === 0 ? true : undefined}
                    className={`pkg-opt ${(prefs.max_price ?? 0) === o.v && (o.v !== 0 || prefs.max_price === undefined) ? 'on' : ''}`}
                    onClick={() => {
                      set({ max_price: o.v || undefined });
                      next();
                    }}
                  >
                    {t(o.l, o.vars)}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 'dist' && (
            <>
              <h2 id="pkg-title">{t('match.distQ', { d: prefs.destination === 'Mi ubicación' ? t('match.yourLocation') : prefs.destination ?? '' })}</h2>
              <div className="pkg-opts">
                {DIST_OPTS.map((o, i) => (
                  <button
                    key={o.v}
                    type="button"
                    data-autofocus={i === 0 ? true : undefined}
                    className={`pkg-opt ${(prefs.max_distance ?? 0) === o.v ? 'on' : ''}`}
                    onClick={() => {
                      set({ max_distance: o.v || undefined });
                      next();
                    }}
                  >
                    {t(o.l, o.vars)}
                  </button>
                ))}
              </div>
            </>
          )}

          {amenity && (
            <>
              <h2 id="pkg-title">{t(amenityQuestionKey(amenity.key))}</h2>
              <div className="pkg-opts two">
                <button type="button" data-autofocus className={`pkg-opt ${prefs.needs.includes(amenity.key) ? 'on' : ''}`} onClick={() => { setNeed(amenity.key, true); next(); }}>
                  <Check size={18} /> {t('match.yes')}
                </button>
                <button type="button" className="pkg-opt" onClick={() => { setNeed(amenity.key, false); next(); }}>
                  {t('match.dontCare')}
                </button>
              </div>
            </>
          )}

          {step === 'done' && (
            <>
              <h2 id="pkg-title">{t('match.doneTitle')}</h2>
              <ul className="pkg-summary">
                <li><span>{t('match.destination')}</span><b>{prefs.destination === 'Mi ubicación' ? t('search.myLocation') : prefs.destination ?? t('match.noDest')}</b></li>
                <li><span>{t('match.maxPrice')}</span><b>{prefs.max_price ? `$${prefs.max_price.toLocaleString('es-AR')}/h` : t('match.noLimit')}</b></li>
                {hasOrigin && <li><span>{t('match.distance')}</span><b>{prefs.max_distance ? (prefs.max_distance < 1 ? `${prefs.max_distance * 1000} m` : `${prefs.max_distance} km`) : t('match.noLimit')}</b></li>}
                <li><span>{t('match.needs')}</span><b>{prefs.needs.length ? prefs.needs.map((k) => t(amenityLabelKey(k))).join(' · ') : t('match.nothing')}</b></li>
              </ul>
              <p className="pkg-sub">{t('match.doneSub')} <b>{t('match.recommended')}</b>.</p>
              <button type="button" data-autofocus className="pk-btn pkg-apply" onClick={() => onApply(prefs)}>
                <Sparkles size={18} /> {t('match.seeMine')}
              </button>
            </>
          )}
        </div>

        <footer className="pkg-foot">
          <button type="button" className="pkg-link" onClick={back} disabled={idx === 0}><ArrowLeft size={16} /> {t('match.back')}</button>
          {step !== 'done' && (
            <button type="button" className="pkg-link" onClick={next}>{t('match.skip')}</button>
          )}
        </footer>
      </div>
    </div>
  );
};
