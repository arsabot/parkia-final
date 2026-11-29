import { api } from './api';
import { GreenPointsSummary, CausesSummary } from '../types';
import { isSupabaseConfigured } from './supabaseClient';
import { supabaseGreenPoints } from './supabaseService';

export const greenPointsService = {
  /**
   * Obtiene el resumen de Green Points del usuario autenticado:
   * saldo, progreso al 10% de descuento, CO2 y km ahorrados, historial y causas.
   */
  async getGreenPointsSummary(): Promise<GreenPointsSummary> {
    if (isSupabaseConfigured()) {
      return supabaseGreenPoints.getGreenPointsSummary();
    }
    return api.get<GreenPointsSummary>('/green-points/');
  },

  /**
   * Obtiene los totales acumulados destinados por Parkia a las dos causas:
   * Ambiente (árboles nativos) e Inclusión (accesibilidad universal).
   */
  async getCausesSummary(): Promise<CausesSummary> {
    if (isSupabaseConfigured()) {
      return supabaseGreenPoints.getCausesSummary();
    }
    return api.get<CausesSummary>('/green-points/causes/');
  },
};
