// Mi perfil → "Mis vehículos": lista, principal, agregar, editar y borrar.
import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Star, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useToast } from '../../context/ToastContext';
import { useI18n } from '../../i18n/core';
import { vehicleService, type VehicleInput } from '../../services/vehicleService';
import type { Vehicle } from '../../types';
import { VehicleIcon, VehicleTypeSelect } from './vehicleUi';
import { inputCls, vehicleName, vehicleTypeKey } from './vehicleText';

const EMPTY: VehicleInput = { vehicle_type: 'car', model: '', plate: '' };

export const MyVehiclesCard: React.FC = () => {
  const { t } = useI18n();
  const { success, error } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<VehicleInput>(EMPTY);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      setVehicles(await vehicleService.list());
    } catch {
      error(t('veh.loadError'));
    }
  }, [error, t]);

  useEffect(() => {
    let alive = true;
    vehicleService
      .list()
      .then((list) => alive && setVehicles(list))
      .catch(() => alive && error(t('veh.loadError')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [error, t]);

  const startAdd = () => {
    setEditing(null);
    setForm(EMPTY);
    setOpen(true);
  };
  const startEdit = (v: Vehicle) => {
    setEditing(v);
    setForm({ vehicle_type: v.vehicle_type, model: v.model, plate: v.plate });
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.vehicle_type !== 'bike' && !form.plate.trim()) {
      error(t('veh.plateRequired'));
      return;
    }
    setSending(true);
    try {
      if (editing) await vehicleService.update(editing.id, form);
      else await vehicleService.create(form);
      success(t('veh.saved'));
      setOpen(false);
      await load();
    } catch (err) {
      error(err instanceof Error ? err.message : t('veh.loadError'));
    } finally {
      setSending(false);
    }
  };

  const makeMain = async (v: Vehicle) => {
    try {
      await vehicleService.setDefault(v);
      await load();
    } catch (err) {
      error(err instanceof Error ? err.message : t('veh.loadError'));
    }
  };

  const remove = async (v: Vehicle) => {
    if (!window.confirm(t('veh.confirmDelete', { name: vehicleName(v, t) }))) return;
    try {
      await vehicleService.remove(v.id);
      success(t('veh.deleted'));
      await load();
    } catch (err) {
      error(err instanceof Error ? err.message : t('veh.loadError'));
    }
  };

  return (
    <section className="pk-card p-5 sm:p-6" aria-labelledby="mis-vehiculos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="mis-vehiculos" className="text-lg font-extrabold tracking-[-0.02em]">{t('veh.mine')}</h2>
        <button type="button" className="pk-btn !py-2 !px-4 text-sm" onClick={startAdd}>
          <Plus className="w-4 h-4" aria-hidden="true" /> {t('veh.add')}
        </button>
      </div>

      {loading ? (
        <p className="mt-3 text-sm text-[var(--pk-tx3)]">…</p>
      ) : vehicles.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--pk-tx2)]">{t('veh.empty')}</p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--pk-line)]">
          {vehicles.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-[var(--pk-acc)]" aria-hidden="true" />
              <VehicleIcon type={v.vehicle_type} className="w-4 h-4 shrink-0 text-[var(--pk-tx3)]" />
              <span className="min-w-0 flex-1 text-sm">
                <b className={v.plate ? 'font-mono tracking-wide' : ''}>{v.plate || t('veh.noPlate')}</b> · {v.model || t(vehicleTypeKey(v.vehicle_type))}
                {v.is_default && <span className="ml-1.5 text-xs font-bold text-[var(--pk-acc)]">({t('veh.principal')})</span>}
              </span>
              <span className="flex items-center gap-1">
                {!v.is_default && (
                  <button type="button" className="pk-btn-ghost !p-2" title={t('veh.makeMain')} aria-label={`${t('veh.makeMain')}: ${vehicleName(v, t)}`} onClick={() => makeMain(v)}>
                    <Star className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button type="button" className="pk-btn-ghost !p-2" title={t('veh.edit')} aria-label={`${t('veh.edit')}: ${vehicleName(v, t)}`} onClick={() => startEdit(v)}>
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
                <button type="button" className="pk-btn-ghost !p-2" title={t('veh.delete')} aria-label={`${t('veh.delete')}: ${vehicleName(v, t)}`} onClick={() => remove(v)}>
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editing ? t('veh.edit') : t('veh.add')} maxWidth="md">
        <form onSubmit={submit} className="space-y-3">
          <VehicleTypeSelect
            value={form.vehicle_type}
            label={t('veh.types')}
            t={t}
            onChange={(type) => setForm((f) => ({ ...f, vehicle_type: type, plate: type === 'bike' ? '' : f.plate }))}
          />
          <div>
            <label htmlFor="veh-plate" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">{t('veh.plate')}</label>
            <input
              id="veh-plate"
              value={form.plate}
              disabled={form.vehicle_type === 'bike'}
              onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value }))}
              placeholder={form.vehicle_type === 'bike' ? t('veh.noPlate') : t('veh.platePh')}
              className={`${inputCls} uppercase font-mono tracking-widest`}
            />
            {form.vehicle_type === 'bike' && <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{t('veh.bikeNoPlate')}</p>}
          </div>
          <div>
            <label htmlFor="veh-model" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">{t('veh.model')}</label>
            <input id="veh-model" value={form.model} onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))} placeholder={t('veh.modelPh')} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="pk-btn-ghost" onClick={() => setOpen(false)}>{t('veh.cancel')}</button>
            <button type="submit" className="pk-btn" disabled={sending}>{t('veh.save')}</button>
          </div>
        </form>
      </Modal>
    </section>
  );
};
