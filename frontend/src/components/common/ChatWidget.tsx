import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import type { Parking } from '../../types';
import { parkingService } from '../../services/parkingService';
import { reservationService } from '../../services/reservationService';
import { createClaim, getClaim, listClaims } from '../../services/chatbotApi';
import {
  aiRecommendationService,
  RecommendationPriority,
} from '../../services/aiRecommendationService';
import { assistantService } from '../../services/assistantService';
import type { AssistantCard, AssistantMessage, AssistantReservationCard } from '../../services/assistantService';
import { businessSummaryService, type BusinessReservation, type BusinessSummary } from '../../services/businessSummaryService';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { refreshGreenPoints } from '../../hooks/useGreenPoints';
import { faqById } from '../../data/faqs';
import { POPULAR_PLACES } from '../../data/places';
import { AMENITIES, applyMatching, prefsToSearch, resolvePlace, type MatchPrefs } from '../../utils/matching';
import logo from '../../assets/landing/parkia-icono.png';
import './chatWidget.css';

type Msg = { id: number; from: 'bot' | 'user' | 'typing'; text: string };
type Step = 'cat' | 'res' | 'desc' | 'cont' | 'conf';
type Flow = { step: Step; cat?: string; res?: string; desc?: string; cont?: string };

const MATCH = '✨ Encontrá tu lugar ideal';
const GP_MENU = '🌱 Green Points y Park for Good';
const LAST_RES = '¿Cuál fue mi última reserva?';
const TODAY_RES = '¿Tengo reservas hoy?';
// Menú del conductor (y de quien no inició sesión).
const MAIN = [
  '🎯 Recomendame un estacionamiento',
  MATCH,
  LAST_RES,
  GP_MENU,
  'Cómo reservar',
  'Problemas con un pago',
  'Presentar un reclamo',
  'Ver mi reclamo',
  'Preguntas frecuentes',
  'Hablar con una persona',
];

// Menús del dueño de garaje y del Super Admin: solo datos de su negocio.
const OWNER_MENU = ['¿Cuántas reservas tengo hoy?', 'Ocupación actual de mi garaje', 'Ingresos y lo que me liquidan', 'Próximos ingresos', 'Cómo sumo otro estacionamiento'];
const ADMIN_MENU = ['Resumen del día', 'Reservas totales y ocupación', 'Ingresos y comisión de PARKIA', 'Garajes activos', 'Últimas reservas canceladas'];
const CONTACT_MAIL = 'equipoparkia@gmail.com';

const FAQS: string[] = [
  '¿Cómo buscar y reservar un lugar?',
  '¿Cómo pagar con Mercado Pago?',
  '¿Cómo ingreso con el código QR?',
  '¿Qué pasa si llego antes o después?',
  '¿Cómo cancelar y pedir reembolso?',
  '¿Hay cocheras con carga eléctrica o techadas?',
  '¿Cómo registro mi estacionamiento en PARKIA?',
  'Ver garages y tarifas',
  '¿Cómo hablo con soporte humano?',
];
// Green Points: preguntas básicas (respuestas de data/faqs.ts) y personalizadas (datos del usuario).
const GP_BASIC_IDS = ['que-son-green-points', 'como-consigo-puntos', 'cuanto-descuento', 'que-es-park-for-good', 'como-se-valida', 'cuando-se-acreditan', 'descuento-automatico', 'calculo-co2'];
const GP_PERSONAL = ['¿Cuántos puntos tengo?', '¿Cuántos puntos me faltan?', '¿Ya recibí mi descuento?', '¿Qué reservas me generaron puntos?'];
type GpKind = 'saldo' | 'faltan' | 'descuento' | 'reservas';
// Matching guiado dentro del chat (las mismas preguntas que el asistente de la búsqueda).
type MatchStep = 'dest' | 'price' | 'dist' | number | 'done';
type MatchFlow = { step: MatchStep; prefs: MatchPrefs };
const MATCH_PRICE = ['Hasta $3.500', 'Hasta $4.000', 'Hasta $4.500', 'Hasta $5.000', 'Sin límite'];
const MATCH_DIST = ['A menos de 500 m', 'Hasta 1 km', 'Hasta 2 km', 'Hasta 5 km', 'Sin límite'];
const MATCH_YESNO = ['Sí, lo necesito', 'No me importa', 'Cancelar'];
const MATCH_MY_LOC = '📍 Mi ubicación';
const MATCH_ALL = 'Ver todos en el mapa';
const PAGO = ['Cobro duplicado', 'Pago rechazado', 'No recibí el comprobante', 'Reembolso', 'Menú'];
const CATS = ['Pago', 'Reserva', 'Garage o servicio', 'App o web', 'Otro', 'Cancelar'];
const STATES = ['Recibido', 'En revisión', 'Resuelto'];

const RECOM_CHIPS = [
  '🎯 Mejor opción (IA)',
  '💰 Más económico',
  '🛡️ Techado y seguro',
  '⚡ Con carga EV',
  '♿ Accesible CUD',
  '⭐ Mejor valorado',
  'Menú',
];

// Tu API pagina las listas ({ results: [...] }) en algunos casos: esto soporta ambos formatos.
const asList = <T,>(r: T[] | { results?: T[] }): T[] => (Array.isArray(r) ? r : (r.results ?? []));

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const money = (n: number) => '$' + n.toLocaleString('es-AR');

// ---- Asistente con LLM (backend Django + Gemini) ----

const USE_LOCATION = '📍 Usar mi ubicación';
const AI_HISTORY = 12;
const LOCATION_WAIT_MS = 8000;

// Los chips de recomendación se mandan al LLM como pedidos en lenguaje natural.
const AI_CHIP_PROMPTS: Record<string, string> = {
  '🎯 Recomendame un estacionamiento': 'Recomendame el mejor estacionamiento para mí ahora.',
  'Recomendame un estacionamiento': 'Recomendame el mejor estacionamiento para mí ahora.',
  '🎯 Mejor opción (IA)': 'Recomendame el mejor estacionamiento para mí ahora.',
  '💰 Más económico': 'Quiero la opción más económica cerca.',
  '🛡️ Techado y seguro': 'Quiero un estacionamiento techado y con seguridad.',
  '⚡ Con carga EV': 'Necesito un estacionamiento con carga para auto eléctrico.',
  '♿ Accesible CUD': 'Necesito una plaza accesible.',
  '⭐ Mejor valorado': 'Quiero el estacionamiento mejor valorado cerca.',
};

// Consultas que siguen resolviéndose con el flujo local (menú, reclamos, soporte).
const LOCAL_INTENT = /^(menu|inicio)|rc-?\s?\d{4}|reclamo|queja|denuncia|preguntas frecuentes|^faq|persona|humano|asesor/;

const shortDate = (iso: string) => {
  const today = new Date();
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (iso === fmt(today)) return 'Hoy';
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (iso === fmt(tomorrow)) return 'Mañana';
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
};

/** Texto del LLM a HTML seguro: se escapa todo y solo se interpretan **negrita**, saltos de línea y viñetas. */
const aiText = (s: string) => {
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) out.push(`<ul class="ai-list">${list.join('')}</ul>`);
    list = [];
  };
  for (const raw of esc(s).split('\n')) {
    const line = raw.trim().replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    if (!line) {
      flush();
      continue;
    }
    const item = line.match(/^[-•*]\s+(.*)$/);
    if (item) list.push(`<li>${item[1]}</li>`);
    else {
      flush();
      out.push(`<p>${line}</p>`);
    }
  }
  flush();
  return out.join('');
};

/** Tarjeta armada por el servidor con datos de la base (precio, lugares, horario). */
const aiCard = (c: AssistantCard, first: boolean) => {
  const total = money(Number(c.estimated_total));
  const before =
    c.green_points_discount && Number(c.original_total) > Number(c.estimated_total)
      ? ` <s class="ai-old">${money(Number(c.original_total))}</s>`
      : '';
  const eta = c.eta_min != null ? ` · 🚗 ~${Number(c.eta_min)} min` : '';
  const free = Number(c.free_spaces);
  const maps =
    'https://www.google.com/maps/dir/?api=1' +
    (c.origin ? `&origin=${Number(c.origin[0])},${Number(c.origin[1])}` : '') +
    `&destination=${Number(c.destination[0])},${Number(c.destination[1])}&travelmode=driving`;
  const canBook = c.bookable && typeof c.booking_url === 'string' && c.booking_url.startsWith('/parking/');
  return `
    <div class="${first ? 'ai-recom-card' : 'ai-alt-card'}">
      ${c.label ? `<div class="ai-badge">${esc(c.label)}</div>` : ''}
      <div class="row" style="margin-top:6px">
        <b>${esc(c.name)}</b>
        <b class="ai-price">${total}${before}</b>
      </div>
      <span class="ai-meta">${esc(c.address)} · ${c.reviews_count ? `⭐ ${Number(c.rating)}` : 'Sin reseñas aún'}${eta}</span>
      <span class="ai-meta">${esc(shortDate(c.date))} · ${esc(c.start_time)} a ${esc(c.end_time)} · ${free} ${free === 1 ? 'lugar libre' : 'lugares libres'}${c.accessible ? ' · ♿ plaza accesible' : ''}</span>
      ${c.amenities?.length ? `<div class="ai-tags">${c.amenities.slice(0, 5).map((a) => `<span class="ai-tag">${esc(a)}</span>`).join('')}</div>` : ''}
      ${c.note ? `<div class="ai-warn">${esc(c.note)}</div>` : ''}
      ${!c.bookable && c.reason ? `<div class="ai-warn">${esc(c.reason)}</div>` : ''}
      <div class="ai-actions">
        ${canBook ? `<button type="button" class="pk-card-btn primary" data-nav="${esc(c.booking_url)}">Reservar con estos datos →</button>` : ''}
        <a class="pk-card-btn secondary" href="${esc(maps)}" target="_blank" rel="noopener noreferrer">Cómo llegar 📍</a>
      </div>
    </div>`;
};

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pendiente', cls: 'st-pending' },
  confirmed: { label: 'Confirmada', cls: 'st-ok' },
  completed: { label: 'Finalizada', cls: 'st-done' },
  cancelled: { label: 'Cancelada', cls: 'st-cancel' },
};
const statusTag = (s: string) => {
  const st = STATUS[s] ?? { label: s, cls: 'st-done' };
  return `<span class="st ${st.cls}">${esc(st.label)}</span>`;
};
const hhmm = (t: string) => (t || '').slice(0, 5);

