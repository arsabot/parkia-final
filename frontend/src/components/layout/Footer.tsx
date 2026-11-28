// Footer único de PARKIA. Es el diseño del footer de la landing y se usa en todas las páginas.
import React from 'react';
import { Link } from 'react-router-dom';
import logoIcon from '../../assets/landing/parkia-icono.png';
import './layout.css';

const COLUMNS: Array<{ title: string; links: Array<{ to: string; label: string }> }> = [
  {
    title: 'Conductores',
    links: [
      { to: '/search', label: 'Buscar estacionamiento' },
      { to: '/my-reservations', label: 'Mis reservas' },
      { to: '/favorites', label: 'Mis favoritos' },
      { to: '/#como-funciona', label: 'Cómo funciona' },
      { to: '/#green-points', label: 'Green Points y Park for Good' },
    ],
  },
  {
    title: 'Dueños y garajes',
    links: [
      { to: '/admin', label: 'Panel de control' },
      { to: '/admin/parkings', label: 'Administrar garajes' },
      { to: '/admin/spaces', label: 'Monitoreo de plazas' },
      { to: '/#duenos', label: 'Sumar mi estacionamiento' },
    ],
  },
  {
    title: 'Ayuda',
    links: [
      { to: '/ayuda', label: 'Centro de ayuda' },
      { to: '/ayuda/preguntas-frecuentes', label: 'Preguntas frecuentes' },
      { to: '/#resenas', label: 'Reseñas' },
      { to: '/nosotros', label: 'Nosotros' },
      { to: '/contacto', label: 'Contacto' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { to: '/terminos', label: 'Términos y Condiciones' },
      { to: '/privacidad', label: 'Política de Privacidad' },
      { to: '/ayuda/preguntas-frecuentes', label: 'Preguntas frecuentes' },
    ],
  },
];

export const Footer: React.FC = () => (
  <footer className="pkx-ftr">
    <div className="pkx-ftr-in">
      <div className="pkx-ftr-grid">
        <div className="pkx-ftr-brand">
          <Link to="/" className="pkx-ftr-logo" aria-label="PARKIA, inicio">
            <img src={logoIcon} alt="" />
            <span>PARKIA</span>
          </Link>
          <p>La plataforma líder para encontrar, comparar y reservar lugares de estacionamiento en tiempo real antes de salir.</p>
          <p className="pkx-ftr-project">PARKIA es un proyecto educativo desarrollado en el marco de Fundación Pescar.</p>
          <span className="pkx-ftr-live"><i />Reserva confirmada al instante</span>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} className="pkx-ftr-col" aria-label={col.title}>
            <h4>{col.title}</h4>
            {col.links.map((l) => (
              <Link key={l.label} to={l.to}>{l.label}</Link>
            ))}
          </nav>
        ))}
      </div>

      <div className="pkx-ftr-guar">
        <h4>Garantía PARKIA</h4>
        <span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z" /></svg>
          Garajes verificados y monitoreo 24/7
        </span>
        <span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6z" /></svg>
          Confirmación instantánea con código único
        </span>
        <span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>
          Acceso rápido desde el celular, sin ticket físico
        </span>
      </div>

      <div className="pkx-ftr-bottom">
        <span>© 2026 PARKIA. Todos los derechos reservados.</span>
        <nav aria-label="Legales">
          <Link to="/terminos">Términos y Condiciones</Link>
          <Link to="/privacidad">Política de Privacidad</Link>
          <Link to="/ayuda">Ayuda</Link>
          <Link to="/contacto">Contacto</Link>
        </nav>
      </div>
    </div>
  </footer>
);
