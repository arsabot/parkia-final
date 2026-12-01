// Página de Preguntas frecuentes: buscador, filtros por categoría, contador de
// resultados y preguntas desplegables. Lee ?q=, ?cat= y ?open= de la URL.
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, MessageCircle, Search, X } from 'lucide-react';
import { FAQ_CATEGORIES, categoryLabel, searchFaqs, type FaqCategoryId } from '../../data/faqs';
import { FaqList, openParkIAChat } from '../../components/help/FaqAccordion';
import './help.css';

type Cat = FaqCategoryId | 'todas';
const isCat = (v: string | null): v is FaqCategoryId => !!v && FAQ_CATEGORIES.some((c) => c.id === v);

export const FaqPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [cat, setCat] = useState<Cat>(isCat(params.get('cat')) ? (params.get('cat') as FaqCategoryId) : 'todas');
  const [open, setOpen] = useState<Set<string>>(() => new Set(params.get('open') ? [params.get('open') as string] : []));

  // Mantiene la URL al día (sin sumar entradas al historial).
  useEffect(() => {
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (cat !== 'todas') next.set('cat', cat);
    setParams(next, { replace: true });
  }, [q, cat, setParams]);

  const results = useMemo(() => searchFaqs(q, cat), [q, cat]);
  const countFor = (c: Cat) => searchFaqs(q, c).length;

  // Con una búsqueda activa se abren los resultados si son pocos.
  useEffect(() => {
    if (q.trim().length > 2 && results.length > 0 && results.length <= 3) setOpen(new Set(results.map((r) => r.id)));
  }, [q, results]);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const groups = cat === 'todas' && !q.trim()
    ? FAQ_CATEGORIES.map((c) => ({ c, items: results.filter((f) => f.cat === c.id) })).filter((g) => g.items.length)
    : null;

  return (
    <div className="pk-bg pkh">
      <section className="pkh-hero pkh-hero-sm">
        <div className="pkh-wrap pkh-narrow pk-load">
          <nav className="pkh-crumbs" aria-label="Ruta">
            <Link to="/ayuda">Centro de ayuda</Link>
            <ChevronRight size={15} aria-hidden="true" />
            <span aria-current="page">Preguntas frecuentes</span>
          </nav>
          <h1 className="pk-title pkh-h1">Preguntas <em>frecuentes</em></h1>
          <p className="pkh-lead">Todo sobre reservas, pagos, Green Points, Park for Good y tu cuenta.</p>
          <div className="pkh-search" role="search">
            <Search size={22} aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscá una pregunta…" aria-label="Buscar preguntas frecuentes" autoFocus={!!params.get('q')} />
            {q && (
              <button type="button" className="pkh-clear" onClick={() => setQ('')} aria-label="Borrar búsqueda"><X size={18} /></button>
            )}
          </div>
          <div className="pkh-filters" role="group" aria-label="Filtrar por categoría">
            <button type="button" className="pk-chip" aria-pressed={cat === 'todas'} onClick={() => setCat('todas')}>
              Todas <span className="pkh-n">{countFor('todas')}</span>
            </button>
            {FAQ_CATEGORIES.map((c) => (
              <button key={c.id} type="button" className="pk-chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                {c.label} <span className="pkh-n">{countFor(c.id)}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="pkh-sec pkh-faq-sec">
        <div className="pkh-wrap pkh-narrow">
          <p className="pkh-count" aria-live="polite">
            <b>{results.length}</b> {results.length === 1 ? 'pregunta encontrada' : 'preguntas encontradas'}
            {cat !== 'todas' && <> en <b>{categoryLabel(cat)}</b></>}
            {q.trim() && <> para “{q.trim()}”</>}
          </p>

          {results.length === 0 ? (
            <div className="pk-card pkh-empty">
              <h3>No encontramos esa pregunta</h3>
              <p>Probá con otras palabras o preguntale directamente a ParkIA.</p>
              <div className="pkh-contact-btns">
                <button type="button" className="pk-btn" onClick={() => openParkIAChat(q.trim() || undefined)}><MessageCircle size={18} /> Preguntarle a ParkIA</button>
                <button type="button" className="pk-btn-ghost" onClick={() => { setQ(''); setCat('todas'); }}>Ver todas</button>
              </div>
            </div>
          ) : groups ? (
            groups.map(({ c, items }) => (
              <div key={c.id} className="pkh-group">
                <h2>{c.label}</h2>
                <FaqList faqs={items} openIds={open} onToggle={toggle} />
              </div>
            ))
          ) : (
            <FaqList faqs={results} openIds={open} onToggle={toggle} badgeFor={(f) => (cat === 'todas' ? categoryLabel(f.cat) : undefined)} />
          )}

          <div className="pk-card pkh-contact">
            <div>
              <h3>¿Te quedó alguna duda?</h3>
              <p>ParkIA responde al instante, también sobre tus Green Points y tus reservas.</p>
            </div>
            <div className="pkh-contact-btns">
              <button type="button" className="pk-btn" onClick={() => openParkIAChat()}><MessageCircle size={18} /> Iniciar chat</button>
              <Link to="/contacto" className="pk-btn-ghost">Contacto</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default FaqPage;
