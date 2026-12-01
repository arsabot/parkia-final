import { api } from './api';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import type { PublicStats } from '../types';

export const statsService = {
  /** Métricas de alcance para la landing (totales agregados, sin datos personales). */
  async getPublicStats(): Promise<PublicStats> {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('public_stats');
      if (error) throw new Error(error.message);
      return data as PublicStats;
    }
    return api.get<PublicStats>('/stats/public/');
  },
};
