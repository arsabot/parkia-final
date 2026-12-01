import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  CalendarCheck, 
  Clock, 
  MapPin, 
  Layers, 
  Navigation, 
  XCircle, 
  CheckCircle2, 
  AlertTriangle,
  ArrowRight,
  Frown,
  Calendar,
  QrCode,
  Wallet,
  CreditCard,
  Banknote,
  Smartphone,
  Sparkles,
  Leaf
} from 'lucide-react';
import { Reservation } from '../types';
import { reservationService } from '../services/reservationService';
import { useGreenPoints } from '../hooks/useGreenPoints';
import { GreenPointsCard } from '../components/greenPoints/GreenPointsCard';
import { ParkForGoodModal } from '../components/greenPoints/ParkForGoodModal';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';
import { QRCodeDisplay } from '../components/common/QRCodeDisplay';
import { CancelReservationModal } from '../components/reservations/CancelReservationModal';
import { PaymentCheckoutModal, PaymentMethod } from '../components/reservations/PaymentCheckoutModal';
import { useToast } from '../context/ToastContext';
import { VehicleIcon } from '../components/vehicles/vehicleUi';
import confetti from 'canvas-confetti';
import { spaceLabel } from '../utils/space';

export const MyReservationsPage: React.FC = () => {
  const { isAuthenticated, isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { success, error } = useToast();

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  // Green Points compartidos con el navbar: se recargan al volver a la pestaña,
  // después de cancelar y cuando el operador registra la salida o finaliza la reserva.
  const { summary: greenPointsSummary, loading: gpLoading, refresh: refreshGreenPoints } = useGreenPoints(isAuthenticated && !isAdmin);
  const summaryLoading = gpLoading && !greenPointsSummary;
  const [isParkForGoodModalOpen, setIsParkForGoodModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'active' | 'past'>('active');
  const [selectedForCancel, setSelectedForCancel] = useState<Reservation | null>(null);
  const [selectedForQr, setSelectedForQr] = useState<Reservation | null>(null);
  const [selectedForPayment, setSelectedForPayment] = useState<Reservation | null>(null);
  const [reservationsPage, setReservationsPage] = useState<number>(1);
  const [reservationsPageSize, setReservationsPageSize] = useState<number>(5);

  useEffect(() => {
    setReservationsPage(1);
  }, [activeTab]);

  const fetchReservations = async () => {
    try {
      setLoading(true);
      const data = await reservationService.getReservations();
      setReservations(data);
    } catch (err) {
      console.error('Error fetching reservations', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentComplete = async (details: { method: PaymentMethod; status: 'paid' | 'pending' }) => {
    if (!selectedForPayment) return;
    try {
      const updated = await reservationService.updatePayment(selectedForPayment.id, details.method, details.status);
      setReservations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedForPayment(null);
      confetti({ particleCount: 110, spread: 75 });
      success('¡Pago procesado con éxito!');
    } catch (err: any) {
      error(err.message || 'Error al procesar el pago.');
    }
  };

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/login');
      return;
    }
    if (isAuthenticated) {
      fetchReservations();
    }
  }, [isAuthenticated, authLoading, navigate]);

  const activeReservations = reservations.filter(
    (r) => r.status === 'confirmed' || r.status === 'pending'
  );
  const pastReservations = reservations.filter(
    (r) => r.status === 'completed' || r.status === 'cancelled'
  );

  const displayedList = activeTab === 'active' ? activeReservations : pastReservations;
  const nextReservation = activeReservations[0] || null;

  const handleReservationCancelled = (updated: Reservation) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === updated.id ? updated : r))
    );
    refreshGreenPoints();
  };

  return (
    <div className="pk-bg min-h-screen py-10 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Header */}
        <div className="pk-load">
          <h1 className="pk-title text-3xl sm:text-4xl">
            Mis Reservas
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-2">
            Gestiona tus plazas de estacionamiento reservadas y revisa tu historial.
          </p>
        </div>

        {/* Featured Card: Next Reservation */}
        {nextReservation && (
          <div className="bg-gradient-to-tr from-brand-50 via-white to-white dark:from-slate-950 dark:via-slate-900 dark:to-brand-950 border border-slate-200 dark:border-0 text-slate-900 dark:text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-500/30">
                    Próxima Reserva
                  </span>
                  {nextReservation.payment_status === 'paid' ? (
                    <span className="text-[11px] font-extrabold uppercase bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                      ✓ Pago Acreditado ({nextReservation.payment_method || 'Mercado Pago'})
                    </span>
                  ) : nextReservation.payment_method === 'Efectivo' ? (
                    <span className="text-[11px] font-extrabold uppercase bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                      Pago en Garita
                    </span>
                  ) : (
                    <span className="text-[11px] font-extrabold uppercase bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                      Pago Pendiente
                    </span>
                  )}
                </div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                  {nextReservation.parking_name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mt-1">
                  <MapPin className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                  {nextReservation.parking_address}, {nextReservation.parking_city}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block">Código</span>
                <span className="font-mono text-xl font-black text-amber-700 dark:text-amber-300">
                  {nextReservation.booking_code}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-100 dark:bg-white/10 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-white/15 mb-6 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Fecha:</span>
                <strong className="text-slate-900 dark:text-white text-sm">{nextReservation.date}</strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Horario:</span>
                <strong className="text-slate-900 dark:text-white text-sm">
                  {nextReservation.start_time.slice(0, 5)} - {nextReservation.end_time.slice(0, 5)} hs
                </strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Plaza:</span>
                <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                  {spaceLabel(nextReservation.space_code, nextReservation.space_floor)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Total estimado:</span>
                <strong className="text-slate-900 dark:text-white text-sm">
                  ${Number(nextReservation.total_price).toLocaleString('es-AR')}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {nextReservation.status === 'confirmed' && nextReservation.payment_status !== 'paid' && nextReservation.payment_method !== 'Efectivo' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setSelectedForPayment(nextReservation)}
                    leftIcon={<Wallet className="w-4 h-4" />}
                    className="bg-[#009EE3] hover:bg-[#0081B8] text-white shadow-md cursor-pointer"
                  >
                    Pagar con Mercado Pago
                  </Button>
                )}

                <Button
                  variant="emerald"
                  size="sm"
                  leftIcon={<QrCode className="w-4 h-4" />}
                  onClick={() => setSelectedForQr(nextReservation)}
                >
                  Ver Pase QR
                </Button>

                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${nextReservation.parking_name} ${nextReservation.parking_address}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="secondary" size="sm" leftIcon={<Navigation className="w-4 h-4" />}>
                    GPS
                  </Button>
                </a>
              </div>

              <button
                onClick={() => setSelectedForCancel(nextReservation)}
                className="max-sm:min-h-[44px] max-sm:inline-flex max-sm:items-center text-xs font-semibold text-rose-700 dark:text-rose-300 hover:text-rose-800 dark:hover:text-rose-100 transition-colors"
              >
                Cancelar reserva
              </button>
            </div>
          </div>
        )}

        {/* Green Points: franja compacta (el detalle está en Mi perfil) */}
        {!isAdmin && (
          <div id="green-points" className="scroll-mt-28">
            <GreenPointsCard
              summary={greenPointsSummary}
              loading={summaryLoading}
              onOpenInfoModal={() => setIsParkForGoodModalOpen(true)}
            />
          </div>
        )}

        {/* Tab switcher */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-parkia-line-dark pb-3">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 max-sm:min-h-[44px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'active'
                ? 'bg-[var(--pk-acc)] text-[var(--pk-on-acc)] shadow-md shadow-brand-500/25'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-[var(--pk-acc)]'
            }`}
          >
            Activas ({activeReservations.length})
          </button>
          <button
            onClick={() => setActiveTab('past')}
            className={`px-4 py-2 max-sm:min-h-[44px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'past'
                ? 'bg-[var(--pk-acc)] text-[var(--pk-on-acc)] shadow-md shadow-brand-500/25'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-[var(--pk-acc)]'
            }`}
          >
            Historial ({pastReservations.length})
          </button>
        </div>

        {/* List of Reservations */}
        {loading ? (
          <div className="space-y-4">
            <div className="pk-card h-32 rounded-3xl animate-pulse" />
            <div className="pk-card h-32 rounded-3xl animate-pulse" />
          </div>
        ) : displayedList.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck className="w-8 h-8" />}
            title={activeTab === 'active' ? 'No tienes reservas activas' : 'No hay historial de reservas'}
            description="Encuentra un estacionamiento en la zona que deseas y resérvalo con antelación."
            actionText="Buscar estacionamiento"
            onAction={() => navigate('/search')}
          />
        ) : (
          <div className="pk-reveal space-y-4">
            {displayedList
              .slice((reservationsPage - 1) * reservationsPageSize, reservationsPage * reservationsPageSize)
              .map((res) => (
              <div
                key={res.id}
                className="pk-card pk-card-hover rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                      #{res.booking_code}
                    </span>
                    <Badge variant={res.status as any}>{res.status_display}</Badge>
                    {res.payment_method && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {res.payment_method}
                      </span>
                    )}
                    {res.payment_status === 'refunded' ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        ↩ Reembolsado
                      </span>
                    ) : res.payment_status === 'paid' ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        ✓ Pagado
                      </span>
                    ) : res.payment_method === 'Efectivo' ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        En garita
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                        Pendiente
                      </span>
                    )}

                    {/* Park for Good: Check-in Badge (F3) */}
                    {(res.has_check_in || res.check_in_time) && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                        <Leaf className="w-3 h-3 text-emerald-500" />
                        Check-in validado • +10 Green Points
                      </span>
                    )}

                    {/* Park for Good: 10% Discount Badge (F3) */}
                    {res.green_points_discount && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-300 dark:border-teal-800 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-teal-500" />
                        Descuento 10% Green Points (-${res.green_points_discount.discount_amount})
                      </span>
                    )}
                  </div>

                  <h4 className="text-lg font-bold text-slate-900 dark:text-white">{res.parking_name}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                    {res.parking_address}, {res.parking_city}
                  </p>

                  <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700 dark:text-slate-300 pt-2">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      {res.date}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      {res.start_time.slice(0, 5)} - {res.end_time.slice(0, 5)} hs
                    </span>
                    <span className="flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      Plaza: <strong>{res.space_code}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <VehicleIcon type={res.vehicle_type ?? 'car'} className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      {res.vehicle_plate || 'Sin patente'}
                    </span>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 dark:border-parkia-line-dark shrink-0">
                  <div className="text-left sm:text-right">
                    <span className="text-[11px] text-slate-400 font-medium block">Total</span>
                    <span className="text-lg font-black text-slate-900 dark:text-white">
                      ${Number(res.total_price).toLocaleString('es-AR')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-2">
                    {res.status === 'confirmed' && res.payment_status !== 'paid' && res.payment_method !== 'Efectivo' && (
                      <button
                        onClick={() => setSelectedForPayment(res)}
                        className="inline-flex items-center gap-1.5 max-sm:min-h-[44px] text-xs font-bold text-white bg-[#009EE3] hover:bg-[#0081B8] px-3 py-1.5 rounded-xl transition-colors shadow-xs cursor-pointer"
                        title="Pagar con Mercado Pago"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        Pagar
                      </button>
                    )}

                    <button
                      onClick={() => setSelectedForQr(res)}
                      className="inline-flex items-center gap-1.5 max-sm:min-h-[44px] text-xs font-bold text-navy-900 dark:text-white hover:text-[var(--pk-acc)] dark:hover:text-[var(--pk-acc)] bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
                      title="Ver código QR"
                    >
                      <QrCode className="w-3.5 h-3.5 text-teal-600 dark:text-[var(--pk-acc)]" />
                      QR
                    </button>

                    {res.status === 'completed' && (
                      <Link
                        to={`/parking/${res.parking}#resenas`}
                        className="inline-flex items-center gap-1.5 max-sm:min-h-[44px] text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800 transition-colors"
                        title="Contá qué te pareció este estacionamiento"
                      >
                        ★ Dejar reseña
                      </Link>
                    )}

                    {res.status === 'confirmed' && (
                      <button
                        onClick={() => setSelectedForCancel(res)}
                        className="max-sm:min-h-[44px] text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Controles de paginación (5, 10, 15) */}
            <Pagination
              currentPage={reservationsPage}
              totalItems={displayedList.length}
              pageSize={reservationsPageSize}
              onPageChange={setReservationsPage}
              onPageSizeChange={setReservationsPageSize}
              pageSizeOptions={[5, 10, 15]}
              itemLabel="reservas"
            />
          </div>
        )}

      </div>

      {/* QR Code Modal for Driver */}
      {selectedForQr && (
        <Modal
          isOpen={!!selectedForQr}
          onClose={() => setSelectedForQr(null)}
          title={`Pase Digital • #${selectedForQr.booking_code}`}
          maxWidth="sm"
        >
          <div className="text-center space-y-4">
            <QRCodeDisplay
              value={selectedForQr.booking_code}
              size={200}
              title="Escaneo en Garita / Molinete"
            />
            
            <div className="bg-slate-100/90 dark:bg-parkia-page-dark p-4 rounded-2xl border border-slate-200 dark:border-parkia-line-dark text-left text-xs space-y-2.5 shadow-xs">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200/80 dark:border-parkia-line-dark">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">Estacionamiento</span>
                <span className="text-slate-900 dark:text-white font-extrabold text-right max-w-[62%] truncate">
                  {selectedForQr.parking_name}
                </span>
              </div>

              <div className="flex justify-between items-center pb-2 border-b border-slate-200/80 dark:border-parkia-line-dark">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">Vehículo / Patente</span>
                <span className="font-mono text-slate-900 dark:text-white font-extrabold px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {selectedForQr.vehicle_plate || 'Sin patente'}
                </span>
              </div>

              <div className="flex justify-between items-center pb-2 border-b border-slate-200/80 dark:border-parkia-line-dark">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">Fecha y Horario</span>
                <span className="text-slate-900 dark:text-white font-bold text-right">
                  {selectedForQr.date} • {selectedForQr.start_time.slice(0, 5)} - {selectedForQr.end_time.slice(0, 5)} hs
                </span>
              </div>

              <div className="flex justify-between items-center pt-0.5">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">Plaza Asignada</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-extrabold border border-emerald-300 dark:border-emerald-800">
                  {selectedForQr.space_code}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
              Presentá este código al ingresar o salir. El operador o lector registrará automáticamente tu estadía y pago.
            </p>
          </div>
        </Modal>
      )}

      {/* Cancel Modal Instance */}
      {selectedForCancel && (
        <CancelReservationModal
          isOpen={!!selectedForCancel}
          onClose={() => setSelectedForCancel(null)}
          reservation={selectedForCancel}
          onCancelled={handleReservationCancelled}
        />
      )}

      {/* Payment Checkout Modal for Driver */}
      {selectedForPayment && (
        <PaymentCheckoutModal
          isOpen={!!selectedForPayment}
          onClose={() => setSelectedForPayment(null)}
          method={(selectedForPayment.payment_method as PaymentMethod) || 'Mercado Pago'}
          amount={Number(selectedForPayment.total_price)}
          parkingName={selectedForPayment.parking_name}
          durationHours={Number(selectedForPayment.total_hours)}
          onPaymentSuccess={handlePaymentComplete}
        />
      )}
      {/* Park for Good Presentation Modal */}
      <ParkForGoodModal
        isOpen={isParkForGoodModalOpen}
        onClose={() => setIsParkForGoodModalOpen(false)}
      />
    </div>
  );
};
