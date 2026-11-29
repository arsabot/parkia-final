// Preguntas desplegables con una flecha hacia abajo que gira hacia arriba al abrirse.
import React, { useId } from 'react';
import type { Faq } from '../../data/faqs';

interface FaqItemProps {
  faq: Faq;
  open: boolean;
  onToggle: (id: string) => void;
  badge?: string;
}

export const FaqItem: React.FC<FaqItemProps> = ({ faq, open, onToggle, badge }) => {
  const uid = useId();
  return (
    <div className={`pkh-faq ${open ? 'open' : ''}`} id={`faq-${faq.id}`}>
      <button type="button" className="pkh-faq-q" aria-expanded={open} aria-controls={`${uid}-a`} onClick={() => onToggle(faq.id)}>
        <span className="pkh-faq-t">
          {badge && <small>{badge}</small>}
          {faq.q}
        </span>
        <span className="pkh-faq-plus" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </span>
      </button>
      <div className="pkh-faq-a" id={`${uid}-a`} role="region" hidden={!open}>
        {/* Contenido estático propio (data/faqs.ts), no viene del usuario. */}
        <div dangerouslySetInnerHTML={{ __html: faq.a }} />
      </div>
    </div>
  );
};

interface FaqListProps {
  faqs: Faq[];
  openIds: Set<string>;
  onToggle: (id: string) => void;
  badgeFor?: (f: Faq) => string | undefined;
}

export const FaqList: React.FC<FaqListProps> = ({ faqs, openIds, onToggle, badgeFor }) => (
  <div className="pkh-faqs">
    {faqs.map((f) => (
      <FaqItem key={f.id} faq={f} open={openIds.has(f.id)} onToggle={onToggle} badge={badgeFor?.(f)} />
    ))}
  </div>
);

/** Abre el chat de ParkIA (ChatWidget escucha este evento). Si se pasa un texto, lo envía. */
export const openParkIAChat = (prompt?: string) => {
  window.dispatchEvent(new CustomEvent('parkia:open-chat', { detail: { prompt } }));
};
