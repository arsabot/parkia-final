// Elegir el vehículo al reservar: uno de "Mis vehículos" o cargar otro (y guardarlo si se quiere).
// El tipo de vehículo decide qué plazas se muestran y qué precio por hora se cobra.
import React, { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/core';
import { vehicleService } from '../../services/vehicleService';
import type { Vehicle } from '../../types';
import { VehicleIcon, VehicleTypeSelect } from '../vehicles/vehicleUi';
import { inputCls, vehicleName } from '../vehicles/vehicleText';
import { draftFromVehicle, emptyVehicleDraft, type VehicleDraft } from './vehicleDraft';

interface Props {
  value: VehicleDraft;
  onChange: (draft: VehicleDraft) => void;
  idPrefix: string;
}

export const VehiclePicker: React.FC<Props> = ({ value, onChange, idPrefix }) => {
  const { t } = useI18n();
  const { isAuthenticated } = useAuth();
  const [saved, setSaved] = useState<Vehicle[]>([]);
  const [adding, setAdding] = useState(false);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Al abrir: se cargan los vehículos guardados y se elige el principal.
  useEffect(() => {
    let alive = true;
    if (!isAuthenticated) {
      Promise.resolve().then(() => alive && setAdding(true));
      return () => {
        alive = false;
      };
    }
    vehicleService
      .list()
      .then((list) => {
        if (!alive) return;
        setSaved(list);
        if (list.length === 0) {
          setAdding(true);
          return;
        }
        const main = list.find((v) => v.is_default) ?? list[0];
        onChangeRef.current(draftFromVehicle(main));
      })
      .catch(() => alive && setAdding(true));
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  const setField = (patch: Partial<VehicleDraft>) => onChange({ ...value, ...patch, vehicleId: null });

  return (
    <div className="space-y-2">
      <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">{t('veh.label')}</span>

      {saved.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('veh.mine')}>
          {saved.map((v) => (
            <button
              key={v.id}
              type="button"
              className="pk-chip inline-flex items-center gap-1.5"
              aria-pressed={!adding && value.vehicleId === v.id}
              onClick={() => {
                setAdding(false);
                onChange(draftFromVehicle(v));
              }}
            >
              <VehicleIcon type={v.vehicle_type} className="w-3.5 h-3.5" />
              {vehicleName(v, t)}
            </button>
          ))}
          <button
            type="button"
            className="pk-chip inline-flex items-center gap-1.5"
            aria-pressed={adding}
            onClick={() => {
              setAdding(true);
              onChange(emptyVehicleDraft());
            }}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {t('veh.other')}
          </button>
        </div>
      )}

      {adding && (
        <div className="space-y-2">
          <VehicleTypeSelect
            value={value.vehicle_type}
            label={t('veh.types')}
            t={t}
            onChange={(type) => setField({ vehicle_type: type, plate: type === 'bike' ? '' : value.plate })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${idPrefix}-plate`} className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">{t('veh.plate')}</label>
              <input
                id={`${idPrefix}-plate`}
                type="text"
                value={value.plate}
                disabled={value.vehicle_type === 'bike'}
                onChange={(e) => setField({ plate: e.target.value })}
                placeholder={value.vehicle_type === 'bike' ? t('veh.noPlate') : t('veh.platePh')}
                className={`${inputCls} uppercase font-mono tracking-widest`}
              />
            </div>
            <div>
              <label htmlFor={`${idPrefix}-model`} className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">{t('veh.model')}</label>
              <input
                id={`${idPrefix}-model`}
                type="text"
                value={value.model}
                onChange={(e) => setField({ model: e.target.value })}
                placeholder={t('veh.modelPh')}
                className={inputCls}
              />
            </div>
          </div>
          {value.vehicle_type === 'bike' && <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('veh.bikeNoPlate')}</p>}
          {isAuthenticated && (
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={value.save} onChange={(e) => onChange({ ...value, save: e.target.checked })} className="w-4 h-4 rounded" />
              {t('veh.saveToMine')}
            </label>
          )}
        </div>
      )}
    </div>
  );
};
