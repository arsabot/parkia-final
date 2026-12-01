// Datos del negocio para el chat de ParkIA (dueños de garaje y Super Admin).
// Django: GET /api/assistant/summary/ (el servidor filtra por dueño).
// Supabase: el mismo cálculo con las tablas. Supabase no tiene sesión del lado del servidor en esta app,
// así que el filtro por dueño se hace acá, con el usuario de la sesión.
import { api } from './api';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { getCurrentSupabaseUserId } from './supabaseService';

export interface BusinessReservation {
  booking_code: string;
  parking_name: string;
  space_code: string | null;
  date: string;
  start_time: string;
  end_time: string;
  vehicle_plate: string;
  status: string;
  total_price: number;
}

export interface BusinessSummary {
  scope: 'owner' | 'admin';
  now: string;
  commission_percent: number;
  parkings: Array<{ id: number; name: string; is_active: boolean; total_spaces: number; occupied: number; reserved: number; available: number }>;
  occupancy: { total_spaces: number; in_use: number; rate: number };
  today: { date: string; total: number; pending: number; confirmed: number; completed: number; cancelled: number };
  totals: { reservations: number; completed: number; cancelled: number };
  revenue: { gross: number; commission: number; owner_payout: number; today_gross: number; today_commission: number; today_owner_payout: number };
  upcoming: BusinessReservation[];
  cancelled: BusinessReservation[];
}

const COMMISSION = 0.2; // PARKIA 20% / dueño 80%
const hhmm = (t: string) => (t || '').slice(0, 5);
const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function supabaseSummary(owner: boolean): Promise<BusinessSummary> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const me = await getCurrentSupabaseUserId();

  let pq = supabase.from('parkings').select('id, name, is_active, owner_id').order('name');
  if (owner) pq = pq.eq('owner_id', me ?? -1);
  const { data: parkings, error: pe } = await pq;
  if (pe) throw new Error(pe.message);
  const ids = (parkings || []).map((p) => p.id as number);
  const safeIds = ids.length ? ids : [-1];

  const [{ data: spaces, error: se }, { data: res, error: re }] = await Promise.all([
    supabase.from('parking_spaces').select('id, parking_id, status').in('parking_id', safeIds),
    supabase
      .from('reservations')
      .select('booking_code, parking_id, date, start_time, end_time, vehicle_plate, status, total_price, check_in_time, updated_at, parking:parkings(name), space:parking_spaces(code)')
      .in('parking_id', safeIds),
  ]);
  if (se) throw new Error(se.message);
  if (re) throw new Error(re.message);

  const now = new Date();
  const today = localDate(now);
  const nowT = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const all = res || [];
  const sp = spaces || [];
  const lite = (r: any): BusinessReservation => ({
    booking_code: r.booking_code,
    parking_name: r.parking?.name ?? '',
    space_code: r.space?.code ?? null,
    date: r.date,
    start_time: hhmm(r.start_time),
    end_time: hhmm(r.end_time),
    vehicle_plate: r.vehicle_plate,
    status: r.status,
    total_price: Number(r.total_price),
  });
  const count = (list: any[], st: string) => list.filter((r) => r.status === st).length;
  const sum = (list: any[]) => list.reduce((a, r) => a + Number(r.total_price), 0);
  const revenue = all.filter((r) => r.status === 'confirmed' || r.status === 'completed');
  const todayList = all.filter((r) => r.date === today);
  const todayRevenue = revenue.filter((r) => r.date === today);
  const inUse = sp.filter((s) => s.status === 'occupied' || s.status === 'reserved').length;
  const gross = sum(revenue);
  const todayGross = sum(todayRevenue);

  return {
    scope: owner ? 'owner' : 'admin',
    now: `${today} ${nowT}`,
    commission_percent: COMMISSION * 100,
    parkings: (parkings || []).map((p) => {
      const mine = sp.filter((s) => s.parking_id === p.id);
      return {
        id: p.id,
        name: p.name,
        is_active: p.is_active,
        total_spaces: mine.length,
        occupied: mine.filter((s) => s.status === 'occupied').length,
        reserved: mine.filter((s) => s.status === 'reserved').length,
        available: mine.filter((s) => s.status === 'available').length,
      };
    }),
    occupancy: { total_spaces: sp.length, in_use: inUse, rate: sp.length ? Math.round((inUse * 1000) / sp.length) / 10 : 0 },
    today: {
      date: today,
      total: todayList.length,
      pending: count(todayList, 'pending'),
      confirmed: count(todayList, 'confirmed'),
      completed: count(todayList, 'completed'),
      cancelled: count(todayList, 'cancelled'),
    },
    totals: { reservations: all.length, completed: count(all, 'completed'), cancelled: count(all, 'cancelled') },
    revenue: {
      gross,
      commission: Math.round(gross * COMMISSION),
      owner_payout: Math.round(gross * (1 - COMMISSION)),
      today_gross: todayGross,
      today_commission: Math.round(todayGross * COMMISSION),
      today_owner_payout: Math.round(todayGross * (1 - COMMISSION)),
    },
    upcoming: all
      .filter((r) => (r.status === 'pending' || r.status === 'confirmed') && !r.check_in_time && (r.date > today || (r.date === today && hhmm(r.end_time) >= nowT)))
      .sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`))
      .slice(0, 5)
      .map(lite),
    cancelled: all
      .filter((r) => r.status === 'cancelled')
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
      .slice(0, 5)
      .map(lite),
  };
}

export const businessSummaryService = {
  /** `owner`: el usuario es dueño de garaje (solo sus garajes). */
  get(owner: boolean): Promise<BusinessSummary> {
    if (isSupabaseConfigured()) return supabaseSummary(owner);
    return api.get<BusinessSummary>('/assistant/summary/');
  },
};
