export type UserRole = 'driver' | 'admin' | 'owner';

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: UserRole;
  roles?: string[];
  phone?: string;
  avatar_url?: string;
  cud_number?: string;
  cud_verified?: boolean;
  cud_expiration?: string;
  created_at: string;
}

export type SpaceStatus = 'available' | 'locked' | 'occupied' | 'reserved' | 'maintenance';
export type SpaceType = 'standard' | 'disabled' | 'ev' | 'large' | 'moto' | 'bike';

/** Tipo de vehículo: auto, camioneta/SUV, eléctrico, moto o bicicleta. */
export type VehicleType = 'car' | 'suv' | 'ev' | 'moto' | 'bike';

/** Vehículo guardado en "Mis vehículos". La patente es obligatoria salvo para bicicleta. */
export interface Vehicle {
  id: number;
  vehicle_type: VehicleType;
  model: string;
  plate: string;
  is_default: boolean;
  created_at?: string;
}

export interface SpaceLock {
  id: number;
  space_id: number;
  parking_id: number;
  user_id?: number | null;
  session_id: string;
  date: string;
  start_time: string;
  end_time: string;
  status: 'active' | 'expired' | 'released' | 'converted';
  locked_at: string;
  expires_at: string;
  ttl_seconds?: number;
}

export interface LockAcquireResult {
  success: boolean;
  lock_id?: number;
  space_id?: number;
  space_code?: string;
  expires_at?: string;
  ttl_seconds?: number;
  is_renewed?: boolean;
  code?: string;
  message: string;
}

export interface ParkingSpace {
  id: number;
  parking: number;
  code: string;
  floor: string;
  space_type: SpaceType;
  space_type_display: string;
  status: SpaceStatus;
  status_display: string;
  created_at: string;
}

export interface Parking {
  id: number;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  description: string;
  phone: string;
  owner_id?: number | null;
  owner_email?: string | null;
  owner_name?: string | null;
  price_per_hour: number;
  price_per_day?: number;
  /** Precio por hora para moto y bici (si falta, se usa price_per_hour). */
  price_per_hour_moto?: number | null;
  price_per_hour_bike?: number | null;
  opening_time: string;
  closing_time: string;
  is_24_hours: boolean;
  capacity: number;
  rating: number;
  reviews_count: number;
  is_active: boolean;
  is_covered: boolean;
  has_security: boolean;
  has_ev_charging: boolean;
  has_disabled_access: boolean;
  has_car_wash: boolean;
  has_valet: boolean;
  image_url: string;
  gallery?: string[];
  available_spaces: number;
  total_spaces: number;
  available_moto_spaces?: number;
  available_bike_spaces?: number;
  occupancy_rate: number;
  is_favorite: boolean;
  distance_km?: number;
  spaces?: ParkingSpace[];
}

export type ReservationStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface Reservation {
  id: number;
  booking_code: string;
  user: number;
  user_name: string;
  user_email: string;
  parking: number;
  parking_name: string;
  parking_address: string;
  parking_city: string;
  parking_phone: string;
  parking_image_url: string;
  parking_latitude: number;
  parking_longitude: number;
  space?: number;
  space_code: string;
  space_floor: string;
  vehicle_type?: VehicleType;
  vehicle_plate: string;
  vehicle_model?: string;
  date: string;
  start_time: string;
  end_time: string;
  total_hours: number;
  total_price: number;
  status: ReservationStatus;
  status_display: string;
  cancellation_reason?: string;
  check_in_time?: string;
  check_out_time?: string;
  payment_status?: 'pending' | 'paid' | 'refunded';
  payment_method?: string;
  staff_notes?: string;
  created_at: string;
  updated_at: string;
  green_points_discount?: GreenPointsDiscountInfo | null;
  has_check_in?: boolean;
  green_points_earned?: number;
}

