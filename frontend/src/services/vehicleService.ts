// Mis vehículos: Django (/auth/vehicles/) o Supabase (tabla vehicles).
import { api } from './api';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { getCurrentSupabaseUserId } from './supabaseService';
import type { Vehicle, VehicleType } from '../types';
import { normalizePlate } from '../utils/vehicles';

export interface VehicleInput {
  vehicle_type: VehicleType;
  model: string;
  plate: string;
  is_default?: boolean;
}

const toVehicle = (v: any): Vehicle => ({
  id: v.id,
  vehicle_type: v.vehicle_type,
  model: v.model || '',
  plate: v.plate || '',
  is_default: Boolean(v.is_default),
  created_at: v.created_at,
});

const sortVehicles = (list: Vehicle[]) =>
  [...list].sort((a, b) => Number(b.is_default) - Number(a.is_default) || (a.created_at || '').localeCompare(b.created_at || ''));

async function supabaseUserId(): Promise<number> {
  const id = await getCurrentSupabaseUserId();
  if (!id) throw new Error('Iniciá sesión para guardar tus vehículos.');
  return id;
}

function checkInput(data: VehicleInput) {
  const plate = normalizePlate(data.plate || '');
  if (data.vehicle_type !== 'bike' && !plate) throw new Error('La patente es obligatoria (salvo para bicicleta).');
  return { ...data, plate, model: (data.model || '').trim() };
}

export const vehicleService = {
  async list(): Promise<Vehicle[]> {
    if (isSupabaseConfigured() && supabase) {
      const userId = await getCurrentSupabaseUserId();
      if (!userId) return [];
      const { data, error } = await supabase.from('vehicles').select('*').eq('user_id', userId);
      if (error) throw new Error(error.message);
      return sortVehicles((data || []).map(toVehicle));
    }
    const res = await api.get<Vehicle[] | { results: Vehicle[] }>('/auth/vehicles/');
    return sortVehicles((Array.isArray(res) ? res : res.results).map(toVehicle));
  },

  async create(input: VehicleInput): Promise<Vehicle> {
    const data = checkInput(input);
    if (isSupabaseConfigured() && supabase) {
      const userId = await supabaseUserId();
      const current = await vehicleService.list();
      if (data.plate && current.some((v) => v.plate === data.plate)) throw new Error('Ya tenés un vehículo con esa patente.');
      const isDefault = data.is_default || current.length === 0;
      if (isDefault) await supabase.from('vehicles').update({ is_default: false }).eq('user_id', userId);
      const { data: row, error } = await supabase
        .from('vehicles')
        .insert({ user_id: userId, vehicle_type: data.vehicle_type, model: data.model, plate: data.plate, is_default: isDefault })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return toVehicle(row);
    }
    return toVehicle(await api.post<Vehicle>('/auth/vehicles/', data));
  },

  async update(id: number, input: VehicleInput): Promise<Vehicle> {
    const data = checkInput(input);
    if (isSupabaseConfigured() && supabase) {
      const userId = await supabaseUserId();
      const current = await vehicleService.list();
      if (data.plate && current.some((v) => v.plate === data.plate && v.id !== id)) throw new Error('Ya tenés un vehículo con esa patente.');
      if (data.is_default) await supabase.from('vehicles').update({ is_default: false }).eq('user_id', userId);
      const { data: row, error } = await supabase
        .from('vehicles')
        .update({ vehicle_type: data.vehicle_type, model: data.model, plate: data.plate, ...(data.is_default ? { is_default: true } : {}) })
        .eq('id', id)
        .eq('user_id', userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return toVehicle(row);
    }
    return toVehicle(await api.patch<Vehicle>(`/auth/vehicles/${id}/`, data));
  },

  async setDefault(vehicle: Vehicle): Promise<Vehicle> {
    return vehicleService.update(vehicle.id, { ...vehicle, is_default: true });
  },

  async remove(id: number): Promise<void> {
    if (isSupabaseConfigured() && supabase) {
      const userId = await supabaseUserId();
      const current = await vehicleService.list();
      const removed = current.find((v) => v.id === id);
      const { error } = await supabase.from('vehicles').delete().eq('id', id).eq('user_id', userId);
      if (error) throw new Error(error.message);
      // Si era el principal, el más viejo pasa a serlo.
      const next = current.filter((v) => v.id !== id).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))[0];
      if (removed?.is_default && next) await supabase.from('vehicles').update({ is_default: true }).eq('id', next.id);
      return;
    }
    await api.delete(`/auth/vehicles/${id}/`);
  },
};
