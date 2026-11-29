// Footer único de PARKIA. Es el diseño del footer de la landing y se usa en todas las páginas.
// Sigue el tema: claro con acento azul y oscuro con acento lima. En celular las columnas son desplegables.
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import logoIcon from '../../assets/landing/parkia-icono.png';
import { PAY_LOGOS } from '../../pages/landing/payLogos';
import { PARTNERS } from '../../data/partners';
import { openParkIAChat } from '../help/FaqAccordion';
import './layout.css';

type FooterLink = { label: string; to?: string; action?: 'claim' };

const COLUMNS: Array<{ title: string; links: FooterLink[] }> = [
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
    title: 'Políticas',
    links: [
      { to: '/terminos', label: 'Términos y Condiciones' },
      { to: '/privacidad', label: 'Política de Privacidad' },
      { action: 'claim', label: 'Reclamos' },
    ],
  },
];

// Redes: las ocultas quedan listas para cuando existan las cuentas (completar href y pasar hidden a false).
const SOCIALS: Array<{ label: string; href: string; hidden: boolean; icon: React.ReactNode }> = [
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/parkia.app',
    hidden: false,
    icon: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></>,
  },
  { label: 'Facebook', href: '', hidden: true, icon: <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H7v3h2v9h3v-9h2.5l.5-3h-3V6.8c0-.5.4-.8.8-.8H15z" /> },
  { label: 'X', href: '', hidden: true, icon: <path d="M4 4l16 16M20 4 4 20" /> },
  { label: 'LinkedIn', href: '', hidden: true, icon: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" /></> },
];

// Los mismos medios que ofrece el checkout (PaymentMethodSelector).
const PAYMENTS: Array<{ alt: string; src?: string; h?: number; dark?: boolean }> = [
  { alt: 'Mercado Pago', src: PAY_LOGOS.mp, h: 18 },
  { alt: 'MODO', src: PAY_LOGOS.modo, h: 12 },
  { alt: 'Ualá', src: PAY_LOGOS.uala, h: 14 },
  { alt: 'Visa', src: PAY_LOGOS.visa, h: 14 },
  { alt: 'Mastercard', src: PAY_LOGOS.mc, h: 22 },
  { alt: 'Rapipago', src: PAY_LOGOS.rapi, h: 14, dark: true }, // logo blanco: va sobre su azul
  { alt: 'Pago Fácil', src: PAY_LOGOS.pf, h: 24 },
  { alt: 'Transferencia' },
];

const MOBILE_QUERY = '(max-width: 640px)';
function useIsMobile() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return mobile;
}

const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
);

export const Footer: React.FC = () => {
  const mobile = useIsMobile();
  const [open, setOpen] = useState<string | null>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Reclamos: se hacen desde ParkIA ("Presentar un reclamo" / "Ver mi reclamo").
  // En el panel admin el chat no se muestra, así que primero vamos a Ayuda.
  const openClaims = () => {
    if (pathname.startsWith('/admin')) {
      navigate('/ayuda');
      window.setTimeout(() => openParkIAChat('Presentar un reclamo'), 400);
    } else {
      openParkIAChat('Presentar un reclamo');
    }
  };

  return (
    <footer className="pkx-ftr">
      <div className="pkx-ftr-in">
        <div className="pkx-ftr-grid">
          <div className="pkx-ftr-brand">
            <Link to="/" className="pkx-ftr-logo" aria-label="PARKIA, inicio">
              <img src={logoIcon} alt="" />
              <span className="pkx-ftr-name">
                <b>PARKIA</b>
                <small>Estacioná en 3 pasos</small>
              </span>
            </Link>
            <p>La plataforma líder para encontrar, comparar y reservar lugares de estacionamiento en tiempo real antes de salir.</p>
            <span className="pkx-ftr-live"><i />Reserva confirmada al instante</span>
            <p className="pkx-ftr-project">PARKIA es un proyecto educativo desarrollado en el marco de Fundación Pescar.</p>
            <span className="pkx-ftr-city">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
              Plataforma para la Ciudad de Buenos Aires (CABA)
            </span>
            <div className="pkx-ftr-social">
              {SOCIALS.filter((s) => !s.hidden).map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`PARKIA en ${s.label}`} title={s.label}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{s.icon}</svg>
                </a>
              ))}
            </div>
          </div>
          {COLUMNS.map((col) => {
            const id = `pkx-ftr-${col.title.toLowerCase().replace(/\W+/g, '-')}`;
            const isOpen = !mobile || open === col.title;
            return (
              <nav key={col.title} className={`pkx-ftr-col${isOpen ? ' open' : ''}`} aria-label={col.title}>
                {mobile ? (
                  <h4>
                    <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setOpen(isOpen ? null : col.title)}>
                      {col.title}
                      <Chevron />
                    </button>
                  </h4>
                ) : (
                  <h4>{col.title}</h4>
                )}
                <div id={id} className="pkx-ftr-links" hidden={!isOpen}>
                  {col.links.map((l) =>
                    l.action === 'claim' ? (
                      <button key={l.label} type="button" onClick={openClaims}>{l.label}</button>
                    ) : (
                      <Link key={l.label} to={l.to ?? '/'}>{l.label}</Link>
                    )
                  )}
                </div>
              </nav>
            );
          })}
        </div>

        <div className="pkx-ftr-extra">
          <section className="pkx-ftr-guar" aria-label="Garantía PARKIA">
            <h4>Garantía PARKIA</h4>
            <ul>
              <li>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z" /></svg>
                Garajes verificados y monitoreo 24/7
              </li>
              <li>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6z" /></svg>
                Confirmación instantánea con código único
              </li>
              <li>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>
                Acceso rápido desde el celular, sin ticket físico
              </li>
            </ul>
          </section>
          <section className="pkx-ftr-pay" aria-label="Medios de pago">
            <h4>Medios de pago</h4>
            <ul>
              {PAYMENTS.map((p) => (
                <li key={p.alt} title={p.alt} className={p.dark ? 'dark' : undefined}>
                  {p.src ? <img src={p.src} alt={p.alt} style={{ height: p.h }} loading="lazy" /> : <span>{p.alt}</span>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="pkx-ftr-partners" aria-label="Nos acompañan">
          <h4>Nos acompañan</h4>
          <ul>
            {PARTNERS.map((p) => (
              <li key={p.name} title={p.name}>
                <img src={p.logo} alt={p.name} loading="lazy" />
              </li>
            ))}
          </ul>
        </section>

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
};
