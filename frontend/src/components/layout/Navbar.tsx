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
  Mail,
  ScanLine,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { ThemeSwitch } from '../common/ThemeSwitch';
import { clearGreenPoints, useGreenPoints } from '../../hooks/useGreenPoints';
import type { UserRole } from '../../types';
import logoIcon from '../../assets/landing/parkia-icono.png';
import './layout.css';

const MORE_LINKS = [
  { to: '/nosotros', label: 'Nosotros', desc: 'El equipo y la misión de PARKIA', icon: Users },
  { to: '/ayuda', label: 'Ayuda', desc: 'Centro de ayuda y preguntas frecuentes', icon: LifeBuoy },
  { to: '/contacto', label: 'Contacto', desc: 'Escribinos o hablá con ParkIA', icon: Mail },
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
      success(`¡Sumaste +${summary.balance - prev} Green Points! 🌱`);
    }
    lastBalance.current = summary.balance;
  }, [summary, isDriver, success]);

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
  const destLabel = isSuperAdmin ? 'Panel admin' : isOwner ? 'Control garita' : 'Mis reservas';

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
        { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/admin/parkings', label: 'Garajes', icon: Crown },
        { to: '/admin/gate', label: 'Control QR', icon: ScanLine },
        { to: '/admin/spaces', label: 'Plazas', icon: Grid },
        { to: '/admin/reservations', label: 'Reservas', icon: CalendarCheck },
      ]
    : [
        { to: '/admin/gate', label: 'Garita', icon: ScanLine },
        { to: '/admin/spaces', label: 'Plazas', icon: Grid },
        { to: '/admin/reservations', label: 'Caja y turnos', icon: CalendarCheck },
      ];
  const showAdminNav = isAdminRoute && isAdmin;

  const roleLabel = isSuperAdmin ? 'Super Admin' : isOwner ? 'Dueño de garaje' : 'Conductor';
  const initial = user?.first_name ? user.first_name[0] : user?.email ? user.email[0].toUpperCase() : 'U';

  const gpChip = isDriver && (
    <Link to="/perfil" className="pkx-gp" title="Tus Green Points y tu nivel">
      <Leaf aria-hidden="true" />
      <span className="pkx-gp-n">{summary ? summary.balance : '—'}</span>
      <span className="pkx-gp-l">pts</span>
    </Link>
  );

  const demoButtons = (
    <>
      <button type="button" className="pkx-drop-item" onClick={() => handleQuickDemo('driver')}>
        <span className="pk-icon-tile sm"><Car size={18} /></span>
        <span><b>Conductor</b><small>Reservar estacionamiento</small></span>
      </button>
      <button type="button" className="pkx-drop-item" onClick={() => handleQuickDemo('owner')}>
        <span className="pk-icon-tile sm"><Building2 size={18} /></span>
        <span><b>Dueño de garaje</b><small>Control QR y plazas</small></span>
      </button>
      <button type="button" className="pkx-drop-item" onClick={() => handleQuickDemo('admin')}>
        <span className="pk-icon-tile sm"><Crown size={18} /></span>
        <span><b>Super Admin</b><small>Gestión de garajes</small></span>
      </button>
    </>
  );

  const userLinks = isSuperAdmin
    ? [
        { to: '/perfil', label: 'Mi perfil', icon: UserRound },
        { to: '/admin', label: 'Panel general', icon: LayoutDashboard },
        { to: '/admin/parkings', label: 'Alta y baja de garajes', icon: Crown },
        { to: '/admin/gate', label: 'Cámara QR y garita', icon: ScanLine },
      ]
    : isOwner
      ? [
          { to: '/perfil', label: 'Mi perfil', icon: UserRound },
          { to: '/admin/gate', label: 'Cámara QR y garita', icon: ScanLine },
          { to: '/admin/spaces', label: 'Plazas en vivo', icon: Grid },
          { to: '/admin/reservations', label: 'Caja e historial', icon: CalendarCheck },
        ]
      : [
          { to: '/perfil', label: 'Mi perfil', icon: UserRound },
          { to: '/my-reservations', label: 'Mis reservas', icon: CalendarCheck },
          { to: '/favorites', label: 'Mis favoritos', icon: Bookmark },
        ];

  return (
    <header className="pkx-hdr">
      <div className="pkx-hdr-in">
        <Link to="/" className="pkx-brand" aria-label="PARKIA, inicio">
          <img src={logoIcon} alt="" width={42} height={42} />
          <span>PARKIA</span>
        </Link>

        {/* Navegación de escritorio */}
        {showAdminNav ? (
          <nav className="pkx-nav" aria-label="Administración">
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
            <Link to="/" className="pkx-link"><Compass size={17} aria-hidden="true" />Ver sitio</Link>
          </nav>
        ) : (
          <nav className="pkx-nav" aria-label="Principal">
            <div className="pkx-group">
              <Link to="/" className={`pkx-link ${isActive('/') ? 'active' : ''}`} aria-current={isActive('/') ? 'page' : undefined}>Inicio</Link>
              <Link to="/#como-funciona" className={`pkx-link ${isActive('/#como-funciona') ? 'active' : ''}`}>Cómo funciona</Link>
              <Link to="/#duenos" className={`pkx-link ${isActive('/#duenos') ? 'active' : ''}`}>Tengo un estacionamiento</Link>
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
                Más
                <ChevronDown size={17} className={`pkx-chev ${moreOpen ? 'up' : ''}`} aria-hidden="true" />
              </button>
              {moreOpen && (
                <div className="pkx-drop pkx-drop-more" role="menu">
                  {MORE_LINKS.map(({ to, label, desc, icon: Icon }) => (
                    <Link key={to} to={to} role="menuitem" className={`pkx-drop-item ${isActive(to) ? 'active' : ''}`} onClick={() => setMoreOpen(false)}>
                      <span className="pk-icon-tile sm"><Icon size={18} /></span>
                      <span><b>{label}</b><small>{desc}</small></span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>
        )}

        {/* Acciones de escritorio */}
        <div className="pkx-actions">
          <ThemeSwitch isDark={isDark} onToggle={toggleTheme} />
          {!isAuthenticated ? (
            <>
              <div className="pkx-rel" ref={demoRef}>
                <button type="button" className="pkx-demo" aria-haspopup="menu" aria-expanded={demoOpen} onClick={() => setDemoOpen((o) => !o)} title="Ingresar rápido con un perfil de prueba">
                  <Sparkles size={15} aria-hidden="true" />
                  Demo
                  <ChevronDown size={15} className={`pkx-chev ${demoOpen ? 'up' : ''}`} aria-hidden="true" />
                </button>
                {demoOpen && (
                  <div className="pkx-drop pkx-drop-right" role="menu">
                    <p className="pkx-drop-title">Acceso demo rápido</p>
                    {demoButtons}
                  </div>
                )}
              </div>
              {path !== '/login' && <Link to="/login" className="pkx-ing">Ingresar</Link>}
              {path !== '/register' && (
                <Link to="/register" className="pkx-reg">Registrate <ArrowRight /></Link>
              )}
            </>
          ) : (
            <>
              {gpChip}
              <Link to={destination} className="pkx-ing pkx-dest">{destLabel}</Link>
              {!isAdmin && (
                <Link to="/search" className="pkx-reg">Buscar lugar <ArrowRight /></Link>
              )}
              <div className="pkx-rel" ref={userRef}>
                <button type="button" className="pkx-avatar" aria-haspopup="menu" aria-expanded={userOpen} aria-label="Menú de usuario" onClick={() => setUserOpen((o) => !o)}>
                  {initial}
                </button>
                {userOpen && (
                  <div className="pkx-drop pkx-drop-right pkx-drop-user" role="menu">
                    <div className="pkx-user-head">
                      <small>Sesión iniciada como</small>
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
                    <p className="pkx-drop-title">Cambiar de rol demo</p>
                    <div className="pkx-roles">
                      <button type="button" onClick={() => handleQuickDemo('driver')}>Conductor</button>
                      <button type="button" onClick={() => handleQuickDemo('owner')}>Dueño</button>
                      <button type="button" onClick={() => handleQuickDemo('admin')}>Super</button>
                    </div>
                    <button type="button" className="pkx-drop-item compact pkx-logout" onClick={handleLogout}>
                      <LogOut size={17} aria-hidden="true" />
                      <span><b>Cerrar sesión</b></span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Controles de celular y tablet */}
        <div className="pkx-mobile-ctrl">
          {gpChip}
          <button type="button" className="pkx-burger" aria-expanded={mobileOpen} aria-controls="pkx-mobile-menu" aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setMobileOpen((o) => !o)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="pkx-mobile-menu" className="pkx-mobile pk-in">
          <nav aria-label="Menú" className="pkx-mobile-links">
            {showAdminNav &&
              adminLinks.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} className={(to === '/admin' ? path === '/admin' : isActive(to)) ? 'active' : ''}><Icon size={18} aria-hidden="true" />{label}</Link>
              ))}
            {showAdminNav && <span className="pkx-mobile-sep" />}
            <Link to="/" className={isActive('/') ? 'active' : ''}>Inicio</Link>
            <Link to="/#como-funciona">Cómo funciona</Link>
            <Link to="/#duenos">Tengo un estacionamiento</Link>
            <span className="pkx-mobile-sep" />
            {MORE_LINKS.map(({ to, label }) => (
              <Link key={to} to={to} className={isActive(to) ? 'active' : ''}>{label}</Link>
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
            <ThemeSwitch isDark={isDark} onToggle={toggleTheme} />
            {isAuthenticated ? (
              <>
                {!isAdmin && <Link to="/search" className="pkx-reg">Buscar lugar <ArrowRight /></Link>}
                <div className="pkx-roles">
                  <button type="button" onClick={() => handleQuickDemo('driver')}>Conductor</button>
                  <button type="button" onClick={() => handleQuickDemo('owner')}>Dueño</button>
                  <button type="button" onClick={() => handleQuickDemo('admin')}>Super</button>
                </div>
                <button type="button" className="pkx-ing pkx-logout-m" onClick={handleLogout}>Cerrar sesión</button>
              </>
            ) : (
              <>
                <p className="pkx-drop-title">Acceso demo rápido</p>
                <div className="pkx-roles">
                  <button type="button" onClick={() => handleQuickDemo('driver')}>Conductor</button>
                  <button type="button" onClick={() => handleQuickDemo('owner')}>Dueño</button>
                  <button type="button" onClick={() => handleQuickDemo('admin')}>Super</button>
                </div>
                <Link to="/login" className="pkx-ing">Ingresar</Link>
                <Link to="/register" className="pkx-reg">Registrate <ArrowRight /></Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
