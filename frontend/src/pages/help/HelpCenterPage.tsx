// Centro de ayuda de PARKIA: buscador de dudas, tarjeta del chatbot ParkIA,
// categorías, primeros pasos y preguntas más consultadas.
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CreditCard, HelpCircle, Leaf, MessageCircle, Rocket, Search, UserCog } from 'lucide-react';
import { FAQ_CATEGORIES, FAQS, faqById, searchFaqs, type FaqCategoryId } from '../../data/faqs';
import { FaqList, openParkIAChat } from '../../components/help/FaqAccordion';
import botAvatar from '../../assets/landing/parkia-icono.png';
import './help.css';

const CAT_ICONS: Record<FaqCategoryId, React.ElementType> = {
  'primeros-pasos': Rocket,
  reservas: CalendarCheck,
  pagos: CreditCard,
  'green-points': Leaf,
  'cuenta-soporte': UserCog,
};

const SUGGESTIONS = ['reservas', 'pagos', 'Green Points', 'código QR', 'cancelar', 'reembolso'];
const POPULAR = ['como-reservar', 'que-son-green-points', 'ingreso-qr', 'cancelar', 'descuento-automatico', 'medios-pago'];

const STEPS = [
  { t: 'Creá tu cuenta', d: 'Registrate gratis o entrá con Google. Si tenés CUD, cargalo para reservar plazas accesibles.' },
  { t: 'Buscá tu destino', d: 'Escribí a dónde vas o usá tu ubicación. Compará precio, distancia y lugares libres.' },
  { t: 'Reservá y pagá', d: 'Elegí horario y plaza, y pagá con billetera, tarjeta o efectivo.' },
  { t: 'Llegá y mostrá tu QR', d: 'Escanean tu código al entrar y, al terminar, sumás +10 Green Points.' },
];

