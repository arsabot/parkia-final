import { api } from './api';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { getCurrentSupabaseUserId } from './supabaseService';
import type { Review, ReviewEligibility } from '../types';

const fromSupabaseRow = (r: any): Review => ({
  id: r.id,
  user: r.user_id,
  user_name: r.user ? `${r.user.first_name ?? ''} ${r.user.last_name ?? ''}`.trim() : r.user_name || 'Conductor',
  user_email: '',
  parking: r.parking_id,
  parking_name: r.parking?.name || r.parking_name || '',
  rating: Number(r.rating),
  comment: r.comment || '',
  created_at: r.created_at,
});

/** Nombre para mostrar en público: "Carlos M." */
export const publicReviewerName = (fullName: string): string => {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Conductor PARKIA';
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

export const reviewService = {
  /** Reseñas de un estacionamiento (o las últimas de todos, para el carrusel de la landing). */
  async getReviews(params?: { parking_id?: number | string; limit?: number }): Promise<Review[]> {
    if (isSupabaseConfigured() && supabase) {
      let q = supabase
        .from('reviews')
        .select('id, user_id, parking_id, rating, comment, created_at, user:users(first_name,last_name), parking:parkings(name)')
        .order('created_at', { ascending: false });
      if (params?.parking_id) q = q.eq('parking_id', params.parking_id);
      if (params?.limit) q = q.limit(params.limit);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data || []).map(fromSupabaseRow);
    }
    const res = await api.get<Review[] | { results: Review[] }>('/reviews/', {
      ...(params?.parking_id ? { parking_id: params.parking_id } : {}),
      page_size: params?.limit ?? 100,
    });
    const list = Array.isArray(res) ? res : res.results || [];
    return params?.limit ? list.slice(0, params.limit) : list;
  },

  /** ¿El usuario logueado puede reseñar este estacionamiento? (solo si completó una reserva ahí). */
  async getEligibility(parkingId: number | string): Promise<ReviewEligibility> {
    if (isSupabaseConfigured() && supabase) {
      const userId = await getCurrentSupabaseUserId();
      if (!userId) return { can_review: false, reason: 'Iniciá sesión para dejar tu reseña.', my_review: null };
      const { data, error } = await supabase.rpc('review_eligibility', { p_user_id: userId, p_parking_id: Number(parkingId) });
      if (error) throw new Error(error.message);
      const d = data as { can_review: boolean; reason: string; my_review: any | null };
      return { ...d, my_review: d.my_review ? fromSupabaseRow(d.my_review) : null };
    }
    return api.get<ReviewEligibility>('/reviews/eligibility/', { parking_id: parkingId });
  },

  async createReview(data: { parking: number; rating: number; comment: string }): Promise<Review> {
    if (isSupabaseConfigured() && supabase) {
      const userId = await getCurrentSupabaseUserId();
      if (!userId) throw new Error('Iniciá sesión para dejar tu reseña.');
      const { data: row, error } = await supabase.rpc('create_review', {
        p_user_id: userId,
        p_parking_id: data.parking,
        p_rating: data.rating,
        p_comment: data.comment,
      });
      if (error) throw new Error(error.message);
      return fromSupabaseRow(row);
    }
    return api.post<Review>('/reviews/', data);
  },

  async updateReview(id: number, data: { rating: number; comment: string }): Promise<Review> {
    if (isSupabaseConfigured() && supabase) {
      const userId = await getCurrentSupabaseUserId();
      if (!userId) throw new Error('Iniciá sesión para editar tu reseña.');
      const { data: row, error } = await supabase.rpc('update_review', {
        p_user_id: userId,
        p_review_id: id,
        p_rating: data.rating,
        p_comment: data.comment,
      });
      if (error) throw new Error(error.message);
      return fromSupabaseRow(row);
    }
    return api.patch<Review>(`/reviews/${id}/`, data);
  },
};
