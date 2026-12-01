// Asistente ParkIA con LLM real. La API key de Gemini vive solo en el backend Django:
// el navegador manda la conversación y recibe texto + tarjetas armadas con datos de la base.
import { api } from './api';
import { authService } from './authService';
import { isSupabaseConfigured } from './supabaseClient';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantCard {
  type: 'parking_option';
  label: string | null;
  parking_id: number;
  name: string;
  address: string;
  image_url: string | null;
  rating: number;
  reviews_count: number;
  price_per_hour: number;
  estimated_total: number;
  original_total: number;
  green_points_discount: boolean;
  date: string;
  start_time: string;
  end_time: string;
  duration_hours: number;
  free_spaces: number;
  accessible: boolean;
  eta_min: number | null;
  amenities: string[];
  bookable: boolean;
  reason: string | null;
  note: string | null;
  booking_url: string;
  origin: [number, number] | null;
  destination: [number, number];
}

/** Reserva del usuario que manda Gemini (get_my_reservations), con datos reales de la base. */
export interface AssistantReservationCard {
  type: 'reservation';
  booking_code: string;
  parking_name: string;
  space_code: string | null;
  date: string;
  start_time: string;
  end_time: string;
  vehicle_plate: string;
  total_price: number;
  payment_method: string;
  payment_status: string;
  status: string;
}

export interface AssistantReply {
  reply: string;
  cards: Array<AssistantCard | AssistantReservationCard>;
  suggestions: string[];
  model: string;
  used_location: boolean;
}

export interface AssistantRequest {
  messages: AssistantMessage[];
  location?: { lat: number; lng: number } | null;
  page?: { pathname: string; parking_id?: number | null };
  /** Idioma de la página: Gemini responde en ese idioma. */
  lang?: 'es' | 'en';
}

export const assistantService = {
  /** El asistente con LLM necesita el backend Django y una sesión real (JWT). */
  isAvailable(): boolean {
    return !isSupabaseConfigured() && authService.isAuthenticated();
  },

  chat(payload: AssistantRequest): Promise<AssistantReply> {
    return api.post<AssistantReply>('/assistant/chat/', payload);
  },
};