/** Tarjetita de una reserva del conductor (datos reales: Mis reservas o la base vía Gemini). */
const reservationCard = (r: {
  booking_code: string; parking_name: string; space_code?: string | null; date: string; start_time: string; end_time: string;
  vehicle_plate: string; total_price: number | string; payment_method?: string; status: string;
}) => `
  <div class="res-card">
    <div class="row"><b>${esc(shortDate(r.date))} · ${esc(hhmm(r.start_time))} a ${esc(hhmm(r.end_time))}</b>${statusTag(r.status)}</div>
    <dl>
      <dt>Estacionamiento</dt><dd>${esc(r.parking_name)}${r.space_code ? ` · Plaza ${esc(r.space_code)}` : ''}</dd>
      <dt>Código</dt><dd class="mono">${esc(r.booking_code)}</dd>
      <dt>Patente</dt><dd class="mono">${esc(r.vehicle_plate || '—')}</dd>
      <dt>Total</dt><dd>${money(Number(r.total_price))}${r.payment_method ? ` · ${esc(r.payment_method)}` : ''}</dd>
    </dl>
    <button type="button" class="pk-card-btn primary sm" data-nav="/my-reservations">Ver reserva →</button>
  </div>`;

/** Reserva de un garaje (vista del dueño o del Super Admin). */
const bizResCard = (r: BusinessReservation) => `
  <div class="card"><div class="row"><b>${esc(shortDate(r.date))} · ${esc(r.start_time)} a ${esc(r.end_time)}</b>${statusTag(r.status)}</div>
  <span>${esc(r.parking_name)}${r.space_code ? ` · Plaza ${esc(r.space_code)}` : ''} · ${esc(r.vehicle_plate || 'Sin patente')} · <span class="mono">${esc(r.booking_code)}</span></span></div>`;

const occBar = (pct: number) => {
  const c = pct >= 90 ? '#e5484d' : pct >= 70 ? '#f5a524' : '#36c9a0';
  return `<div class="bar"><i style="width:${Math.min(100, pct)}%;background:${c}"></i></div>`;
};
const num = (n: number) => n.toLocaleString('es-AR');

