// Textos y estilos comunes de vehículos.
import type { Vehicle, VehicleType } from '../../types';
import type { TFn, TKey } from '../../i18n/core';

export const vehicleTypeKey = (type: VehicleType) => `veh.${type}` as TKey;

/** "AA 123 BB · Toyota Corolla" (o "Sin patente · Bicicleta"). */
export const vehicleName = (v: Pick<Vehicle, 'plate' | 'model' | 'vehicle_type'>, t: TFn) =>
  `${v.plate || t('veh.noPlate')} · ${v.model || t(vehicleTypeKey(v.vehicle_type))}`;

export const inputCls =
  'w-full bg-slate-50 dark:bg-parkia-page-dark border border-slate-200 dark:border-parkia-line-dark rounded-xl px-3 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--pk-acc)] min-h-[42px] disabled:opacity-60';
