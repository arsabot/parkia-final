// Piezas comunes de vehículos: ícono por tipo y selector de tipo.
import React from 'react';
import { Bike, Car, Motorbike, Truck, Zap } from 'lucide-react';
import type { VehicleType } from '../../types';
import type { TFn } from '../../i18n/core';
import { VEHICLE_TYPES } from '../../utils/vehicles';
import { vehicleTypeKey } from './vehicleText';

const ICONS: Record<VehicleType, React.ElementType> = { car: Car, suv: Truck, ev: Zap, moto: Motorbike, bike: Bike };

export const VehicleIcon: React.FC<{ type: VehicleType; className?: string }> = ({ type, className = 'w-4 h-4' }) => {
  const Icon = ICONS[type] ?? Car;
  return <Icon className={className} aria-hidden="true" />;
};

export const VehicleTypeSelect: React.FC<{ value: VehicleType; onChange: (type: VehicleType) => void; t: TFn; label: string }> = ({ value, onChange, t, label }) => (
  <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
    {VEHICLE_TYPES.map((type) => (
      <button key={type} type="button" className="pk-chip inline-flex items-center gap-1.5" aria-pressed={value === type} onClick={() => onChange(type)}>
        <VehicleIcon type={type} className="w-3.5 h-3.5" />
        {t(vehicleTypeKey(type))}
      </button>
    ))}
  </div>
);