export interface Review {
  id: number;
  user: number;
  user_name: string;
  user_email?: string;
  parking: number;
  parking_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface SearchFilters {
  search?: string;
  max_price?: number;
  max_distance?: number;
  is_covered?: boolean;
  has_security?: boolean;
  has_ev_charging?: boolean;
  has_disabled_access?: boolean;
  is_24_hours?: boolean;
  /** Solo los que tienen plazas para moto o bici. */
  vehicle_type?: 'moto' | 'bike';
  sort_by?: 'recommended' | 'closest' | 'price_asc' | 'price_desc' | 'rating_desc';
  lat?: number;
  lng?: number;
}

export interface AdminKPIs {
  total_reservations: number;
  today_reservations: number;
  active_parkings: number;
  total_parkings: number;
  total_spaces: number;
  occupied_spaces: number;
  occupancy_rate: number;
  total_revenue: number;
  today_revenue: number;
  commission_rate_percentage?: number;
  platform_commission?: number;
  owner_net_revenue?: number;
  today_platform_commission?: number;
  today_owner_net_revenue?: number;
}

export interface AdminDashboardData {
  kpis: AdminKPIs;
  charts: {
    reservations_by_day: Array<{
      date: string;
      day_name: string;
      label: string;
      reservations: number;
      revenue: number;
    }>;
    occupancy_by_hour: Array<{
      hour: string;
      occupancy: number;
      demand: string;
    }>;
    top_parkings: Array<{
      id: number;
      name: string;
      revenue: number;
      reservations_count: number;
      rating: number;
      occupancy_rate: number;
    }>;
    status_distribution: Array<{
      name: string;
      value: number;
      color: string;
    }>;
  };
  recent_reservations: Reservation[];
}

export interface AuthResponse {
  message: string;
  user: User;
  tokens: {
    access: string;
    refresh: string;
  };
}

export interface GreenPointsDiscountInfo {
  points_redeemed: number;
  original_price: number;
  discount_amount: number;
  discount_percent: number;
  final_price: number;
}

export interface GreenPointsAvailabilityInfo {
  eligible: boolean;
  user_balance: number;
  threshold: number;
  discount_percent: number;
  original_price: number;
  discount_amount: number;
  final_price: number;
}

export interface GreenPointsTransaction {
  id: number;
  points: number;
  transaction_type: 'earned' | 'redeemed' | 'refunded' | 'restored' | 'adjustment';
  transaction_type_display: string;
  description: string;
  booking_code?: string | null;
  parking_name?: string | null;
  created_at: string;
}

export interface GreenPointsCause {
  id: string;
  name: string;
  ong_options: string[];
  tagline: string;
  description: string;
  total_donated: number;
  share_percent: number;
}

export interface CausesSummary {
  total_donated_environment: number;
  total_donated_inclusion: number;
  parkia_commission_percent: number;
  cause_share_percent: number;
  causes: GreenPointsCause[];
}

export interface GreenPointsSummary {
  balance: number;
  points_to_next_discount: number;
  has_discount_available: boolean;
  discount_percent: number;
  redemption_threshold: number;
  km_saved: number;
  co2_saved_kg: number;
  /** Litros de nafta evitados. Puede faltar si el backend no se actualizó. */
  fuel_saved_l?: number;
  completed_direct_trips: number;
  history: GreenPointsTransaction[];
  causes: CausesSummary;
}


export interface PublicStats {
  registered_users: number;
  users_with_completed_reservation: number;
  percent_users_with_reservation: number;
  completed_reservations: number;
  parkings: number;
  /** Plazas de los estacionamientos activos (puede faltar si el backend no se actualizó). */
  spaces?: number;
  km_avoided: number;
  co2_avoided_kg: number;
  km_per_reservation: number;
  co2_kg_per_reservation: number;
  /** Litros de nafta evitados (0,5 L por reserva completada). Puede faltar si el backend no se actualizó. */
  fuel_avoided_l?: number;
  fuel_l_per_reservation?: number;
}

export interface ReviewEligibility {
  can_review: boolean;
  reason: string;
  my_review: Review | null;
}