export const HelpCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());

  const results = useMemo(() => (q.trim().length > 1 ? searchFaqs(q) : []), [q]);
  const popular = POPULAR.map(faqById).filter(Boolean) as typeof FAQS;

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = q.trim();
    navigate(v ? `/ayuda/preguntas-frecuentes?q=${encodeURIComponent(v)}` : '/ayuda/preguntas-frecuentes');
  };

  return (
    <div className="pk-bg pkh">
      <section className="pkh-hero">
        <div className="pkh-hero-in">
          <div className="pkh-hero-main pk-load">
            <span className="pk-pill">Centro de ayuda</span>
            <h1 className="pk-title pkh-h1">
              ¿Cómo podemos <em>ayudarte</em> hoy?
            </h1>
            <p className="pkh-lead">Encontrá respuestas sobre reservas, pagos, Green Points y tu cuenta. Si no lo encontrás, ParkIA te ayuda al instante.</p>
            <form className="pkh-search" onSubmit={submit} role="search">
              <Search size={22} aria-hidden="true" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscá tu duda: reservas, pagos, Green Points…"
                aria-label="Buscar en el centro de ayuda"
              />
              <button type="submit" className="pk-btn">Buscar</button>
            </form>
            <div className="pkh-sugg" aria-label="Búsquedas sugeridas">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="pk-chip" onClick={() => setQ(s)}>{s}</button>
              ))}
            </div>
            {q.trim().length > 1 && (
              <div className="pkh-results pk-in" aria-live="polite">
                <p className="pkh-count">
                  {results.length === 0 ? 'No encontramos respuestas para tu búsqueda.' : `${results.length} ${results.length === 1 ? 'respuesta encontrada' : 'respuestas encontradas'}`}
                </p>
                {results.length > 0 ? (
                  <>
                    <FaqList faqs={results.slice(0, 5)} openIds={open} onToggle={toggle} />
                    {results.length > 5 && (
                      <Link to={`/ayuda/preguntas-frecuentes?q=${encodeURIComponent(q.trim())}`} className="pkh-more">
                        Ver las {results.length} respuestas <ArrowRight size={16} />
                      </Link>
                    )}
                  </>
                ) : (
                  <button type="button" className="pk-btn-ghost" onClick={() => openParkIAChat(q.trim())}>
                    <MessageCircle size={18} /> Preguntarle a ParkIA
                  </button>
                )}
              </div>
            )}
          </div>

          <aside className="pk-card pk-card-lap pkh-bot pk-load" style={{ '--d': '.15s' } as React.CSSProperties}>
            <div className="pkh-bot-head">
              <span className="pkh-bot-av"><img src={botAvatar} alt="" /></span>
              <div>
                <b>ParkIA</b>
                <small><i /> Asistente con IA · En línea</small>
              </div>
            </div>
            <p>Resolvé tus dudas en segundos: te recomiendo estacionamientos, te digo cuántos Green Points tenés y te ayudo con reservas, pagos y reclamos.</p>
            <ul className="pkh-bot-q">
              <li><button type="button" onClick={() => openParkIAChat('¿Cuántos puntos tengo?')}>“¿Cuántos Green Points tengo?”</button></li>
              <li><button type="button" onClick={() => openParkIAChat('Encontrá tu lugar ideal')}>“Ayudame a encontrar mi lugar ideal”</button></li>
              <li><button type="button" onClick={() => openParkIAChat('Presentar un reclamo')}>“Quiero presentar un reclamo”</button></li>
            </ul>
            <button type="button" className="pk-btn pkh-bot-cta" onClick={() => openParkIAChat()}>
              <MessageCircle size={18} /> Iniciar chat
            </button>
          </aside>
        </div>
      </section>

      <section className="pkh-sec">
        <div className="pkh-wrap">
          <div className="pkh-sec-head">
            <span className="pk-eyebrow">Explorá por categoría</span>
            <h2 className="pk-title pkh-h2">Elegí un tema y encontrá tu respuesta</h2>
          </div>
          <div className="pkh-cats">
            {FAQ_CATEGORIES.map((c, i) => {
              const Icon = CAT_ICONS[c.id];
              const n = FAQS.filter((f) => f.cat === c.id).length;
              return (
                <Link key={c.id} to={c.id === 'primeros-pasos' ? '#primeros-pasos' : `/ayuda/preguntas-frecuentes?cat=${c.id}`} className="pk-card pk-card-hover pkh-cat pk-reveal" style={{ '--lapd': `${i * 0.1}s` } as React.CSSProperties}>
                  <span className="pk-icon-tile"><Icon size={24} /></span>
                  <b>{c.label}</b>
                  <p>{c.desc}</p>
                  <small>{n} artículos <ArrowRight size={15} /></small>
                </Link>
              );
            })}
            <Link to="/ayuda/preguntas-frecuentes" className="pk-card pk-card-hover pkh-cat pkh-cat-all pk-reveal">
              <span className="pk-icon-tile"><HelpCircle size={24} /></span>
              <b>Preguntas frecuentes</b>
              <p>Todas las respuestas en un solo lugar, con buscador y filtros.</p>
              <small>{FAQS.length} preguntas <ArrowRight size={15} /></small>
            </Link>
          </div>
        </div>
      </section>

      <section className="pkh-sec" id="primeros-pasos">
        <div className="pkh-wrap">
          <div className="pkh-sec-head">
            <span className="pk-eyebrow">Primeros pasos</span>
            <h2 className="pk-title pkh-h2">Tu primera reserva en 4 pasos</h2>
          </div>
          <ol className="pkh-steps">
            {STEPS.map((s, i) => (
              <li key={s.t} className="pk-card pkh-step pk-reveal">
                <span className="pkh-step-n">{i + 1}</span>
                <b>{s.t}</b>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
          <div className="pkh-center">
            <Link to="/search" className="pk-btn">Buscar estacionamiento <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>

      <section className="pkh-sec">
        <div className="pkh-wrap pkh-narrow">
          <div className="pkh-sec-head">
            <span className="pk-eyebrow">Lo más consultado</span>
            <h2 className="pk-title pkh-h2">Preguntas frecuentes</h2>
          </div>
          <FaqList faqs={popular} openIds={open} onToggle={toggle} />
          <div className="pkh-center">
            <Link to="/ayuda/preguntas-frecuentes" className="pk-btn-ghost">Ver todas las preguntas <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>

      <section className="pkh-sec pkh-last">
        <div className="pkh-wrap">
          <div className="pk-card pkh-contact pk-reveal">
            <div>
              <h3>¿No encontraste lo que buscabas?</h3>
              <p>Escribile a ParkIA o al equipo de PARKIA. Atendemos de lunes a viernes de 8 a 20 h.</p>
            </div>
            <div className="pkh-contact-btns">
              <button type="button" className="pk-btn" onClick={() => openParkIAChat()}><MessageCircle size={18} /> Hablar con ParkIA</button>
              <Link to="/contacto" className="pk-btn-ghost">Ir a Contacto</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HelpCenterPage;
