import { api } from './api';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { getCurrentSupabaseUserId } from './supabaseService';
import { GreenPointsSummary, CausesSummary } from '../types';

export const greenPointsService = {
  /**
   * Resumen de Green Points del usuario autenticado: saldo, progreso al 10% de
   * descuento, CO2 y km ahorrados, historial y causas.
   * En Supabase lo calcula la función green_points_summary, que antes acredita
   * las reservas validadas que ya terminaron (igual que sync_user_points en Django).
   */
  async getGreenPointsSummary(): Promise<GreenPointsSummary> {
    if (isSupabaseConfigured() && supabase) {
      const userId = await getCurrentSupabaseUserId();
      if (!userId) throw new Error('Iniciá sesión para ver tus Green Points.');
      const { data, error } = await supabase.rpc('green_points_summary', { p_user_id: userId });
      if (error) throw new Error(error.message);
      return data as GreenPointsSummary;
    }
    return api.get<GreenPointsSummary>('/green-points/');
  },

  /**
   * Totales acumulados que PARKIA destina a las dos causas de Park for Good:
   * Ambiente (árboles nativos) e Inclusión (accesibilidad universal).
   */
  async getCausesSummary(): Promise<CausesSummary> {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('green_points_causes');
      if (error) throw new Error(error.message);
      return data as CausesSummary;
    }
    return api.get<CausesSummary>('/green-points/causes/');
  },
};
