// Tarjeta de ParkIA en el hero: una pregunta de ejemplo se escribe sola y "Probar"
// abre el chat de ParkIA con esa pregunta (evento parkia:open-chat).
import React, { useEffect, useState } from 'react';
import { openParkIAChat } from '../../components/help/FaqAccordion';

const QUESTIONS = [
  '¿Dónde estaciono cerca del Obelisco hasta las 23?',
  'Cochera techada en Palermo por 2 horas',
  'Lugar accesible cerca del Hospital Italiano',
];

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const ParkIAHeroCard: React.FC = () => {
  const [still] = useState(reducedMotion);
  const [qi, setQi] = useState(0);
  const [typed, setTyped] = useState(still ? QUESTIONS[0].length : 0);
  const question = QUESTIONS[qi];

  useEffect(() => {
    if (still) return;
    const done = typed >= question.length;
    const t = window.setTimeout(() => {
      if (!done) {
        setTyped(typed + 1);
      } else {
        setQi((qi + 1) % QUESTIONS.length);
        setTyped(0);
      }
    }, done ? 2600 : 45);
    return () => window.clearTimeout(t);
  }, [typed, qi, question, still]);

  return (
    <div className="pk-ai-hero">
      <span className="pk-ai-hero-badge">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>
        ParkIA
      </span>
      <p className="pk-ai-hero-q" aria-hidden="true">
        {question.slice(0, typed)}
        <i className="pk-ai-hero-caret" />
      </p>
      <button type="button" className="pk-ai-hero-btn" onClick={() => openParkIAChat(question)} aria-label={`Preguntarle a ParkIA: ${question}`}>
        Probar
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
    </div>
  );
};
