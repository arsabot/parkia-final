// Matching guiado con IA: ParkIA hace preguntas cortas (una por pantalla) y, con las
// respuestas, la búsqueda muestra solo los estacionamientos que cumplen, ordenados como
// "Recomendados". Las preguntas salen de los filtros de "Filtros y Orden".
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, LocateFixed, MapPin, Sparkles, X } from 'lucide-react';
import { AMENITIES, resolvePlace, type Amenity, type MatchPrefs } from '../../utils/matching';
import { POPULAR_PLACES, PLACES } from '../../data/places';
import './guidedMatch.css';

interface Props {
  isOpen: boolean;
  initial?: MatchPrefs | null;
  onClose: () => void;
  onApply: (prefs: MatchPrefs) => void;
}

type StepId = 'dest' | 'price' | 'dist' | Amenity | 'done';

const PRICE_OPTS = [
  { v: 3500, l: 'Hasta $3.500' },
  { v: 4000, l: 'Hasta $4.000' },
  { v: 4500, l: 'Hasta $4.500' },
  { v: 5000, l: 'Hasta $5.000' },
  { v: 0, l: 'No importa el precio' },
];
const DIST_OPTS = [
  { v: 0.5, l: 'A menos de 500 m' },
  { v: 1, l: 'Hasta 1 km' },
  { v: 2, l: 'Hasta 2 km' },
  { v: 5, l: 'Hasta 5 km' },
  { v: 0, l: 'No importa la distancia' },
];

const empty = (): MatchPrefs => ({ needs: [] });

export const GuidedMatchModal: React.FC<Props> = ({ isOpen, initial, onClose, onApply }) => {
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
      setLocError('No reconozco ese lugar. Probá con un barrio de CABA (por ejemplo Palermo o Congreso) o usá tu ubicación.');
      return;
    }
    setLocError('');
    setDestText(place.name);
    set({ destination: place.name, lat: place.lat, lng: place.lng });
    next();
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocError('Tu navegador no permite compartir la ubicación.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setDestText('Mi ubicación');
        set({ destination: 'Mi ubicación', lat: pos.coords.latitude, lng: pos.coords.longitude });
        next();
      },
      () => {
        setLocating(false);
        setLocError('No pudimos obtener tu ubicación. Elegí un barrio de la lista.');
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
          <span className="pkg-badge"><Sparkles size={16} /> Matching con IA</span>
          <button type="button" className="pkg-x" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="pkg-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
        <p className="pkg-count">{step === 'done' ? 'Listo' : `Pregunta ${idx + 1} de ${steps.length - 1}`}</p>

        <div className="pkg-body" key={step}>
          {step === 'dest' && (
            <>
              <h2 id="pkg-title">¿A dónde vas?</h2>
              <p className="pkg-sub">Así te mostramos los lugares más cerca de tu destino.</p>
              <form
                className="pkg-dest"
                onSubmit={(e) => {
                  e.preventDefault();
                  chooseDest(destText);
                }}
              >
                <MapPin size={20} aria-hidden="true" />
                <input data-autofocus value={destText} onChange={(e) => setDestText(e.target.value)} placeholder="Barrio o lugar: Palermo, Obelisco…" aria-label="Destino" />
                <button type="submit" className="pk-btn">OK</button>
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
                <LocateFixed size={18} /> {locating ? 'Buscando tu ubicación…' : 'Usar mi ubicación actual'}
              </button>
              {locError && <p className="pkg-err" role="alert">{locError}</p>}
            </>
          )}

          {step === 'price' && (
            <>
              <h2 id="pkg-title">¿Cuánto querés pagar como máximo por hora?</h2>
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
                    {o.l}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 'dist' && (
            <>
              <h2 id="pkg-title">¿A qué distancia de {prefs.destination === 'Mi ubicación' ? 'tu ubicación' : prefs.destination} buscás?</h2>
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
                    {o.l}
                  </button>
                ))}
              </div>
            </>
          )}

          {amenity && (
            <>
              <h2 id="pkg-title">{amenity.question}</h2>
              <div className="pkg-opts two">
                <button type="button" data-autofocus className={`pkg-opt ${prefs.needs.includes(amenity.key) ? 'on' : ''}`} onClick={() => { setNeed(amenity.key, true); next(); }}>
                  <Check size={18} /> Sí, lo necesito
                </button>
                <button type="button" className="pkg-opt" onClick={() => { setNeed(amenity.key, false); next(); }}>
                  No me importa
                </button>
              </div>
            </>
          )}

          {step === 'done' && (
            <>
              <h2 id="pkg-title">¡Listo! Esto es lo que buscás</h2>
              <ul className="pkg-summary">
                <li><span>Destino</span><b>{prefs.destination ?? 'Sin destino'}</b></li>
                <li><span>Precio máximo</span><b>{prefs.max_price ? `$${prefs.max_price.toLocaleString('es-AR')}/h` : 'Sin límite'}</b></li>
                {hasOrigin && <li><span>Distancia</span><b>{prefs.max_distance ? (prefs.max_distance < 1 ? `${prefs.max_distance * 1000} m` : `${prefs.max_distance} km`) : 'Sin límite'}</b></li>}
                <li><span>Necesitás</span><b>{prefs.needs.length ? prefs.needs.map((k) => AMENITIES.find((a) => a.key === k)?.label).join(' · ') : 'Nada en especial'}</b></li>
              </ul>
              <p className="pkg-sub">Te vamos a mostrar solo los estacionamientos que cumplen, ordenados como <b>Recomendados</b>.</p>
              <button type="button" data-autofocus className="pk-btn pkg-apply" onClick={() => onApply(prefs)}>
                <Sparkles size={18} /> Ver mis recomendados
              </button>
            </>
          )}
        </div>

        <footer className="pkg-foot">
          <button type="button" className="pkg-link" onClick={back} disabled={idx === 0}><ArrowLeft size={16} /> Atrás</button>
          {step !== 'done' && (
            <button type="button" className="pkg-link" onClick={next}>Omitir</button>
          )}
        </footer>
      </div>
    </div>
  );
};
