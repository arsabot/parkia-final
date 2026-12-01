// Logo de PARKIA con el lema "ESTACIONÁ EN 3 PASOS" debajo, del mismo ancho que la palabra.
// Se usa en el navbar y en el footer; el tamaño lo da la clase del contenedor.
import React from 'react';
import { Link } from 'react-router-dom';
import logoIcon from '../../assets/landing/parkia-icono.png';
import { useI18n } from '../../i18n/core';

export const BrandLogo: React.FC<{ className: string }> = ({ className }) => {
  const { t } = useI18n();
  return (
    <Link to="/" className={`pk-brand ${className}`} aria-label={t('nav.homeAria')}>
      <img src={logoIcon} alt="" />
      <span className="pk-brand-txt">
        <b>PARKIA</b>
        <small>{t('nav.tagline')}</small>
      </span>
    </Link>
  );
};
