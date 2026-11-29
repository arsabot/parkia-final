import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';

interface ThemeSwitchProps {
  isDark: boolean;
  onToggle: () => void;
  className?: string;
}

export const ThemeSwitch: React.FC<ThemeSwitchProps> = ({
  isDark,
  onToggle,
  className = '',
}) => {
  const { t } = useI18n();
  const label = isDark ? t('nav.toLight') : t('nav.toDark');

  return (
    <button
      type="button"
      className={`pk-theme-switch ${isDark ? 'pk-theme-switch--dark' : 'pk-theme-switch--light'} ${className}`}
      onClick={onToggle}
      aria-pressed={isDark}
      aria-label={label}
      title={label}
    >
      <Moon className="pk-theme-switch__icon pk-theme-switch__moon" aria-hidden="true" />
      <Sun className="pk-theme-switch__icon pk-theme-switch__sun" aria-hidden="true" />
      <span className="pk-theme-switch__thumb" aria-hidden="true" />
    </button>
  );
};
