// Footer único de PARKIA. Es el diseño del footer de la landing y se usa en todas las páginas.
// Sigue el tema: claro con acento azul y oscuro con acento lima. En celular las columnas son desplegables.
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { PAY_LOGOS } from '../../pages/landing/payLogos';
import visaSvg from '../../assets/pay/visa.svg';
import mastercardSvg from '../../assets/pay/mastercard.svg';
import ualaSvg from '../../assets/pay/uala.svg';
import pagofacilSvg from '../../assets/pay/pagofacil.svg';
import { openParkIAChat } from '../help/FaqAccordion';
import { useI18n, type TKey } from '../../i18n/core';
import './layout.css';

type FooterLink = { label: TKey; to?: string; action?: 'claim' };

const COLUMNS: Array<{ title: TKey; links: FooterLink[] }> = [
  {
    title: 'footer.drivers',
    links: [
      { to: '/search', label: 'footer.findParking' },
      { to: '/my-reservations', label: 'footer.myBookings' },
      { to: '/favorites', label: 'footer.myFavorites' },
      { to: '/#como-funciona', label: 'footer.howItWorks' },
      { to: '/#green-points', label: 'footer.greenPoints' },
    ],
  },
  {
    title: 'footer.owners',
    links: [
      { to: '/admin', label: 'footer.controlPanel' },
      { to: '/admin/parkings', label: 'footer.manageGarages' },
      { to: '/admin/spaces', label: 'footer.monitorSpaces' },
      { to: '/#duenos', label: 'footer.addParking' },
    ],
  },
  {
    title: 'footer.help',
    links: [
      { to: '/ayuda', label: 'footer.helpCenter' },
      { to: '/ayuda/preguntas-frecuentes', label: 'footer.faq' },
      { to: '/#resenas', label: 'footer.reviews' },
      { to: '/nosotros', label: 'footer.aboutUs' },
      { to: '/contacto', label: 'footer.contact' },
    ],
  },
  {
    title: 'footer.policies',
    links: [
      { to: '/terminos', label: 'footer.terms' },
      { to: '/privacidad', label: 'footer.privacy' },
      { action: 'claim', label: 'footer.claims' },
    ],
  },
];

// Redes, en este orden. Las que todavía no tienen cuenta (sin href) muestran "Próximamente" y no llevan a ningún lado.
const SOCIALS: Array<{ label: string; href?: string; icon: React.ReactNode }> = [
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/parkia.app',
    icon: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></>,
  },
  { label: 'Facebook', icon: <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H7v3h2v9h3v-9h2.5l.5-3h-3V6.8c0-.5.4-.8.8-.8H15z" /> },
  { label: 'X', icon: <><path d="M4 4h4.6L20 20h-4.6z" /><path d="M20 4l-6.9 7.7M4 20l6.9-7.7" /></> },
  { label: 'LinkedIn', icon: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" /></> },
];

// Los mismos medios que ofrece el checkout, como íconos chicos (h = alto en px para que se vean parejos).
// Visa, Mastercard, Ualá y Pago Fácil son SVG; Mercado Pago, MODO y Rapipago, PNG de 220 px de alto.
const PAYMENTS: Array<{ name: string; src: string; h: number; cls?: string }> = [
  { name: 'Mercado Pago', src: PAY_LOGOS.mp, h: 20 },
  { name: 'MODO', src: PAY_LOGOS.modo, h: 14 },
  { name: 'Ualá', src: ualaSvg, h: 22 },
  { name: 'Visa', src: visaSvg, h: 14 },
  { name: 'Mastercard', src: mastercardSvg, h: 22 },
  { name: 'Rapipago', src: PAY_LOGOS.rapi, h: 16, cls: 'rapi' }, // logo blanco: en modo claro se pinta azul
  { name: 'Pago Fácil', src: pagofacilSvg, h: 24 },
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
  const { t } = useI18n();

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
            <BrandLogo className="pkx-ftr-logo" />
            <div className="pkx-ftr-social">
              {SOCIALS.map((s) => {
                const svg = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{s.icon}</svg>;
                return s.href ? (
                  <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={t('footer.socialAria', { name: s.label })} title={s.label}>{svg}</a>
                ) : (
                  <span key={s.label} className="soon" role="img" tabIndex={0} aria-label={`${s.label}: ${t('footer.soon')}`} data-tip={t('footer.soon')}>{svg}</span>
                );
              })}
            </div>
            <p>{t('footer.about')}</p>
            <p className="pkx-ftr-small">{t('footer.project')}</p>
            <span className="pkx-ftr-city pkx-ftr-small">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
              {t('footer.city')}
            </span>
          </div>
          {COLUMNS.map((col) => {
            const id = `pkx-ftr-${col.title.toLowerCase().replace(/\W+/g, '-')}`;
            const isOpen = !mobile || open === col.title;
            return (
              <nav key={col.title} className={`pkx-ftr-col${isOpen ? ' open' : ''}`} aria-label={t(col.title)}>
                {mobile ? (
                  <h4>
                    <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setOpen(isOpen ? null : col.title)}>
                      {t(col.title)}
                      <Chevron />
                    </button>
                  </h4>
                ) : (
                  <h4>{t(col.title)}</h4>
                )}
                <div id={id} className="pkx-ftr-links" hidden={!isOpen}>
                  {col.links.map((l) =>
                    l.action === 'claim' ? (
                      <button key={l.label} type="button" onClick={openClaims}>{t(l.label)}</button>
                    ) : (
                      <Link key={l.label} to={l.to ?? '/'}>{t(l.label)}</Link>
                    )
                  )}
                </div>
              </nav>
            );
          })}
        </div>

        <section className="pkx-ftr-pay" aria-label={t('footer.payments')}>
          <h4>{t('footer.payments')}</h4>
          <ul>
            {PAYMENTS.map((p) => (
              <li key={p.name} className={p.cls} title={p.name}>
                <img src={p.src} alt={p.name} aria-label={p.name} style={{ height: p.h }} loading="lazy" />
              </li>
            ))}
          </ul>
        </section>

        <div className="pkx-ftr-bottom">
          <span>{t('footer.rights')}</span>
          <nav aria-label={t('footer.legal')}>
            <Link to="/terminos">{t('footer.terms')}</Link>
            <Link to="/privacidad">{t('footer.privacy')}</Link>
            <Link to="/ayuda">{t('footer.help')}</Link>
            <Link to="/contacto">{t('footer.contact')}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
};
