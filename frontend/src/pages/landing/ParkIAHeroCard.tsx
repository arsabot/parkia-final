// Botón de ParkIA en el hero, debajo del buscador: abre el chat de ParkIA (evento parkia:open-chat).
import React from 'react';
import { openParkIAChat } from '../../components/help/FaqAccordion';
import { useI18n } from '../../i18n/core';

export const ParkIAHeroCard: React.FC = () => {
  const { t } = useI18n();
  return (
    <button type="button" className="pk-ai-hero" onClick={() => openParkIAChat()}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>
      {t('aiHero.cta')}
    </button>
  );
};
