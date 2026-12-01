// Barra de navegación única de PARKIA (landing, páginas públicas, conductor y admin).
// Tiene el diseño del header de la landing: links principales a la izquierda y
// un menú "Más" (Nosotros, Ayuda y Contacto). A la derecha van el tema, los
// Green Points y la cuenta.
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Building2,
  CalendarCheck,
  Car,
  ChevronDown,
  Compass,
  Crown,
  Grid,
  LayoutDashboard,
  Leaf,
  LifeBuoy,
  LogOut,
  Moon,
  Mail,
  ScanLine,
  Sparkles,
  Sun,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { ThemeSwitch } from '../common/ThemeSwitch';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { useI18n, type TKey } from '../../i18n/core';
import { clearGreenPoints, useGreenPoints } from '../../hooks/useGreenPoints';
import type { UserRole } from '../../types';
import { BrandLogo } from './BrandLogo';
import './layout.css';

const MORE_LINKS: Array<{ to: string; label: TKey; desc: TKey; icon: typeof Users }> = [
  { to: '/nosotros', label: 'nav.aboutUs', desc: 'nav.aboutUsDesc', icon: Users },
  { to: '/ayuda', label: 'nav.help', desc: 'nav.helpDesc', icon: LifeBuoy },
  { to: '/contacto', label: 'nav.contact', desc: 'nav.contactDesc', icon: Mail },
];

