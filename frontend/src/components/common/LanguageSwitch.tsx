// Botón ES | EN para cambiar el idioma de la interfaz (pensado para turistas).
import React from 'react';
import { useI18n, type Lang } from '../../i18n/LanguageContext';

const LANGS: Array<{ code: Lang; label: string; name: string }> = [
  { code: 'es', label: 'ES', name: 'Español' },
  { code: 'en', label: 'EN', name: 'English' },
];

export const LanguageSwitch: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { lang, setLang, t } = useI18n();
  return (
    <div className={`pk-lang ${className}`} role="group" aria-label={t('nav.language')}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={lang === l.code}
          title={l.name}
          onClick={() => setLang(l.code)}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
};
