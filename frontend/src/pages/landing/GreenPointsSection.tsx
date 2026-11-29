// Sección de Green Points y Park for Good en la landing, compacta y debajo de "Cómo funciona".
// Si el conductor está logueado, el anillo muestra su saldo real.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Accessibility, Trees } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useGreenPoints } from '../../hooks/useGreenPoints';
import { greenPointsService } from '../../services/greenPointsService';
import { ParkForGoodModal } from '../../components/greenPoints/ParkForGoodModal';
import type { CausesSummary } from '../../types';

const money = (n: number) => '$ ' + Math.round(n).toLocaleString('es-AR');

export const GreenPointsSection: React.FC = () => {
  const { isAuthenticated, isAdmin } = useAuth();
  const isDriver = isAuthenticated && !isAdmin;
  const { summary } = useGreenPoints(isDriver);
  const [causes, setCauses] = useState<CausesSummary | null>(null);
  const [modal, setModal] = useState(false);

  useEffect(() => {
    let alive = true;
    greenPointsService
      .getCausesSummary()
      .then((c) => alive && setCauses(c))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const threshold = summary?.redemption_threshold ?? 100;
  const balance = isDriver && summary ? summary.balance : 70;
  const pct = Math.min(1, balance / threshold);
  const R = 48;
  const C = 2 * Math.PI * R;
  const ready = balance >= threshold;

  return (
    <section id="green-points" className="pk-sec pk-gp">
      <div aria-hidden="true" className="pk-gp-glow" />
      <div className="pk-gp-in">
        <div className="pk-gp-copy">
          <span className="pk-gp-pill"><i />GREEN POINTS · PARK FOR GOOD</span>
          <h2 className="pk-h2">Reservá, sumá puntos y <span>ayudá a tu ciudad</span></h2>
          <p className="pk-gp-lead">
            Llegá directo, sumá <b>Green Points</b> y ayudá a dos causas: <b>ambiente</b> e <b>inclusión</b>.
          </p>
          <ol className="pk-gp-steps">
            <li><span>1</span><b>Reservá y llegá directo</b></li>
            <li><span>2</span><b>Validá tu QR: <strong>+10 puntos</strong></b></li>
            <li><span>3</span><b>Con 100 puntos, 10% OFF</b></li>
          </ol>
          <div className="pk-gp-ctas">
            <Link to={isDriver ? '/perfil' : isAuthenticated ? '/search' : '/register'} className="pk-gp-cta">
              {isDriver ? 'Ver mis Green Points' : 'Empezar a sumar puntos'}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
            <button type="button" className="pk-gp-ghost" onClick={() => setModal(true)}>Conocé Park for Good</button>
          </div>
        </div>

        <div className="pk-gp-card">
          <div className="pk-gp-top">
            <div className="pk-gp-ring">
              <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r={R} fill="none" strokeWidth="10" className="trk" />
                <circle cx="60" cy="60" r={R} fill="none" strokeWidth="10" strokeLinecap="round" className="bar" strokeDasharray={`${(C * pct).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 60 60)" />
              </svg>
              <div className="pk-gp-ring-t">
                <strong>{balance}</strong>
                <small>de {threshold} pts</small>
              </div>
            </div>
            <p className="pk-gp-ring-l">
              {isDriver
                ? ready
                  ? '¡Tenés 10% OFF listo para tu próxima reserva!'
                  : `Te faltan ${threshold - balance} puntos para tu 10% OFF`
                : 'Ejemplo: con 3 reservas más llegás a tu 10% OFF'}
            </p>
          </div>
          {isDriver && summary && (
            <div className="pk-gp-mini">
              <span><b>{summary.co2_saved_kg.toLocaleString('es-AR')} kg</b> CO₂ evitado</span>
              <span><b>{summary.km_saved.toLocaleString('es-AR')} km</b> sin vueltas</span>
            </div>
          )}
          <div className="pk-gp-causes">
            <div className="pk-gp-cause">
              <span className="ic" aria-hidden="true"><Trees size={22} /></span>
              <div><b>Ambiente</b><small>Árboles nativos de Argentina</small></div>
              <strong>{causes ? money(causes.total_donated_environment) : '—'}</strong>
            </div>
            <div className="pk-gp-cause">
              <span className="ic" aria-hidden="true"><Accessibility size={22} /></span>
              <div><b>Inclusión</b><small>Accesibilidad universal</small></div>
              <strong>{causes ? money(causes.total_donated_inclusion) : '—'}</strong>
            </div>
          </div>
        </div>
      </div>
      <ParkForGoodModal isOpen={modal} onClose={() => setModal(false)} />
    </section>
  );
};