const ArrowRight = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** Cierra un menú desplegable con click afuera o con Escape. */
function useDismiss(ref: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close]);
}

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, isAdmin, isSuperAdmin, isOwner, logout, demoLogin } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { success } = useToast();
  const { t, lang, setLang } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [moreOpen, setMoreOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const demoRef = useRef<HTMLDivElement>(null);

  useDismiss(moreRef, moreOpen, () => setMoreOpen(false));
  useDismiss(userRef, userOpen, () => setUserOpen(false));
  useDismiss(demoRef, demoOpen, () => setDemoOpen(false));

  // Al navegar se cierra todo.
  useEffect(() => {
    setMoreOpen(false);
    setUserOpen(false);
    setDemoOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  // Green Points: solo para conductores logueados.
  const isDriver = isAuthenticated && !isAdmin;
  const { summary } = useGreenPoints(isDriver);
  const lastBalance = useRef<number | null>(null);
  useEffect(() => {
    if (!isDriver) {
      lastBalance.current = null;
      return;
    }
    if (!summary) return;
    const prev = lastBalance.current;
    if (prev !== null && summary.balance > prev) {
      success(t('nav.gpToast', { n: summary.balance - prev }));
    }
    lastBalance.current = summary.balance;
  }, [summary, isDriver, success, t]);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const path = location.pathname;
  const hash = location.hash;
  const isActive = (to: string) => {
    if (to === '/') return path === '/' && !hash;
    if (to.startsWith('/#')) return path === '/' && hash === to.slice(1);
    return path === to || path.startsWith(`${to}/`);
  };
  const moreActive = MORE_LINKS.some((l) => isActive(l.to));

  const destination = isSuperAdmin ? '/admin' : isOwner ? '/admin/gate' : '/my-reservations';
  const destLabel = isSuperAdmin ? t('nav.adminPanel') : isOwner ? t('nav.gateControl') : t('nav.myBookings');

  const handleLogout = () => {
    logout();
    clearGreenPoints();
    setUserOpen(false);
    setMobileOpen(false);
    navigate('/login');
  };

  const handleQuickDemo = async (role: UserRole) => {
    setUserOpen(false);
    setDemoOpen(false);
    setMobileOpen(false);
    // Si pasamos a conductor desde el admin, primero salimos de las rutas protegidas.
    if (role === 'driver' && location.pathname.startsWith('/admin')) {
      navigate('/search', { replace: true });
    }
    await demoLogin(role);
    if (role === 'admin') navigate('/admin', { replace: true });
    else if (role === 'owner') navigate('/admin/gate', { replace: true });
    else navigate('/search', { replace: true });
  };

  const adminLinks = isSuperAdmin
    ? [
        { to: '/admin', label: t('nav.dashboard'), icon: LayoutDashboard },
        { to: '/admin/parkings', label: t('nav.garages'), icon: Crown },
        { to: '/admin/gate', label: t('nav.qrControl'), icon: ScanLine },
        { to: '/admin/spaces', label: t('nav.spaces'), icon: Grid },
        { to: '/admin/reservations', label: t('nav.bookings'), icon: CalendarCheck },
      ]
    : [
        { to: '/admin/gate', label: t('nav.gate'), icon: ScanLine },
        { to: '/admin/spaces', label: t('nav.spaces'), icon: Grid },
        { to: '/admin/reservations', label: t('nav.cash'), icon: CalendarCheck },
      ];
  const showAdminNav = isAdminRoute && isAdmin;

  const roleLabel = isSuperAdmin ? t('nav.roleSuper') : isOwner ? t('nav.roleOwner') : t('nav.roleDriver');
  const initial = user?.first_name ? user.first_name[0] : user?.email ? user.email[0].toUpperCase() : 'U';

  const gpChip = isDriver && (
    <Link to="/perfil" className="pkx-gp" title={t('nav.gpTitle')}>
      <Leaf aria-hidden="true" />
      <span className="pkx-gp-n">{summary ? summary.balance : '—'}</span>
      <span className="pkx-gp-l">{t('nav.pts')}</span>
    </Link>
  );

  const demoButtons = (
    <>
      <button type="button" className="pkx-drop-item" onClick={() => handleQuickDemo('driver')}>
        <span className="pk-icon-tile sm"><Car size={18} /></span>
        <span><b>{t('nav.roleDriver')}</b><small>{t('nav.demoDriverDesc')}</small></span>
      </button>
      <button type="button" className="pkx-drop-item" onClick={() => handleQuickDemo('owner')}>
        <span className="pk-icon-tile sm"><Building2 size={18} /></span>
        <span><b>{t('nav.roleOwner')}</b><small>{t('nav.demoOwnerDesc')}</small></span>
      </button>
      <button type="button" className="pkx-drop-item" onClick={() => handleQuickDemo('admin')}>
        <span className="pk-icon-tile sm"><Crown size={18} /></span>
        <span><b>{t('nav.roleSuper')}</b><small>{t('nav.demoSuperDesc')}</small></span>
      </button>
    </>
  );

  const userLinks = isSuperAdmin
    ? [
        { to: '/perfil', label: t('nav.myProfile'), icon: UserRound },
        { to: '/admin', label: t('nav.overview'), icon: LayoutDashboard },
        { to: '/admin/parkings', label: t('nav.manageGarages'), icon: Crown },
        { to: '/admin/gate', label: t('nav.qrGate'), icon: ScanLine },
      ]
    : isOwner
      ? [
          { to: '/perfil', label: t('nav.myProfile'), icon: UserRound },
          { to: '/admin/gate', label: t('nav.qrGate'), icon: ScanLine },
          { to: '/admin/spaces', label: t('nav.liveSpaces'), icon: Grid },
          { to: '/admin/reservations', label: t('nav.cashHistory'), icon: CalendarCheck },
        ]
      : [
          { to: '/perfil', label: t('nav.myProfile'), icon: UserRound },
          { to: '/my-reservations', label: t('nav.myBookings'), icon: CalendarCheck },
          { to: '/favorites', label: t('nav.myFavorites'), icon: Bookmark },
        ];

  return (
    <header className="pkx-hdr">
      <div className="pkx-hdr-in">
        <BrandLogo className="pkx-brand" />

        {/* Navegación de escritorio */}
        {showAdminNav ? (
          <nav className="pkx-nav" aria-label={t('nav.adminNav')}>
            <div className="pkx-group">
              {adminLinks.map(({ to, label, icon: Icon }) => {
                const act = to === '/admin' ? path === '/admin' : isActive(to);
                return (
                  <Link key={to} to={to} className={`pkx-link ${act ? 'active' : ''}`} aria-current={act ? 'page' : undefined}>
                    <Icon size={17} aria-hidden="true" />
                    {label}
                  </Link>
                );
              })}
            </div>
            <span className="pkx-sep" aria-hidden="true" />
            <Link to="/" className="pkx-link"><Compass size={17} aria-hidden="true" />{t('nav.viewSite')}</Link>
          </nav>
        ) : (
          <nav className="pkx-nav" aria-label={t('nav.mainNav')}>
            <div className="pkx-group">
              <Link to="/" className={`pkx-link ${isActive('/') ? 'active' : ''}`} aria-current={isActive('/') ? 'page' : undefined}>{t('nav.home')}</Link>
              <Link to="/#como-funciona" className={`pkx-link ${isActive('/#como-funciona') ? 'active' : ''}`}>{t('nav.howItWorks')}</Link>
              <Link to="/#duenos" className={`pkx-link ${isActive('/#duenos') ? 'active' : ''}`}>{t('nav.owners')}</Link>
            </div>
            <span className="pkx-sep" aria-hidden="true" />
            <div className="pkx-more" ref={moreRef}>
              <button
                type="button"
                className={`pkx-link pkx-more-btn ${moreActive ? 'active' : ''}`}
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((o) => !o)}
              >
                {t('nav.more')}
                <ChevronDown size={17} className={`pkx-chev ${moreOpen ? 'up' : ''}`} aria-hidden="true" />
              </button>
              {moreOpen && (
                <div className="pkx-drop pkx-drop-more" role="menu">
                  {MORE_LINKS.map(({ to, label, desc, icon: Icon }) => (
                    <Link key={to} to={to} role="menuitem" className={`pkx-drop-item ${isActive(to) ? 'active' : ''}`} onClick={() => setMoreOpen(false)}>
                      <span className="pk-icon-tile sm"><Icon size={18} /></span>
                      <span><b>{t(label)}</b><small>{t(desc)}</small></span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>
        )}

        {/* Acciones de escritorio */}
        <div className="pkx-actions">
          <LanguageSwitch />
          <ThemeSwitch isDark={isDark} onToggle={toggleTheme} />
          {!isAuthenticated ? (
            <>
              <div className="pkx-rel" ref={demoRef}>
                <button type="button" className="pkx-demo" aria-haspopup="menu" aria-expanded={demoOpen} onClick={() => setDemoOpen((o) => !o)} title={t('nav.demoTitle')}>
                  <Sparkles size={15} aria-hidden="true" />
                  {t('nav.demo')}
                  <ChevronDown size={15} className={`pkx-chev ${demoOpen ? 'up' : ''}`} aria-hidden="true" />
                </button>
                {demoOpen && (
                  <div className="pkx-drop pkx-drop-right" role="menu">
                    <p className="pkx-drop-title">{t('nav.testAccounts')}</p>
                    {demoButtons}
                  </div>
                )}
              </div>
              {path !== '/login' && <Link to="/login" className="pkx-ing">{t('nav.login')}</Link>}
              {path !== '/register' && (
                <Link to="/register" className="pkx-reg">{t('nav.signup')} <ArrowRight /></Link>
              )}
            </>
          ) : (
            <>
              {gpChip}
              <Link to={destination} className="pkx-ing pkx-dest">{destLabel}</Link>
              {!isAdmin && (
                <Link to="/search" className="pkx-reg">{t('nav.findSpot')} <ArrowRight /></Link>
              )}
              <div className="pkx-rel" ref={userRef}>
                <button type="button" className="pkx-avatar" aria-haspopup="menu" aria-expanded={userOpen} aria-label={t('nav.userMenu')} onClick={() => setUserOpen((o) => !o)}>
                  {initial}
                </button>
                {userOpen && (
                  <div className="pkx-drop pkx-drop-right pkx-drop-user" role="menu">
                    <div className="pkx-user-head">
                      <small>{t('nav.signedInAs')}</small>
                      <b>{user?.first_name} {user?.last_name}</b>
                      <span>{user?.email}</span>
                      <em>{roleLabel}</em>
                    </div>
                    {userLinks.map(({ to, label, icon: Icon }) => (
                      <Link key={to} to={to} role="menuitem" className="pkx-drop-item compact" onClick={() => setUserOpen(false)}>
                        <Icon size={17} aria-hidden="true" />
                        <span><b>{label}</b></span>
                      </Link>
                    ))}
                    <div className="pkx-drop-sep" />
                    <p className="pkx-drop-title">{t('nav.switchRole')}</p>
                    <div className="pkx-roles">
                      <button type="button" onClick={() => handleQuickDemo('driver')}>{t('nav.roleDriver')}</button>
                      <button type="button" onClick={() => handleQuickDemo('owner')}>{t('nav.roleOwnerShort')}</button>
                      <button type="button" onClick={() => handleQuickDemo('admin')}>{t('nav.roleSuperShort')}</button>
                    </div>
                    <button type="button" className="pkx-drop-item compact pkx-logout" onClick={handleLogout}>
                      <LogOut size={17} aria-hidden="true" />
                      <span><b>{t('nav.logout')}</b></span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Controles de celular y tablet */}
        <div className="pkx-mobile-ctrl">
          {/* Idioma y tema siempre a la vista en el celular (botones compactos de 44 px). */}
          <button
            type="button"
            className="pkx-icobtn pkx-langbtn"
            onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
            aria-label={lang === 'es' ? 'Cambiar a English' : 'Switch to Español'}
            title={lang === 'es' ? 'English' : 'Español'}
          >
            {lang.toUpperCase()}
          </button>
          <button type="button" className="pkx-icobtn" onClick={toggleTheme} aria-label={isDark ? t('nav.toLight') : t('nav.toDark')} title={isDark ? t('nav.toLight') : t('nav.toDark')}>
            {isDark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </button>
          {gpChip}
          <button type="button" className="pkx-burger" aria-expanded={mobileOpen} aria-controls="pkx-mobile-menu" aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')} onClick={() => setMobileOpen((o) => !o)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="pkx-mobile-menu" className="pkx-mobile pk-in">
          <nav aria-label={t('nav.menu')} className="pkx-mobile-links">
            {showAdminNav &&
              adminLinks.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} className={(to === '/admin' ? path === '/admin' : isActive(to)) ? 'active' : ''}><Icon size={18} aria-hidden="true" />{label}</Link>
              ))}
            {showAdminNav && <span className="pkx-mobile-sep" />}
            <Link to="/" className={isActive('/') ? 'active' : ''}>{t('nav.home')}</Link>
            <Link to="/#como-funciona">{t('nav.howItWorks')}</Link>
            <Link to="/#duenos">{t('nav.owners')}</Link>
            <span className="pkx-mobile-sep" />
            {MORE_LINKS.map(({ to, label }) => (
              <Link key={to} to={to} className={isActive(to) ? 'active' : ''}>{t(label)}</Link>
            ))}
            {isAuthenticated && (
              <>
                <span className="pkx-mobile-sep" />
                {userLinks.map(({ to, label }) => (
                  <Link key={to} to={to}>{label}</Link>
                ))}
              </>
            )}
          </nav>
          <div className="pkx-mobile-actions">
            {isAuthenticated ? (
              <>
                {!isAdmin && <Link to="/search" className="pkx-reg">{t('nav.findSpot')} <ArrowRight /></Link>}
                <div className="pkx-roles">
                  <button type="button" onClick={() => handleQuickDemo('driver')}>{t('nav.roleDriver')}</button>
                  <button type="button" onClick={() => handleQuickDemo('owner')}>{t('nav.roleOwnerShort')}</button>
                  <button type="button" onClick={() => handleQuickDemo('admin')}>{t('nav.roleSuperShort')}</button>
                </div>
                <button type="button" className="pkx-ing pkx-logout-m" onClick={handleLogout}>{t('nav.logout')}</button>
              </>
            ) : (
              <>
                <p className="pkx-drop-title">{t('nav.testAccounts')}</p>
                <div className="pkx-roles">
                  <button type="button" onClick={() => handleQuickDemo('driver')}>{t('nav.roleDriver')}</button>
                  <button type="button" onClick={() => handleQuickDemo('owner')}>{t('nav.roleOwnerShort')}</button>
                  <button type="button" onClick={() => handleQuickDemo('admin')}>{t('nav.roleSuperShort')}</button>
                </div>
                <Link to="/login" className="pkx-ing">{t('nav.login')}</Link>
                <Link to="/register" className="pkx-reg">{t('nav.signup')} <ArrowRight /></Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
