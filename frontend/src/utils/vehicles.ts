// Reglas de vehículos y plazas (las mismas que backend/apps/parking/models.py).
import type { Parking, SpaceType, VehicleType } from '../types';

export const VEHICLE_TYPES: VehicleType[] = ['car', 'suv', 'ev', 'moto', 'bike'];
export const TWO_WHEEL_SPACES: SpaceType[] = ['moto', 'bike'];

/** Plazas que puede usar cada vehículo: moto y bici tienen las suyas; los autos usan el resto. */
export function spaceTypesFor(vehicleType: VehicleType = 'car'): SpaceType[] {
  if (vehicleType === 'moto') return ['moto'];
  if (vehicleType === 'bike') return ['bike'];
  return ['standard', 'large', 'ev', 'disabled'];
}

export const isTwoWheelSpace = (t?: string) => t === 'moto' || t === 'bike';

/** Precio por hora según el tipo de plaza (si falta el de moto o bici, se usa el general). */
export function hourlyPriceFor(parking: Pick<Parking, 'price_per_hour' | 'price_per_hour_moto' | 'price_per_hour_bike'>, spaceType?: string): number {
  if (spaceType === 'moto' && parking.price_per_hour_moto != null) return Number(parking.price_per_hour_moto);
  if (spaceType === 'bike' && parking.price_per_hour_bike != null) return Number(parking.price_per_hour_bike);
  return Number(parking.price_per_hour);
}

export const hourlyPriceForVehicle = (parking: Pick<Parking, 'price_per_hour' | 'price_per_hour_moto' | 'price_per_hour_bike'>, vehicleType: VehicleType = 'car') =>
  hourlyPriceFor(parking, spaceTypesFor(vehicleType)[0]);

/** Normaliza la patente: mayúsculas y un solo espacio. */
export const normalizePlate = (plate: string) => plate.trim().toUpperCase().replace(/\s+/g, ' ');
