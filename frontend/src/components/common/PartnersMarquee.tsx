// Carrusel "Nos acompañan": logos sueltos (sin tarjetas) que avanzan solos de derecha a izquierda.
// Se pausa con el mouse, los costados se desvanecen y con "reducir movimiento" queda quieto.
// Usa los logos de modo claro u oscuro según el tema. Va en la landing y en Nosotros.
import React from 'react';
import { PARTNERS } from '../../data/partners';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/core';
import './partnersMarquee.css';

export const PartnersMarquee: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme } = useTheme();
  const { t } = useI18n();
  const dir = theme === 'dark' ? 'modo-oscuro' : 'modo-claro';

  // Dos copias seguidas: al llegar a la mitad, la animación vuelve a empezar sin salto.
  const list = (copy: number) => (
    <ul className="pk-mq-list" aria-hidden={copy > 0 || undefined}>
      {PARTNERS.map((p) => (
        <li key={p.file}>
          <img src={`/logos-carrusel/${dir}/${p.file}`} alt={copy > 0 ? '' : p.name} style={{ height: p.h }} loading="lazy" decoding="async" />
        </li>
      ))}
    </ul>
  );

  return (
    <section className={`pk-mq ${className}`} aria-labelledby="pk-mq-title">
      <h2 id="pk-mq-title" className="pk-mq-title">{t('partners.title')}</h2>
      <div className="pk-mq-view">
        <div className="pk-mq-track">
          {list(0)}
          {list(1)}
        </div>
      </div>
    </section>
  );
};
