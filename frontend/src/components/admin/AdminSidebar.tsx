import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Car, 
  Grid, 
  CalendarCheck, 
  ShieldCheck,
  ScanLine,
  Building2,
  Crown
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminSidebar: React.FC = () => {
  const { user, isSuperAdmin, isOwner } = useAuth();

  // Links for Super Admin (Ariel - Administrador de la plataforma)
  const superAdminLinks = [
    { to: '/admin', label: 'Panel Global Plataforma', icon: LayoutDashboard, end: true },
    { to: '/admin/parkings', label: 'Alta y Baja de Garajes', icon: Car },
    { to: '/admin/gate', label: 'Control Accesos & QR', icon: ScanLine },
    { to: '/admin/spaces', label: 'Monitoreo de Plazas', icon: Grid },
    { to: '/admin/reservations', label: 'Todas las Reservas', icon: CalendarCheck },
  ];

  // Links for Parking Owner / Operator (Dueño del garaje)
  const ownerLinks = [
    { to: '/admin/gate', label: 'Cámara QR & Control Garita', icon: ScanLine, end: true },
    { to: '/admin/spaces', label: 'Plazas Vacantes en Vivo', icon: Grid },
    { to: '/admin/reservations', label: 'Caja & Historial Turnos', icon: CalendarCheck },
  ];

  const links = isSuperAdmin ? superAdminLinks : ownerLinks;

  return (
    <aside className="pk-card pk-load w-full lg:w-64 rounded-3xl p-4 shrink-0">
      <div className="flex items-center gap-3 px-3 py-4 mb-3 border-b border-slate-100 dark:border-parkia-line-dark">
        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold shadow-inner ${
          isSuperAdmin 
            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/50'
            : 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/50'
        }`}>
          {isSuperAdmin ? <Crown className="w-5 h-5 text-amber-500" /> : <Building2 className="w-5 h-5 text-teal-600" />}
        </div>
        <div>
          <h4 className="pk-title text-sm leading-tight">
            {isSuperAdmin ? 'Super Admin' : 'Portal Operador'}
          </h4>
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {isSuperAdmin ? 'Gestor de Plataforma' : 'Garaje en Línea'}
          </span>
        </div>
      </div>

      {/* Role explanation pill */}
      <div className="mb-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
        {isSuperAdmin ? (
          <span className="flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
            <span><strong>Ariel:</strong> Alta, baja y control total de la red.</span>
          </span>
        ) : (
          <span className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
            <span><strong>Dueño:</strong> Escáner QR de garita, plazas y caja.</span>
          </span>
        )}
      </div>

      <nav className="space-y-1">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 cursor-pointer ${
                  isActive
                    ? 'bg-[var(--pk-acc)] text-[var(--pk-on-acc)] shadow-md shadow-brand-500/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 hover:text-navy-900 dark:hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 text-[var(--pk-acc)] group-aria-[current=page]:text-current" aria-hidden="true" />
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};
