// Vehículo elegido para la reserva (guardado o cargado en el momento).
import { vehicleService } from '../../services/vehicleService';
import type { Vehicle, VehicleType } from '../../types';

export interface VehicleDraft {
  vehicle_type: VehicleType;
  plate: string;
  model: string;
  /** Vehículo guardado elegido (null si se carga uno nuevo). */
  vehicleId: number | null;
  /** Guardar el vehículo nuevo en "Mis vehículos" al confirmar la reserva. */
  save: boolean;
}

export const emptyVehicleDraft = (): VehicleDraft => ({ vehicle_type: 'car', plate: '', model: '', vehicleId: null, save: true });

export const draftFromVehicle = (v: Vehicle): VehicleDraft => ({ vehicle_type: v.vehicle_type, plate: v.plate, model: v.model, vehicleId: v.id, save: false });

/** Si el vehículo es nuevo y se pidió guardarlo, lo guarda (sin frenar la reserva si falla). */
export async function saveDraftIfNeeded(draft: VehicleDraft) {
  if (draft.vehicleId != null || !draft.save) return;
  try {
    await vehicleService.create({ vehicle_type: draft.vehicle_type, plate: draft.plate, model: draft.model });
  } catch {
    /* ya existe o no hay sesión: la reserva sigue igual */
  }
}
