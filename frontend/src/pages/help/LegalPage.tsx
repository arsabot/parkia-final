// Términos y Condiciones y Política de Privacidad de PARKIA (proyecto educativo).
import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import './help.css';

type Section = { t: string; p: React.ReactNode[] };

const UPDATED = '28 de noviembre de 2026';

const TERMS: Section[] = [
  {
    t: '1. Sobre PARKIA',
    p: [
      'PARKIA es una plataforma para buscar, comparar y reservar lugares de estacionamiento en la Ciudad Autónoma de Buenos Aires. Es un proyecto educativo desarrollado en el marco de Fundación Pescar: los estacionamientos, precios, pagos y donaciones que se muestran son de demostración.',
      'Al usar el sitio aceptás estos términos. Si no estás de acuerdo, te pedimos que no uses la plataforma.',
    ],
  },
  {
    t: '2. Cuenta de usuario',
    p: [
      'Para reservar, guardar favoritos, sumar Green Points o dejar reseñas necesitás una cuenta. Sos responsable de que los datos que cargás sean reales y de mantener tu contraseña en privado.',
      'Las plazas accesibles solo pueden reservarse con un Certificado Único de Discapacidad (CUD) verificado.',
    ],
  },
  {
    t: '3. Reservas',
    p: [
      'Una reserva te asegura una plaza en el estacionamiento elegido durante el horario indicado. Al llegar tenés que mostrar tu código QR o el código de reserva al personal del garage.',
      'Podés cancelar sin costo hasta 1 hora antes del ingreso. Si te pasás del horario reservado, el garage puede cobrar el tiempo extra según su tarifa por hora.',
    ],
  },
  {
    t: '4. Pagos y reembolsos',
    p: [
      'Los pagos se realizan con billeteras virtuales, tarjetas de débito o crédito, o efectivo en puntos de pago. PARKIA no guarda los datos de tu tarjeta.',
      'Los reembolsos por cancelaciones en término se acreditan en 5 a 10 días hábiles según el medio de pago.',
    ],
  },
  {
    t: '5. Green Points y Park for Good',
    p: [
      'Cada reserva validada con check-in y finalizada suma 10 Green Points. Con 100 puntos se aplica automáticamente un 10% de descuento en la siguiente reserva. Los puntos no tienen valor monetario, no se transfieren ni se canjean por dinero.',
      'Si una reserva que sumó puntos se cancela o se reembolsa, esos puntos se descuentan. Si se cancela una reserva con descuento, los 100 puntos se devuelven.',
      'PARKIA cobra una comisión del 20% de cada reserva y el estacionamiento recibe el 80%. PARKIA destina el 5% de su comisión a Park for Good: 2,5% para Ambiente (árboles nativos) y 2,5% para Inclusión (accesibilidad). Las organizaciones mencionadas son candidatas y no existe todavía un acuerdo formal.',
    ],
  },
  {
    t: '6. Reseñas',
    p: [
      'Solo pueden reseñar un estacionamiento quienes completaron una reserva allí. Las reseñas tienen que ser respetuosas y reflejar una experiencia real. PARKIA puede quitar contenido ofensivo, falso o que incluya datos personales de terceros.',
    ],
  },
  {
    t: '7. Responsabilidad',
    p: [
      'Cada estacionamiento es responsable por el servicio que presta y por los vehículos bajo su custodia. PARKIA facilita la reserva y la comunicación entre conductores y garages.',
    ],
  },
  {
    t: '8. Contacto',
    p: [<>Ante cualquier consulta escribinos desde la página de <Link to="/contacto">Contacto</Link> o hablá con ParkIA desde el <Link to="/ayuda">Centro de ayuda</Link>.</>],
  },
];

const PRIVACY: Section[] = [
  {
    t: '1. Qué datos recolectamos',
    p: [
      'Datos de cuenta (nombre, apellido, email y teléfono), datos de tus reservas (estacionamiento, fecha, horario, patente y modelo del vehículo), tu saldo e historial de Green Points y las reseñas que publicás.',
      'Si lo autorizás, usamos tu ubicación solo para mostrarte estacionamientos cercanos. No la guardamos en tu perfil.',
      'Si cargás tu CUD, guardamos el número y su vencimiento únicamente para habilitar las plazas accesibles.',
    ],
  },
  {
    t: '2. Para qué los usamos',
    p: [
      'Para gestionar tus reservas, pagos y Green Points, mostrar tu historial, responder tus consultas y reclamos y mejorar la plataforma con estadísticas agregadas (por ejemplo, el total de reservas completadas o de CO₂ evitado, sin datos personales).',
    ],
  },
  {
    t: '3. Qué mostramos públicamente',
    p: [
      'En las reseñas mostramos tu nombre y la inicial de tu apellido, junto con el puntaje y el comentario. Tu email y tu teléfono nunca son públicos.',
    ],
  },
  {
    t: '4. Con quién los compartimos',
    p: [
      'Con el estacionamiento donde reservás compartimos los datos necesarios para recibirte (nombre, patente y horario). No vendemos ni cedemos tus datos a terceros.',
    ],
  },
  {
    t: '5. Seguridad y almacenamiento',
    p: [
      'Las contraseñas se guardan cifradas y no almacenamos datos de tarjetas. En tu navegador guardamos la sesión y tus preferencias (por ejemplo, modo claro u oscuro).',
    ],
  },
  {
    t: '6. Tus derechos',
    p: [
      'Según la Ley 25.326 de Protección de Datos Personales podés acceder, rectificar y pedir la eliminación de tus datos. Para hacerlo, escribinos desde la página de Contacto.',
    ],
  },
  {
    t: '7. Cambios',
    p: ['Si actualizamos esta política lo vas a ver reflejado en esta página, con la fecha de la última actualización.'],
  },
];

const LegalPage: React.FC<{ kind: 'terminos' | 'privacidad' }> = ({ kind }) => {
  const isTerms = kind === 'terminos';
  const sections = isTerms ? TERMS : PRIVACY;
  const title = isTerms ? 'Términos y Condiciones' : 'Política de Privacidad';
  return (
    <div className="pk-bg pkh">
      <section className="pkh-hero pkh-hero-sm">
        <div className="pkh-wrap pkh-narrow pk-load">
          <nav className="pkh-crumbs" aria-label="Ruta">
            <span>Legal</span>
            <ChevronRight size={15} aria-hidden="true" />
            <span aria-current="page">{title}</span>
          </nav>
          <h1 className="pk-title pkh-h1">{title}</h1>
          <p className="pkh-lead">Última actualización: {UPDATED}</p>
          <div className="pkh-filters">
            <Link to="/terminos" className={`pk-chip ${isTerms ? 'active' : ''}`}>Términos y Condiciones</Link>
            <Link to="/privacidad" className={`pk-chip ${!isTerms ? 'active' : ''}`}>Política de Privacidad</Link>
            <Link to="/ayuda/preguntas-frecuentes" className="pk-chip">Preguntas frecuentes</Link>
          </div>
        </div>
      </section>
      <section className="pkh-sec pkh-faq-sec">
        <div className="pkh-wrap pkh-narrow">
          <article className="pk-card pkh-legal">
            {sections.map((s) => (
              <section key={s.t}>
                <h2>{s.t}</h2>
                {s.p.map((x, i) => (
                  <p key={i}>{x}</p>
                ))}
              </section>
            ))}
          </article>
        </div>
      </section>
    </div>
  );
};

export const TermsPage: React.FC = () => <LegalPage kind="terminos" />;
export const PrivacyPage: React.FC = () => <LegalPage kind="privacidad" />;