export function ChatWidget() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, isOwner, isSuperAdmin } = useAuth();
  // Opciones según el rol: conductor (o visitante), dueño de garaje o Super Admin.
  const role: 'driver' | 'owner' | 'admin' = isSuperAdmin ? 'admin' : isOwner ? 'owner' : 'driver';
  const menu = role === 'admin' ? ADMIN_MENU : role === 'owner' ? OWNER_MENU : MAIN;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [chips, setChips] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [tip, setTip] = useState(false);
  const [seen, setSeen] = useState(false);
  const flow = useRef<Flow | null>(null);
  const waiting = useRef(false);
  const started = useRef(false);
  const uid = useRef(0);
  const gen = useRef(0);
  const prevUser = useRef<number | null>(user?.id ?? null);
  const listRef = useRef<HTMLDivElement>(null);
  // Asistente con LLM: historial corto, ubicación y si el backend lo tiene apagado (sin API key).
  const aiHistory = useRef<AssistantMessage[]>([]);
  const aiOff = useRef(false);
  const aiNotice = useRef(false);
  const loc = useRef<{ lat: number; lng: number } | null>(null);
  const locAsked = useRef(false);

  const userMail = user?.email;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, open]);

  // Al cerrar sesión (o entrar con otro usuario) se borra toda la conversación.
  useEffect(() => {
    const cur = user?.id ?? null;
    if (prevUser.current !== null && prevUser.current !== cur) {
      gen.current += 1;
      flow.current = null;
      waiting.current = false;
      started.current = false;
      aiHistory.current = [];
      setMsgs([]);
      setChips([]);
      setText('');
      setOpen(false);
    }
    prevUser.current = cur;
  }, [user?.id]);

  // Globito que aparece a los 4 segundos si todavía no se abrió el chat. Se va solo a los 9 segundos
  // para no tapar botones, y si se cierra con la X no vuelve a aparecer en esta sesión.
  useEffect(() => {
    if (seen || sessionStorage.getItem('parkia_tip_closed')) return;
    const show = window.setTimeout(() => setTip(true), 4000);
    const hide = window.setTimeout(() => setTip(false), 13000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [seen]);

  // Otras pantallas (Centro de ayuda, FAQ) abren el chat con el evento "parkia:open-chat".
  const api = useRef<{ open: () => void; send: (v: string) => void } | null>(null);
  useEffect(() => {
    const onOpen = (e: Event) => {
      const prompt = (e as CustomEvent<{ prompt?: string }>).detail?.prompt;
      api.current?.open();
      if (prompt) window.setTimeout(() => api.current?.send(prompt), 750);
    };
    window.addEventListener('parkia:open-chat', onOpen);
    return () => window.removeEventListener('parkia:open-chat', onOpen);
  }, []);
  const matchFlow = useRef<MatchFlow | null>(null);
  const lastMatch = useRef<MatchPrefs | null>(null);

  const bot = (html: string, c: string[] = menu) => {
    const id = ++uid.current;
    const g = gen.current;
    setChips([]);
    setMsgs((m) => [...m, { id, from: 'typing', text: '' }]);
    window.setTimeout(() => {
      if (g !== gen.current) return;
      setMsgs((m) => m.map((x) => (x.id === id ? { ...x, from: 'bot', text: html } : x)));
      setChips(c);
    }, 600);
  };

  const aiReady = () => !aiOff.current && assistantService.isAvailable();

  /** Pide la ubicación una sola vez. Si el usuario no responde el permiso, sigue sin ella. */
  const getLocation = (force = false): Promise<{ lat: number; lng: number } | null> =>
    new Promise((resolve) => {
      if (loc.current) return resolve(loc.current);
      if ((locAsked.current && !force) || !navigator.geolocation) return resolve(null);
      locAsked.current = true;
      const timer = window.setTimeout(() => resolve(null), LOCATION_WAIT_MS);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          loc.current = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          window.clearTimeout(timer);
          resolve(loc.current);
        },
        () => {
          window.clearTimeout(timer);
          resolve(null);
        },
        { timeout: 6000, maximumAge: 120000 },
      );
    });

  const shareLocation = async () => {
    setChips([]);
    const l = await getLocation(true);
    if (l) bot('¡Listo! Voy a usar tu ubicación para calcular cuánto tardás en llegar a cada garage.', ['🎯 Recomendame un estacionamiento', 'Menú']);
    else bot('No pude acceder a tu ubicación. Activá el permiso en el navegador o decime a qué barrio vas.', ['🎯 Recomendame un estacionamiento', 'Menú']);
  };

  /** Manda la consulta al asistente con LLM. Si no está disponible, sigue con el asistente por reglas. */
  const askAI = async (raw: string) => {
    setChips([]);
    const g = gen.current;
    const id = ++uid.current;
    setMsgs((m) => [...m, { id, from: 'typing', text: '' }]);

    const location = await getLocation();
    const parkingMatch = pathname.match(/^\/parking\/(\d+)/);
    const history: AssistantMessage[] = [...aiHistory.current, { role: 'user' as const, text: raw }].slice(-AI_HISTORY);

    try {
      const res = await assistantService.chat({
        messages: history,
        location,
        page: { pathname, parking_id: parkingMatch ? Number(parkingMatch[1]) : null },
      });
      if (g !== gen.current) return;
      aiHistory.current = [...history, { role: 'assistant' as const, text: res.reply }].slice(-AI_HISTORY);
      const html =
        `<div class="ai-header-pill"><span>🤖 ParkIA · IA</span><span class="ai-ctx-note">${res.used_location ? '📍 Con tu ubicación' : 'Sin ubicación'}</span></div>` +
        `<div class="ai-text">${aiText(res.reply)}</div>` +
        res.cards
          .map((c, i) => ((c as AssistantReservationCard).type === 'reservation' ? reservationCard(c as AssistantReservationCard) : aiCard(c as AssistantCard, i === 0)))
          .join('');
      setMsgs((m) => m.map((x) => (x.id === id ? { ...x, from: 'bot', text: html } : x)));
      const chips = [...res.suggestions];
      if (!res.used_location && !chips.includes(USE_LOCATION)) chips.splice(Math.max(0, chips.length - 1), 0, USE_LOCATION);
      setChips(chips);
    } catch (err) {
      if (g !== gen.current) return;
      setMsgs((m) => m.filter((x) => x.id !== id));
      const status = (err as { status?: number }).status;
      if (status === 401 || !authService.isAuthenticated()) return expired();
      if (status === 429) {
        return bot('Llegaste al límite de consultas al asistente por esta hora. Probá más tarde o usá las opciones del menú.');
      }
      // 503 (sin API key), 502 (error de Gemini) o sin conexión: se sigue con el asistente por reglas.
      if (status === 503) aiOff.current = true;
      if (!aiNotice.current) {
        aiNotice.current = true;
        setMsgs((m) => [...m, { id: ++uid.current, from: 'bot', text: '<span class="ai-meta">El asistente con IA no está disponible ahora: te respondo con el modo básico.</span>' }]);
      }
      intent(raw);
    }
  };

  /**
   * Sección de recomendación inteligente con IA y personalización para el conductor
   */
  const recommendParking = async (priority: RecommendationPriority = 'smart', userQuery?: string) => {
    setChips([]);
    const g = gen.current;

    // 1. Extraer contexto de la página
    const searchParams = new URLSearchParams(window.location.search);
    const q = searchParams.get('q') || undefined;
    const latStr = searchParams.get('lat');
    const lngStr = searchParams.get('lng');
    const lat = latStr ? parseFloat(latStr) : undefined;
    const lng = lngStr ? parseFloat(lngStr) : undefined;

    let currentParkingId: number | undefined = undefined;
    if (pathname.startsWith('/parking/')) {
      const parts = pathname.split('/');
      const idNum = parseInt(parts[2], 10);
      if (!isNaN(idNum)) {
        currentParkingId = idNum;
      }
    }

    // 2. Extraer contexto del conductor
    const hasDisabledPermit = Boolean(
      user?.roles?.includes('disabled') || user?.cud_verified || user?.cud_number
    );

    let favIds: number[] = [];
    try {
      const favs = await parkingService.getFavorites();
      favIds = (Array.isArray(favs) ? favs : []).map((f: any) => f.parking?.id || f.id);
    } catch {
      // modo offline / sin sesión
    }

    let recentBookings: Array<{ parkingId?: number; parkingName?: string }> = [];
    try {
      const res = asList(await reservationService.getReservations()).slice(0, 3);
      recentBookings = res.map((r: any) => ({
        parkingId: r.parking,
        parkingName: r.parking_name,
      }));
    } catch {
      // ignore
    }

    try {
      const result = await aiRecommendationService.getRecommendation({
        driver: {
          id: user?.id,
          name: user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : undefined,
          email: user?.email,
          role: user?.role,
          hasDisabledPermit,
          cudNumber: user?.cud_number,
          favorites: favIds,
          recentBookings,
        },
        pageContext: {
          pathname,
          searchQuery: q,
          currentParkingId,
          lat,
          lng,
        },
        priority,
        userQuery,
      });

      if (g !== gen.current) return;

      const p = result.primary.parking;
      const total = p.total_spaces || p.capacity || 20;
      const avail = p.available_spaces ?? 5;
      const pct = total > 0 ? Math.round((avail / total) * 100) : 50;
      const c = avail === 0 ? '#e5484d' : pct < 20 ? '#f5a524' : '#36c9a0';

      let html = `
        <div class="ai-header-pill">
          <span>🤖 ParkIA · Asistente IA</span>
          <span class="ai-ctx-note">${esc(result.contextNote)}</span>
        </div>
        <div class="ai-text">${result.aiExplanation}</div>
        <div class="ai-recom-card">
          <div class="ai-badge">${esc(result.primary.badge)}</div>
          <div class="row" style="margin-top:6px">
            <b>${esc(p.name)}</b>
            <b class="ai-price">${money(Number(p.price_per_hour))}/h</b>
          </div>
          <span class="ai-meta">${esc(p.address)} · ${p.reviews_count ? `⭐ ${p.rating} (${p.reviews_count} reseñas)` : 'Sin reseñas aún'}</span>
          <div class="bar" style="margin: 8px 0 4px">
            <i style="width:${pct}%;background:${c}"></i>
          </div>
          <div class="ai-avail">
            <span>${avail} de ${total} lugares libres</span>
            <span style="color:${c};font-weight:700">${pct}% disponible</span>
          </div>
          <div class="ai-tags">
            ${result.primary.highlights.map((h) => `<span class="ai-tag">${esc(h)}</span>`).join('')}
          </div>
          <ul class="ai-reasons">
            ${result.primary.reasons.map((r) => `<li>${r}</li>`).join('')}
          </ul>
          <div class="ai-actions">
            <button type="button" class="pk-card-btn primary" data-nav="/parking/${p.id}">
              Ver cochera y reservar →
            </button>
            <button type="button" class="pk-card-btn secondary" data-nav="/search?q=${encodeURIComponent(p.name)}">
              Ver en mapa 📍
            </button>
          </div>
        </div>
      `;

      if (result.alternative) {
        const altP = result.alternative.parking;
        html += `
          <div class="ai-alt-card">
            <div class="row">
              <b>Alternativa: ${esc(altP.name)}</b>
              <b>${money(Number(altP.price_per_hour))}/h</b>
            </div>
            <span class="ai-meta">${esc(altP.address)} · ${altP.available_spaces} libres · ${esc(result.alternative.badge)}</span>
            <div style="margin-top:6px">
              <button type="button" class="pk-card-btn secondary sm" data-nav="/parking/${altP.id}">
                Ver alternativa →
              </button>
            </div>
          </div>
        `;
      }

      bot(html, [
        `Reservar ${p.name}`,
        '💰 Más económico',
        '🛡️ Techado y seguro',
        '⚡ Con carga EV',
        '♿ Accesible CUD',
        '⭐ Mejor valorado',
        'Menú',
      ]);
    } catch (err) {
      console.error('Error al generar recomendación:', err);
      bot('No pude generar la recomendación en este instante. Probá con los filtros de búsqueda.', [
        '🎯 Recomendame un estacionamiento',
        'Menú',
      ]);
    }
  };

  const R = {
    reservar: () =>
      bot(
        'Reservar en PARKIA es muy simple:<ol class="steps"><li><div><b>Buscá</b><br>Ingresá a dónde vas o usá tu ubicación.</div></li><li><div><b>Compará y elegí</b><br>Mirá tarifas y disponibilidad en tiempo real.</div></li><li><div><b>Reservá y pagá</b><br>Confirmá y recibí tu código de acceso en <b>Mis Reservas</b>.</div></li></ol>',
        ['🎯 Recomendame un estacionamiento', 'Tarifas y garages', 'Cancelar o modificar', 'Menú'],
      ),
    pagos: () => bot('Lamento que hayas tenido un problema con tu pago. ¿Qué te pasó?', PAGO),
    doble: () => bot('Si ves dos cargos por la misma reserva, uno suele ser una <b>retención temporal</b> del banco que se libera en <b>3 a 5 días hábiles</b>. Si pasado ese plazo sigue duplicado, lo reintegramos.', ['Presentar un reclamo', 'Hablar con una persona', 'Menú']),
    rechazo: () => bot('Un pago rechazado suele deberse a <b>fondos insuficientes</b>, límite de compra online o datos mal ingresados. Probá con otra tarjeta o con Mercado Pago. Tu lugar se mantiene reservado por <b>10 minutos</b>.', ['Presentar un reclamo', 'Cómo reservar', 'Menú']),
    comp: () => bot('El comprobante llega por email al confirmar el pago. También podés descargarlo desde <b>Mis Reservas</b> &gt; detalle de la reserva. Revisá la carpeta de spam.', ['Presentar un reclamo', 'Menú']),
    reemb: () => bot('Cancelando hasta <b>1 hora antes</b>, el reembolso es total y se acredita en <b>5 a 10 días hábiles</b> según tu banco. Fuera de ese plazo se evalúa caso por caso desde un reclamo.', ['Presentar un reclamo', 'Cancelar o modificar', 'Menú']),
    cancel: () => bot('Desde <b>Mis Reservas</b> podés cancelar o modificar el horario.<div class="card"><b>Cancelación gratuita</b><span>Hasta 1 hora antes del ingreso.</span></div><div class="card"><b>Modificación</b><span>Para cambiar el horario, cancelá y creá una nueva reserva (sujeta a disponibilidad).</span></div>', ['Problemas con un pago', 'Presentar un reclamo', 'Menú']),
    tarifas: () => void showGarages(),
    humano: () => bot('Te paso con una persona del equipo. Atienden <b>lunes a viernes de 8 a 20 h</b> en ' + CONTACT_MAIL + '. Fuera de horario, tu consulta queda registrada y la responden al iniciar el día. Podés adelantar el trámite con un reclamo.', ['Presentar un reclamo', 'Menú']),
  };

  const needLogin = () =>
    bot('Para presentar o consultar un reclamo necesitás iniciar sesión: así queda asociado a tu cuenta y solo vos podés verlo.', ['Iniciar sesión', 'Menú']);

  const showGarages = async () => {
    setChips([]);
    try {
      const list = asList(await parkingService.getParkings({ sort_by: 'recommended' })).filter((x) => x.is_active).slice(0, 4);
      if (!list.length) return bot('No encontré garages disponibles en este momento.', ['🎯 Recomendame un estacionamiento', 'Cómo reservar', 'Menú']);
      const cards = list
        .map((x) => {
          const pct = x.total_spaces ? Math.round((x.available_spaces / x.total_spaces) * 100) : 0;
          const c = x.available_spaces === 0 ? '#e5484d' : pct < 20 ? '#f5a524' : '#36c9a0';
          return `<div class="card"><div class="row"><b>${esc(x.name)}</b><b>${money(Number(x.price_per_hour))}/h</b></div><span>${esc(x.address)} · ${x.available_spaces} de ${x.total_spaces} lugares libres${x.is_24_hours ? ' · 24 h' : ''}</span><div class="bar"><i style="width:${pct}%;background:${c}"></i></div></div>`;
        })
        .join('');
      bot('Disponibilidad en tiempo real de nuestros garages:' + cards, ['🎯 Recomendame un estacionamiento', 'Cómo reservar', 'Menú']);
    } catch {
      bot('No pude consultar la disponibilidad en este momento. Probá de nuevo o buscá desde la página principal.', ['🎯 Recomendame un estacionamiento', 'Cómo reservar', 'Menú']);
    }
  };

  const askReservation = async (cat: string) => {
    setChips([]);
    let codes: string[] = [];
    let cards = '';
    try {
      const last = asList(await reservationService.getReservations()).slice(0, 4);
      codes = last.map((r) => r.booking_code);
      cards = last.map((r) => `<div class="card"><b>${esc(r.booking_code)}</b><span>${esc(r.parking_name)} · ${esc(r.date)}</span></div>`).join('');
    } catch {
      // Si falla, se pide el código escrito a mano.
    }
    const ask = codes.length ? 'Elegí la reserva sobre la que es tu reclamo:' + cards : 'Indicame el <b>código de tu reserva</b> (lo ves en Mis Reservas) o elegí si no lo tenés.';
    bot(`Categoría: <b>${cat}</b>. ${ask}`, [...codes, 'No lo tengo', 'Cancelar']);
  };

  // ---------------- Green Points y Park for Good ----------------
  const gpMenu = () =>
    bot(
      '<b>Green Points y Park for Good</b><br>Elegí una pregunta o consultá tus puntos:' +
        GP_BASIC_IDS.map((id) => faqById(id))
          .filter(Boolean)
          .map((f) => `<button type="button" class="faq" data-q="${f!.q}">${f!.q}</button>`)
          .join(''),
      [...GP_PERSONAL, 'Menú'],
    );

  const gpAnswer = (id: string) => {
    const f = faqById(id);
    if (!f) return gpMenu();
    bot(`<b>${f.q}</b><br>${f.a}`, ['¿Cuántos puntos tengo?', GP_MENU, 'Menú']);
  };

  const myPoints = async (kind: GpKind) => {
    if (!user) return bot('Para ver tus Green Points necesitás <b>iniciar sesión</b>: así consulto tu saldo y tus reservas.', ['Iniciar sesión', GP_MENU, 'Menú']);
    setChips([]);
    const s = await refreshGreenPoints();
    if (!s) return bot('No pude consultar tus Green Points en este momento. Probá de nuevo en unos minutos o miralos en <b>Mis reservas</b>.', [GP_MENU, 'Menú']);
    const pct = Math.min(100, Math.round((s.balance / s.redemption_threshold) * 100));
    const bar = `<div class="bar"><i style="width:${pct}%;background:#22c55e"></i></div>`;
    const trips = Math.ceil(s.points_to_next_discount / 10);
    const history = s.history || [];
    const earned = history.filter((h) => h.transaction_type === 'earned');
    const redeemed = history.filter((h) => h.transaction_type === 'redeemed');
    const more = ['¿Cuántos puntos tengo?', '¿Cuántos puntos me faltan?', '¿Ya recibí mi descuento?', '¿Qué reservas me generaron puntos?'];
    const chipsFor = (q: string) => [...more.filter((x) => x !== q), 'Menú'];
    if (kind === 'saldo') {
      return bot(
        `Tenés <b>${s.balance} Green Points</b>.<div class="card"><div class="row"><b>${s.balance} / ${s.redemption_threshold} pts</b><b>${s.has_discount_available ? '¡10% OFF listo!' : `Faltan ${s.points_to_next_discount}`}</b></div>${bar}<span>Impacto: ${s.km_saved.toLocaleString('es-AR')} km de vueltas, ${(s.fuel_saved_l ?? s.completed_direct_trips * 0.5).toLocaleString('es-AR')} L de nafta y ${s.co2_saved_kg.toLocaleString('es-AR')} kg de CO₂ evitados.</span></div>`,
        chipsFor('¿Cuántos puntos tengo?'),
      );
    }
    if (kind === 'faltan') {
      return bot(
        s.has_discount_available
          ? `¡Ya llegaste! Tenés <b>${s.balance} puntos</b>, así que tu próxima reserva tiene <b>${s.discount_percent}% de descuento</b> automático.`
          : `Te faltan <b>${s.points_to_next_discount} puntos</b> para tu ${s.discount_percent}% OFF: son unas <b>${trips} ${trips === 1 ? 'reserva validada' : 'reservas validadas'}</b> más (10 puntos cada una).${bar}`,
        chipsFor('¿Cuántos puntos me faltan?'),
      );
    }
    if (kind === 'descuento') {
      const used = redeemed
        .slice(0, 3)
        .map((h) => `<div class="card"><b>${esc(h.booking_code || 'Reserva')} · -${Math.abs(h.points)} pts</b><span>${esc(h.parking_name || '')} · ${esc(h.created_at.slice(0, 10))}</span></div>`)
        .join('');
      if (redeemed.length) {
        return bot(
          `Sí, ya usaste tu descuento del ${s.discount_percent}%:${used}${s.has_discount_available ? 'Además, ya tenés <b>otro descuento disponible</b> para tu próxima reserva.' : ''}`,
          chipsFor('¿Ya recibí mi descuento?'),
        );
      }
      return bot(
        s.has_discount_available
          ? `Todavía no lo usaste, pero <b>ya lo tenés</b>: el ${s.discount_percent}% se aplica solo en tu próxima reserva.`
          : `Todavía no. Te faltan <b>${s.points_to_next_discount} puntos</b> para llegar a ${s.redemption_threshold} y tener tu ${s.discount_percent}% OFF automático.`,
        chipsFor('¿Ya recibí mi descuento?'),
      );
    }
    if (!earned.length) {
      return bot('Todavía ninguna reserva te sumó puntos. Recordá mostrar tu <b>código QR</b> al entrar al garage: cuando la reserva termina, sumás <b>+10 Green Points</b>.', chipsFor('¿Qué reservas me generaron puntos?'));
    }
    const list = earned
      .slice(0, 6)
      .map((h) => `<div class="card"><div class="row"><b>${esc(h.booking_code || 'Reserva')}</b><b>+${h.points} pts</b></div><span>${esc(h.parking_name || '')} · ${esc(h.created_at.slice(0, 10))}</span></div>`)
      .join('');
    bot(`Estas reservas te sumaron puntos (${earned.length} en total):${list}${earned.length > 6 ? 'El historial completo está en <b>Mis reservas</b>.' : ''}`, chipsFor('¿Qué reservas me generaron puntos?'));
  };

  // ---------------- Matching guiado ----------------
  const startMatch = () => {
    matchFlow.current = { step: 'dest', prefs: { needs: [] } };
    bot('¡Vamos! Te hago unas preguntas rápidas y te muestro solo los lugares que cumplen.<br><b>¿A dónde vas?</b> Elegí un lugar o escribí el barrio.', [...POPULAR_PLACES.slice(0, 6), MATCH_MY_LOC, 'Sin destino', 'Cancelar']);
  };

  const askAmenity = (i: number) => {
    const a = AMENITIES[i];
    bot(`<b>${a.question}</b>`, MATCH_YESNO);
  };

  const finishMatch = async (prefs: MatchPrefs) => {
    matchFlow.current = null;
    lastMatch.current = prefs;
    setChips([]);
    try {
      const filters = {
        sort_by: 'recommended' as const,
        lat: prefs.lat,
        lng: prefs.lng,
        max_price: prefs.max_price,
        max_distance: prefs.lat != null ? prefs.max_distance : undefined,
        ...Object.fromEntries(prefs.needs.map((k) => [k, true])),
      };
      const list = applyMatching(asList(await parkingService.getParkings(filters)), prefs);
      if (!list.length) {
        return bot('Ningún estacionamiento cumple con todo lo que pediste. Probá subir el precio máximo, la distancia o sacar algún requisito.', [MATCH, 'Menú']);
      }
      const cards = list
        .slice(0, 3)
        .map((p, i) => {
          const why = p.match_reasons.filter((r) => !r.includes('de tu destino')).slice(0, 2).join(' · ');
          const dist = p.distance_km != null ? ` · a ${p.distance_km < 1 ? Math.round(p.distance_km * 1000) + ' m' : p.distance_km.toFixed(1) + ' km'}` : '';
          return `<div class="card"><div class="row"><b>${i === 0 ? 'Mejor opción: ' : ''}${esc(p.name)}</b><b>${p.match_score}% match</b></div><span style="display:block">${money(Number(p.price_per_hour))}/h · ${esc(p.address)}${dist}</span>${why ? `<span style="display:block;margin-top:3px">${esc(why)}</span>` : ''}</div>`;
        })
        .join('');
      bot(
        `Encontré <b>${list.length}</b> ${list.length === 1 ? 'estacionamiento que cumple' : 'estacionamientos que cumplen'}. Estos son los más recomendados para vos:${cards}`,
        [...list.slice(0, 3).map((p) => `Reservar ${p.name}`), MATCH_ALL, 'Menú'],
      );
    } catch {
      bot('No pude buscar estacionamientos en este momento. Probá desde <b>Buscar</b> con el botón "Encontrá tu lugar ideal".', ['Menú']);
    }
  };

  const matchStep = async (raw: string) => {
    const m = matchFlow.current;
    if (!m) return;
    const t = norm(raw);
    if (/^(cancelar|salir|menu)/.test(t)) {
      matchFlow.current = null;
      return bot('Listo, dejé el matching. ¿En qué más puedo ayudarte?');
    }
    const p = m.prefs;
    if (m.step === 'dest') {
      if (raw === MATCH_MY_LOC) {
        const l = await getLocation(true);
        if (!l) return bot('No pude acceder a tu ubicación. Elegí un barrio o escribilo.', [...POPULAR_PLACES.slice(0, 6), 'Sin destino', 'Cancelar']);
        Object.assign(p, { destination: 'Mi ubicación', lat: l.lat, lng: l.lng });
      } else if (!/^sin destino/.test(t)) {
        const place = resolvePlace(raw);
        if (!place) return bot('No reconozco ese lugar. Probá con un barrio de CABA (Palermo, Recoleta, Congreso…) o usá tu ubicación.', [...POPULAR_PLACES.slice(0, 6), MATCH_MY_LOC, 'Sin destino', 'Cancelar']);
        Object.assign(p, { destination: place.name, lat: place.lat, lng: place.lng });
      }
      m.step = 'price';
      return bot('<b>¿Cuánto querés pagar como máximo por hora?</b>', [...MATCH_PRICE, 'Cancelar']);
    }
    if (m.step === 'price') {
      const n = Number(raw.replace(/\D/g, ''));
      p.max_price = n >= 500 ? n : undefined;
      if (p.lat != null) {
        m.step = 'dist';
        return bot(`<b>¿A qué distancia de ${p.destination === 'Mi ubicación' ? 'tu ubicación' : esc(p.destination || 'tu destino')} buscás?</b>`, [...MATCH_DIST, 'Cancelar']);
      }
      m.step = 0;
      return askAmenity(0);
    }
    if (m.step === 'dist') {
      const km = /500/.test(t) ? 0.5 : Number((t.match(/(\d+)\s*km/) || [])[1]) || undefined;
      p.max_distance = km;
      m.step = 0;
      return askAmenity(0);
    }
    if (typeof m.step === 'number') {
      const yes = /^(si|sí|s\b|dale|obvio|lo necesito)/.test(t) || t.startsWith('si');
      const key = AMENITIES[m.step].key;
      p.needs = yes ? [...new Set([...p.needs, key])] : p.needs.filter((k) => k !== key);
      if (m.step < AMENITIES.length - 1) {
        m.step += 1;
        return askAmenity(m.step);
      }
      m.step = 'done';
      return void finishMatch(p);
    }
  };

  const faqMenu = () =>
    bot(
      'Elegí una pregunta frecuente o escribí tu consulta abajo:' +
        FAQS.map((q) => `<button type="button" class="faq" data-q="${q}">${q}</button>`).join(''),
      ['🎯 Recomendame un estacionamiento', 'Menú'],
    );

  const showAmenities = async () => {
    setChips([]);
    try {
      const [ev, cov] = await Promise.all([parkingService.getParkings({ has_ev_charging: true }), parkingService.getParkings({ is_covered: true })]);
      const block = (title: string, items: Parking[]) =>
        `<b>${title}</b>` +
        (items.length
          ? items.slice(0, 3).map((x) => `<div class="card"><b>${esc(x.name)}</b><span>${esc(x.address)} · ${x.available_spaces} lugares libres</span></div>`).join('')
          : '<div class="card"><span>Por ahora no hay garages con este servicio.</span></div>');
      bot(
        block('Con carga eléctrica', asList(ev).filter((x) => x.is_active && x.has_ev_charging)) + '<br>' + block('Techadas', asList(cov).filter((x) => x.is_active && x.is_covered)) + '<br>Para ver más, usá los filtros en <b>Buscar</b>.',
        ['🎯 Recomendame un estacionamiento', 'Preguntas frecuentes', 'Menú'],
      );
    } catch {
      bot('No pude consultar los garages en este momento. Probá con los filtros de <b>Buscar</b> (techada, carga eléctrica, seguridad).', ['🎯 Recomendame un estacionamiento', 'Preguntas frecuentes', 'Menú']);
    }
  };

  // ---------------- Reservas del conductor (tarjeta con datos reales) ----------------
  const myReservations = async (kind: 'last' | 'today') => {
    if (!user) return bot('Para ver tus reservas necesitás <b>iniciar sesión</b>.', ['Iniciar sesión', 'Menú']);
    setChips([]);
    const more = kind === 'last' ? [TODAY_RES, '🎯 Recomendame un estacionamiento', 'Menú'] : [LAST_RES, '🎯 Recomendame un estacionamiento', 'Menú'];
    try {
      const list = asList(await reservationService.getReservations());
      if (kind === 'last') {
        const last = [...list].sort((a, b) => `${b.date} ${b.start_time}`.localeCompare(`${a.date} ${a.start_time}`))[0];
        if (!last) return bot('Todavía no tenés reservas. Cuando reserves, te muestro acá el detalle.', more);
        return bot('Esta es tu última reserva:' + reservationCard(last), more);
      }
      const today = new Date();
      const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const todays = list.filter((r) => r.date === iso && r.status !== 'cancelled').sort((a, b) => a.start_time.localeCompare(b.start_time));
      if (!todays.length) return bot('Hoy no tenés reservas.', more);
      bot(`Hoy tenés <b>${todays.length} ${todays.length === 1 ? 'reserva' : 'reservas'}</b>:` + todays.slice(0, 3).map(reservationCard).join(''), more);
    } catch {
      if (!authService.isAuthenticated()) return expired();
      bot('No pude consultar tus reservas en este momento. Miralas en <b>Mis reservas</b>.', more);
    }
  };

  // ---------------- Dueño de garaje y Super Admin: datos del negocio ----------------
  type BizKind = 'today' | 'occupancy' | 'revenue' | 'upcoming' | 'day' | 'totals' | 'parkings' | 'cancelled';
  const bizAnswer = async (kind: BizKind) => {
    setChips([]);
    let s: BusinessSummary;
    try {
      s = await businessSummaryService.get(role === 'owner');
    } catch {
      if (!authService.isAuthenticated()) return expired();
      return bot('No pude consultar los datos en este momento. Probá de nuevo en unos minutos o mirá el panel.', menu);
    }
    const mine = role === 'owner';
    const pct = s.commission_percent;
    const t = s.today;
    const todayLine = `<span>${num(t.confirmed)} confirmadas · ${num(t.pending)} pendientes · ${num(t.completed)} finalizadas · ${num(t.cancelled)} canceladas</span>`;
    const occ = `<div class="card"><div class="row"><b>Ocupación actual</b><b>${num(s.occupancy.rate)}%</b></div>${occBar(s.occupancy.rate)}<span>${num(s.occupancy.in_use)} de ${num(s.occupancy.total_spaces)} plazas en uso</span></div>`;
    const money3 = (gross: number, com: number, pay: number) =>
      `<div class="row"><span>Cobrado</span><b>${money(gross)}</b></div><div class="row"><span>Comisión PARKIA (${pct}%)</span><b>${money(com)}</b></div><div class="row"><span>${mine ? 'Te liquidamos' : 'A liquidar a dueños'} (${100 - pct}%)</span><b>${money(pay)}</b></div>`;
    if (mine && !s.parkings.length) return bot('Todavía no tenés garajes asignados en PARKIA. ¿Querés saber cómo sumar uno?', ['Cómo sumo otro estacionamiento', 'Menú']);

    if (kind === 'today') {
      return bot(t.total ? `Hoy tenés <b>${num(t.total)} ${t.total === 1 ? 'reserva' : 'reservas'}</b> en tus garajes.<div class="card">${todayLine}</div>` : 'Hoy todavía no tenés reservas en tus garajes.', menu);
    }
    if (kind === 'occupancy') {
      const per = s.parkings
        .map((p) => {
          const used = p.occupied + p.reserved;
          const rate = p.total_spaces ? Math.round((used * 100) / p.total_spaces) : 0;
          return `<div class="card"><div class="row"><b>${esc(p.name)}</b><b>${rate}%</b></div>${occBar(rate)}<span>${num(p.occupied)} ocupadas · ${num(p.reserved)} reservadas · ${num(p.available)} libres</span></div>`;
        })
        .join('');
      return bot((s.parkings.length > 1 ? occ : '') + per, menu);
    }
    if (kind === 'revenue') {
      const r = s.revenue;
      return bot(
        `<b>${mine ? 'Tus ingresos' : 'Ingresos de la plataforma'}</b> (reservas confirmadas y finalizadas):<div class="card">${money3(r.gross, r.commission, r.owner_payout)}</div><b>Hoy</b><div class="card">${money3(r.today_gross, r.today_commission, r.today_owner_payout)}</div>`,
        menu,
      );
    }
    if (kind === 'upcoming') {
      return bot(s.upcoming.length ? `Próximos ingresos de vehículos${mine ? ' a tus garajes' : ''}:` + s.upcoming.map(bizResCard).join('') : 'No hay ingresos de vehículos programados por ahora.', menu);
    }
    if (kind === 'day') {
      const active = s.parkings.filter((p) => p.is_active).length;
      return bot(
        `<b>Resumen del día</b><div class="card"><div class="row"><b>Reservas de hoy</b><b>${num(t.total)}</b></div>${todayLine}</div>` +
          `<div class="card">${money3(s.revenue.today_gross, s.revenue.today_commission, s.revenue.today_owner_payout)}</div>` +
          occ +
          `<div class="card"><div class="row"><b>Garajes activos</b><b>${num(active)} de ${num(s.parkings.length)}</b></div></div>`,
        menu,
      );
    }
    if (kind === 'totals') {
      const tt = s.totals;
      return bot(`<div class="card"><div class="row"><b>Reservas totales</b><b>${num(tt.reservations)}</b></div><span>${num(tt.completed)} finalizadas · ${num(tt.cancelled)} canceladas</span></div>` + occ, menu);
    }
    if (kind === 'parkings') {
      const active = s.parkings.filter((p) => p.is_active);
      const list = s.parkings
        .map((p) => {
          const used = p.occupied + p.reserved;
          const rate = p.total_spaces ? Math.round((used * 100) / p.total_spaces) : 0;
          return `<div class="card"><div class="row"><b>${esc(p.name)}</b><span class="st ${p.is_active ? 'st-ok' : 'st-cancel'}">${p.is_active ? 'Activo' : 'Inactivo'}</span></div><span>${num(p.total_spaces)} plazas · ${rate}% ocupado</span></div>`;
        })
        .join('');
      return bot(`Hay <b>${num(active.length)} garajes activos</b> de ${num(s.parkings.length)} registrados:` + list, menu);
    }
    return bot(s.cancelled.length ? 'Últimas reservas canceladas:' + s.cancelled.map(bizResCard).join('') : 'No hay reservas canceladas.', menu);
  };

  const addParking = () =>
    bot(
      '<b>Sumar otro estacionamiento</b><ol class="steps"><li><div>Escribinos a <b>' + CONTACT_MAIL + '</b> con el nombre, la dirección, la capacidad, las tarifas y los horarios del garaje.</div></li><li><div>El equipo lo da de alta y lo asigna a tu cuenta.</div></li><li><div>Desde tu panel administrás sus plazas, reservas y la garita QR.</div></li></ol>',
      menu,
    );

  /** Texto libre de un dueño o del Super Admin en modo básico: se lleva a la opción del menú que corresponde. */
  const bizIntent = (t: string) => {
    if (/cancelad/.test(t)) return role === 'admin' ? void bizAnswer('cancelled') : void bizAnswer('today');
    if (/resumen|del dia/.test(t)) return void bizAnswer(role === 'admin' ? 'day' : 'today');
    if (/proxim|llega|entrad/.test(t)) return void bizAnswer('upcoming');
    if (/ocupa|plazas|lugares/.test(t)) return void bizAnswer(role === 'admin' && /total/.test(t) ? 'totals' : 'occupancy');
    if (/ingres|liquid|gan|plata|cobr|comisi|factur/.test(t)) return void bizAnswer('revenue');
    if (/garaj|estacionamiento/.test(t) && /sum|agreg|otro|nuevo/.test(t)) return addParking();
    if (/garaj|activ/.test(t)) return void bizAnswer(role === 'admin' ? 'parkings' : 'occupancy');
    if (/reserv/.test(t)) return void bizAnswer(role === 'admin' ? 'totals' : 'today');
    if (/persona|humano|asesor|soporte|ayuda/.test(t)) return R.humano();
    return bot('Puedo mostrarte estos datos de ' + (role === 'admin' ? 'la plataforma' : 'tu garaje') + '. Elegí una opción:', menu);
  };

  const A = {
    mp: () => bot('Para pagar con <b>Mercado Pago</b>:<ol class="steps"><li><div>Elegí tu garage, día y horario, y cargá los datos de tu vehículo.</div></li><li><div>Seleccioná <b>Mercado Pago</b> como medio de pago.</div></li><li><div>Completá el pago en la pantalla segura de Mercado Pago y volvés a PARKIA.</div></li></ol>El estado de tu pago (<b>Pendiente</b>, <b>Pagado</b> o <b>Reintegrado</b>) lo ves en <b>Mis Reservas</b>.', ['Problemas con un pago', 'Preguntas frecuentes', 'Menú']),
    qr: () => bot('<b>Ingresar con el código QR</b><ol class="steps"><li><div>Abrí <b>Mis Reservas</b> y entrá al detalle de tu reserva.</div></li><li><div>Mostrá el <b>código QR</b> al personal del garage cuando llegues.</div></li><li><div>Lo escanean, validan tu reserva y registran tu <b>entrada</b>; al salir se registra la <b>salida</b>.</div></li></ol>Si el QR no se valida, mostrá el código de tu reserva o llamá al garage (el teléfono está en el detalle).', ['Preguntas frecuentes', 'Menú']),
    timing: () => bot('Tu reserva tiene un horario de <b>inicio y fin</b>.<div class="card"><b>Si llegás antes</b><span>El lugar puede no estar libre todavía: conviene esperar al horario reservado o consultar con el garage.</span></div><div class="card"><b>Si te pasás del horario</b><span>El tiempo extra puede tener un cargo adicional según la tarifa por hora del garage.</span></div>Si vas a llegar tarde, llamá al garage (teléfono en el detalle de tu reserva) o cancelá y creá una nueva desde <b>Mis Reservas</b>.', ['Cancelar o modificar', 'Preguntas frecuentes', 'Menú']),
    cancel: () => bot('<b>Cancelar una reserva</b><ol class="steps"><li><div>Entrá a <b>Mis Reservas</b> y abrí la reserva.</div></li><li><div>Tocá <b>Cancelar</b> e indicá el motivo.</div></li><li><div>Si ya pagaste y corresponde, el pago pasa a estado <b>Reintegrado</b>.</div></li></ol>La cancelación es gratuita hasta <b>1 hora antes</b> del ingreso y el reembolso se acredita en <b>5 a 10 días hábiles</b> según tu banco.', ['Presentar un reclamo', 'Preguntas frecuentes', 'Menú']),
    owner: () => bot('<b>Registrar tu estacionamiento en PARKIA</b><ol class="steps"><li><div>Creá tu cuenta como <b>propietario</b> desde <b>Registrarse</b>.</div></li><li><div>Escribinos a ' + CONTACT_MAIL + ' con los datos del garage: nombre, dirección, capacidad, tarifas y horarios.</div></li><li><div>El equipo da de alta tu estacionamiento y desde tu panel administrás lugares y reservas.</div></li></ol>', ['Hablar con una persona', 'Preguntas frecuentes', 'Menú']),
    amenities: () => void showAmenities(),
  };

  // Respuesta exacta de cada pregunta frecuente (botones del menú).
  const F: Record<string, () => void> = {
    [MATCH]: () => startMatch(),
    'Encontrá tu lugar ideal': () => startMatch(),
    [MATCH_ALL]: () => {
      const prefs = lastMatch.current;
      setOpen(false);
      navigate(prefs ? `/search?${prefsToSearch(prefs)}` : '/search?matching=open');
    },
    [GP_MENU]: () => gpMenu(),
    'Green Points': () => gpMenu(),
    '¿Cuántos puntos tengo?': () => void myPoints('saldo'),
    '¿Cuántos puntos me faltan?': () => void myPoints('faltan'),
    '¿Ya recibí mi descuento?': () => void myPoints('descuento'),
    '¿Qué reservas me generaron puntos?': () => void myPoints('reservas'),
    ...Object.fromEntries(GP_BASIC_IDS.map((id) => [faqById(id)?.q ?? id, () => gpAnswer(id)])),
    '🎯 Recomendame un estacionamiento': () => void recommendParking('smart'),
    'Recomendame un estacionamiento': () => void recommendParking('smart'),
    '🎯 Mejor opción (IA)': () => void recommendParking('smart'),
    '💰 Más económico': () => void recommendParking('cheapest'),
    '🛡️ Techado y seguro': () => void recommendParking('security'),
    '⚡ Con carga EV': () => void recommendParking('ev'),
    '♿ Accesible CUD': () => void recommendParking('accessible'),
    '⭐ Mejor valorado': () => void recommendParking('top_rated'),
    '¿Cómo buscar y reservar un lugar?': () => R.reservar(),
    '¿Cómo pagar con Mercado Pago?': () => A.mp(),
    '¿Cómo ingreso con el código QR?': () => A.qr(),
    '¿Qué pasa si llego antes o después?': () => A.timing(),
    '¿Cómo cancelar y pedir reembolso?': () => A.cancel(),
    '¿Hay cocheras con carga eléctrica o techadas?': () => A.amenities(),
    '¿Cómo registro mi estacionamiento en PARKIA?': () => A.owner(),
    'Ver garages y tarifas': () => R.tarifas(),
    '¿Cómo hablo con soporte humano?': () => R.humano(),
    [LAST_RES]: () => void myReservations('last'),
    [TODAY_RES]: () => void myReservations('today'),
    // Dueño de garaje
    '¿Cuántas reservas tengo hoy?': () => void bizAnswer('today'),
    'Ocupación actual de mi garaje': () => void bizAnswer('occupancy'),
    'Ingresos y lo que me liquidan': () => void bizAnswer('revenue'),
    'Próximos ingresos': () => void bizAnswer('upcoming'),
    'Cómo sumo otro estacionamiento': () => addParking(),
    // Super Admin
    'Resumen del día': () => void bizAnswer('day'),
    'Reservas totales y ocupación': () => void bizAnswer('totals'),
    'Ingresos y comisión de PARKIA': () => void bizAnswer('revenue'),
    'Garajes activos': () => void bizAnswer('parkings'),
    'Últimas reservas canceladas': () => void bizAnswer('cancelled'),
  };

  const expired = () => bot('Tu sesión venció. Iniciá sesión de nuevo y retomamos desde acá.', ['Iniciar sesión', 'Menú']);

  const startClaim = () => {
    if (!user) return needLogin();
    flow.current = { step: 'cat' };
    bot('Lamento el inconveniente. Voy a ayudarte a registrarlo. <b>¿Sobre qué es tu reclamo?</b>', CATS);
  };

  const submitClaim = async (f: Flow) => {
    try {
      const { codigo } = await createClaim({ categoria: f.cat ?? '', reserva: f.res ?? '', descripcion: f.desc ?? '', contacto: f.cont ?? '' });
      flow.current = null;
      bot(`<span class="ok">Reclamo registrado</span><div class="code">${esc(codigo)}</div>Respondemos en hasta <b>48 horas hábiles</b>. Guardá este número para consultar el estado cuando quieras.`, ['Ver mi reclamo', 'Menú']);
    } catch {
      if (!authService.isAuthenticated()) return expired();
      bot('No pude registrar tu reclamo en este momento. Probá de nuevo en unos minutos o escribinos a ' + CONTACT_MAIL + '.', ['Enviar reclamo', 'Cancelar']);
    }
  };

  const flowStep = (raw: string) => {
    const t = norm(raw).trim();
    const f = flow.current;
    if (!f) return;
    if (/^(cancelar|salir|volver|menu)/.test(t)) {
      flow.current = null;
      return bot('Listo, cancelé el trámite. ¿En qué más puedo ayudarte?');
    }
    if (f.step === 'cat') {
      const c = CATS.slice(0, 5).find((x) => t.includes(norm(x).split(' ')[0]));
      if (!c) return bot('Elegí una de las categorías:', CATS);
      f.cat = c;
      f.step = 'res';
      return void askReservation(c);
    }
    if (f.step === 'res') {
      if (/no (lo )?(tengo|se)|^no$/.test(t)) f.res = 'Sin dato';
      else {
        const ref = raw.toUpperCase().trim();
        if (!/^[A-Z0-9-]{4,20}$/.test(ref)) return bot('Ese código no parece válido. Lo encontrás en <b>Mis Reservas</b>.', ['No lo tengo', 'Cancelar']);
        f.res = ref;
      }
      f.step = 'desc';
      return bot('Contame qué ocurrió, con el mayor detalle posible (mínimo 10 caracteres).', ['Cancelar']);
    }
    if (f.step === 'desc') {
      if (raw.trim().length < 10) return bot('Necesito un poco más de detalle para poder ayudarte. Contame qué pasó.', ['Cancelar']);
      f.desc = raw.trim().slice(0, 500);
      f.step = 'cont';
      return bot('¿A qué <b>email o teléfono</b> te enviamos el seguimiento?', userMail ? [userMail, 'Cancelar'] : ['Cancelar']);
    }
    if (f.step === 'cont') {
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim()) || raw.replace(/\D/g, '').length >= 8;
      if (!ok) return bot('Ingresá un email válido (nombre@correo.com) o un teléfono de al menos 8 dígitos.', ['Cancelar']);
      f.cont = raw.trim();
      f.step = 'conf';
      return bot(`Revisá tu reclamo:<div class="card"><b>${f.cat} · ${f.res}</b><span>${esc(f.desc ?? '')}</span><span style="display:block;margin-top:4px">Contacto: ${esc(f.cont)}</span></div>¿Lo envío?`, ['Enviar reclamo', 'Cancelar']);
    }
    if (/enviar|confirm|^si|dale|ok/.test(t)) return void submitClaim(f);
    bot('Elegí <b>Enviar reclamo</b> o <b>Cancelar</b>.', ['Enviar reclamo', 'Cancelar']);
  };

  const showClaims = async () => {
    if (!user) return needLogin();
    try {
      const list = await listClaims();
      if (list.length === 0) return bot('Todavía no registraste ningún reclamo.', ['Presentar un reclamo', 'Menú']);
      waiting.current = true;
      bot('Estos son tus últimos reclamos. Elegí uno o escribí su número.', [...list.slice(0, 5).map((c) => c.codigo), 'Menú']);
    } catch {
      if (!authService.isAuthenticated()) return expired();
      bot('No pude consultar tus reclamos en este momento. Intentá de nuevo en unos minutos.', ['Ver mi reclamo', 'Hablar con una persona']);
    }
  };

  const lookup = async (raw: string) => {
    waiting.current = false;
    if (!user) return needLogin();
    const d = raw.match(/rc-?\s?(\d{4})-?\s?(\d{5})/i);
    if (!d) return bot('No reconozco ese formato. Debe verse así: <b>RC-2026-10482</b>.', ['Ver mi reclamo', 'Menú']);
    const code = `RC-${d[1]}-${d[2]}`;
    try {
      const r = await getClaim(code);
      if (!r) return bot(`No encontré el reclamo <b>${code}</b>. Verificá el número e intentá de nuevo.`, ['Ver mi reclamo', 'Hablar con una persona']);
      const tl = STATES.map((s, i) => `<li class="${i <= r.estado ? 'd' : ''}"><i>${i <= r.estado ? '✓' : ''}</i>${s}</li>`).join('');
      bot(`<div class="card"><div class="row"><b>${esc(r.codigo)}</b><span>${esc(r.fecha)}</span></div><span>Categoría: ${esc(r.categoria)}</span><ul class="tl">${tl}</ul><span>${esc(r.respuesta)}</span></div>`, ['Hablar con una persona', 'Menú']);
    } catch {
      if (!authService.isAuthenticated()) return expired();
      bot('No pude consultar el reclamo en este momento. Intentá de nuevo en unos minutos.', ['Ver mi reclamo', 'Hablar con una persona']);
    }
  };

  const intent = (raw: string) => {
    const t = norm(raw);
    if (/^menu|inicio/.test(t)) {
      waiting.current = false;
      return bot('¿En qué más puedo ayudarte?');
    }
    if (waiting.current || /rc-?\s?\d{4}/.test(t)) return void lookup(raw);
    if (role !== 'driver' && !/reclamo|queja|denuncia/.test(t)) return bizIntent(t);
    if (/ultima reserva|mi reserva anterior/.test(t)) return void myReservations('last');
    if (/(tengo|mis) reservas? (de )?hoy|reservas? para hoy/.test(t)) return void myReservations('today');

    // Green Points: primero las preguntas con datos del usuario, después las generales.
    if (/cuantos puntos (me )?faltan|falta(n)? para (el|mi) descuento|cuanto me falta/.test(t)) return void myPoints('faltan');
    if (/(recibi|use|tengo|aplic\w*).*descuento|descuento.*(recibi|use|aplic)/.test(t) && !/como|cuanto/.test(t)) return void myPoints('descuento');
    if (/que reservas.*(puntos|green)|reservas me (generaron|dieron|sumaron)/.test(t)) return void myPoints('reservas');
    if (/cuantos puntos|mi saldo|mis (green ?)?points|mis puntos/.test(t)) return void myPoints('saldo');
    if (/que (son|es) (los )?green ?points/.test(t)) return gpAnswer('que-son-green-points');
    if (/como (consigo|sumo|gano|junto).*puntos/.test(t)) return gpAnswer('como-consigo-puntos');
    if (/cuanto descuento/.test(t)) return gpAnswer('cuanto-descuento');
    if (/que es park ?for ?good/.test(t)) return gpAnswer('que-es-park-for-good');
    if (/como se valida|validar (una|mi|la) reserva/.test(t)) return gpAnswer('como-se-valida');
    if (/cuando se acreditan|cuando (me )?(llegan|cargan|suman)/.test(t)) return gpAnswer('cuando-se-acreditan');
    if (/descuento.*automatic|se aplica solo/.test(t)) return gpAnswer('descuento-automatico');
    if (/co2|carbono|emisi/.test(t)) return gpAnswer('calculo-co2');
    if (/green ?points|puntos verdes|park ?for ?good/.test(t)) return gpMenu();
    if (/lugar ideal|matching|ayudame a elegir|no se cual elegir/.test(t)) return startMatch();

    // Detección de intenciones de recomendación inteligente e IA
    if (/(recom(end|ienda)|donde estacion|suger|elegir estacionamiento|buscar cochera|mejor garage|que cochera|ayudame a elegir|donde dejo|donde me conviene)/.test(t)) {
      return void recommendParking('smart', raw);
    }
    if (/(mas barat|economico|precio bajo|menos plata|ahorrar|tarifa baja)/.test(t)) {
      return void recommendParking('cheapest', raw);
    }
    if (/(techad|segurid|vigilan|camara|cubierto)/.test(t)) {
      return void recommendParking('security', raw);
    }
    if (/(carga ev|electrico|hibrid|enchufe)/.test(t)) {
      return void recommendParking('ev', raw);
    }
    if (/(cud|discapacit|accesib|rampa|silla de rueda)/.test(t)) {
      return void recommendParking('accessible', raw);
    }
    if (/(mejor calificado|mejor puntu|estrellas|excelente)/.test(t)) {
      return void recommendParking('top_rated', raw);
    }

    if (/preguntas frecuentes|^faq/.test(t)) return faqMenu();
    if (/\bqr\b/.test(t)) return A.qr();
    if (/llego (antes|despues|tarde|temprano)|antes o despues|retras/.test(t)) return A.timing();
    if (/(registr|sumar|agregar|publicar).*(estacionamiento|cochera|garage)|propietario|duen/.test(t)) return A.owner();
    if (/como pagar|mercado pago/.test(t)) return A.mp();
    if (/como reserv|reservar|reserva/.test(t) && !/problema|cancel|modific|reclamo/.test(t)) return R.reservar();
    if (/doble|dos veces|duplic/.test(t)) return R.doble();
    if (/rechaz/.test(t)) return R.rechazo();
    if (/comprobante|factura/.test(t)) return R.comp();
    if (/reembolso|devol/.test(t)) return R.reemb();
    if (/pago|cobr|tarjeta|mercado/.test(t)) return R.pagos();
    if (/ver mi reclamo|estado|seguimiento|consultar/.test(t)) return void showClaims();
    if (/reclamo|queja|denuncia|problema/.test(t)) return startClaim();
    if (/cancel|modific|cambiar/.test(t)) return R.cancel();
    if (/tarifa|precio|cuesta|garage|disponib|lugar/.test(t)) return R.tarifas();
    if (/persona|humano|asesor|agente|ayuda/.test(t)) return R.humano();
    if (/gracias|genial|perfecto/.test(t)) return bot('¡De nada! Que tengas un excelente viaje.', ['🎯 Recomendame un estacionamiento', 'Menú']);
    if (/hola|buen(a|o)s|que tal/.test(t)) return bot(`¡Hola${user ? ', ' + esc(user.first_name) : ''}! Soy ParkIA, tu copiloto inteligente de estacionamiento. ¿Querés que te recomiende la mejor cochera según tu destino o necesitás ayuda?`, ['🎯 Recomendame un estacionamiento', 'Menú']);
    
    // Si no reconoció un comando tradicional, intentamos ofrecer una recomendación según el texto
    if (t.length > 5) {
      return void recommendParking('smart', raw);
    }

    bot('No estoy seguro de haber entendido. Podés elegir una opción del menú o pedirme directamente: <i>"Recomendame un garage en Palermo"</i> o <i>"El más barato"</i>.', [
      '🎯 Recomendame un estacionamiento',
      'Preguntas frecuentes',
      'Hablar con una persona',
    ]);
  };

  const send = (x: string) => {
    const v = x.trim();
    if (!v) return;
    if (v === 'Iniciar sesión') {
      setOpen(false);
      navigate('/login');
      return;
    }
    if (v.startsWith('Reservar ')) {
      const gName = v.replace('Reservar ', '').trim().toLowerCase();
      // Si el usuario presionó el chip rápido de reservar
      void (async () => {
        const parkings = await aiRecommendationService.getAvailableParkings();
        const found = parkings.find((p) => p.name.toLowerCase().includes(gName));
        if (found) {
          setOpen(false);
          navigate(`/parking/${found.id}`);
          return;
        }
      })();
    }

    setMsgs((m) => [...m, { id: ++uid.current, from: 'user', text: v }]);
    if (matchFlow.current) return void matchStep(v);
    if (flow.current) return flowStep(v);
    if (v === USE_LOCATION) return void shareLocation();
    if (aiReady()) {
      if (AI_CHIP_PROMPTS[v]) return void askAI(AI_CHIP_PROMPTS[v]);
      const menuChip = menu.includes(v) || MAIN.includes(v) || PAGO.includes(v) || CATS.includes(v) || FAQS.includes(v);
      if (!F[v] && !menuChip && !waiting.current && !LOCAL_INTENT.test(norm(v))) return void askAI(v);
    }
    if (F[v]) return F[v]();
    intent(v);
  };

  const openChat = () => {
    setOpen(true);
    setTip(false);
    setSeen(true);
    if (!started.current) {
      started.current = true;
      const hi = `¡Hola${user ? ', ' + esc(user.first_name) : ''}! Soy <b>ParkIA</b>, tu asistente inteligente de estacionamientos.<br>`;
      if (role === 'owner') {
        bot(`¡Hola${user ? ', ' + esc(user.first_name) : ''}! Soy <b>ParkIA</b> ✨ ¿Vemos cómo va tu garaje? Elegí una opción${aiReady() ? ' o preguntame lo que quieras' : ''}:`);
      } else if (role === 'admin') {
        bot(`¡Hola${user ? ', ' + esc(user.first_name) : ''}! Soy <b>ParkIA</b> ✨ ¿Te muestro el resumen del día? Elegí una opción${aiReady() ? ' o preguntame lo que quieras' : ''}:`);
      } else if (aiReady()) {
        bot(
          hi +
            'Contame a dónde vas, en cuánto llegás y cuánto tiempo te quedás, y te busco el mejor lugar con disponibilidad real. ' +
            'Por ejemplo: <i>"Llego en 10 minutos a Palermo, me quedo 2 horas"</i>.',
          ['🎯 Recomendame un estacionamiento', USE_LOCATION, TODAY_RES, LAST_RES, 'Menú'],
        );
      } else if (!user && !isSupabaseConfigured()) {
        bot(
          hi + 'Puedo recomendarte la mejor cochera adaptada a tu destino y vehículo. <b>Iniciá sesión</b> para usar el asistente con IA, que tiene en cuenta tu ubicación, tu historial y tus beneficios.',
          ['Iniciar sesión', ...MAIN],
        );
      } else {
        bot(hi + `Puedo recomendarte la mejor cochera en tiempo real adaptada a tu destino y vehículo.`);
      }
    }
  };

  api.current = { open: openChat, send };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(text);
    setText('');
  };

  return (
    <div id="pk-root" className={`${open ? 'open' : ''} ${seen ? 'seen' : ''} ${tip && !open ? 'tip' : ''}`}>
      <div className="pk-tip" role="status">
        <button type="button" className="pk-tip-open" onClick={openChat}>
          {role === 'owner' ? '¡Hola! Soy ParkIA ✨ ¿Vemos cómo va tu garaje?' : role === 'admin' ? '¡Hola! Soy ParkIA ✨ ¿Te muestro el resumen del día?' : '¿Buscás cochera? ¡Soy ParkIA! ✨'}
        </button>
        <button
          type="button"
          className="pk-tip-x"
          aria-label="Cerrar sugerencia"
          onClick={() => {
            setTip(false);
            setSeen(true);
            sessionStorage.setItem('parkia_tip_closed', '1');
          }}
        >
          ×
        </button>
      </div>
      <button
        id="pk-fab"
        type="button"
        onClick={() => (open ? setOpen(false) : openChat())}
        aria-expanded={open}
        aria-label={open ? 'Cerrar asistente' : 'Abrir asistente PARKIA'}
      >
        <svg className="ic ic-b" width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" stroke="#A3E635" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="8" cy="11" r="1.4" fill="#D9F99D" />
          <circle cx="12" cy="11" r="1.4" fill="#D9F99D" />
          <circle cx="16" cy="11" r="1.4" fill="#D9F99D" />
        </svg>
        <svg className="ic ic-x" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#A3E635" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
        <em aria-hidden="true" />
      </button>
      <section id="pk-chat" className="chat" aria-label="Asistente PARKIA" aria-hidden={!open}>
        <div className="head">
          <div className="av">
            <img src={logo} alt="" />
            <i aria-hidden="true" />
          </div>
          <div>
            <b>PARKIA · Asistente IA</b>
            <small>Recomendaciones personalizadas · 24 h</small>
          </div>
          <button type="button" className="x" onClick={() => setOpen(false)} aria-label="Cerrar">
            ×
          </button>
        </div>
        <div
          id="pk-msgs"
          ref={listRef}
          aria-live="polite"
          onClick={(e) => {
            const target = e.target as HTMLElement;

            // Manejo de navegación directa desde los botones de los cards
            const nav = target.closest('[data-nav]')?.getAttribute('data-nav');
            if (nav) {
              setOpen(false);
              navigate(nav);
              return;
            }

            const q = target.closest('[data-q]')?.getAttribute('data-q');
            if (q && !flow.current) send(q);
          }}
        >
          {msgs.map((m) =>
            m.from === 'typing' ? (
              <div key={m.id} className="m b typing">
                <i />
                <i />
                <i />
              </div>
            ) : m.from === 'user' ? (
              <div key={m.id} className="m u">
                {m.text}
              </div>
            ) : (
              // Todo valor ingresado por el usuario se escapa con esc() antes de llegar acá.
              <div key={m.id} className="m b" dangerouslySetInnerHTML={{ __html: m.text }} />
            ),
          )}
        </div>
        <div id="pk-chips">
          {chips.map((c) => (
            <button key={c} type="button" onClick={() => send(c)}>
              {c}
            </button>
          ))}
        </div>
        <form id="pk-f" onSubmit={onSubmit}>
          <input
            id="pk-t"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Pedile a la IA o escribí tu consulta…"
            autoComplete="off"
            aria-label="Mensaje"
          />
          <button className="send" aria-label="Enviar" type="submit">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </form>
        <div className="note">
          💡 <b>ParkIA Advisor:</b> Te ayuda a comparar cocheras, precios y disponibilidad en tiempo real.
        </div>
      </section>
    </div>
  );
}
