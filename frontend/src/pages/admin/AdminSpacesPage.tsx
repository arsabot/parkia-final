import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Grid, 
  Car, 
  Layers, 
  Plus, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Wrench,
  ScanLine,
  Filter,
  Check,
  X,
  Motorbike,
  Bike
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Badge } from '../../components/common/Badge';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { parkingService } from '../../services/parkingService';
import { Parking, ParkingSpace, SpaceStatus, SpaceType } from '../../types';
import { AccessibleSign } from '../../components/reservations/SpaceGrid';
import { spaceLabel } from '../../utils/space';

// Plaza de auto: cualquier tipo que no sea accesible, moto ni bici.
const isCarSpace = (s: ParkingSpace) => !['disabled', 'moto', 'bike'].includes(s.space_type);
const SpaceIcon = ({ type, className }: { type: SpaceType; className: string }) => {
  const Icon = type === 'moto' ? Motorbike : type === 'bike' ? Bike : Car;
  return <Icon className={className} aria-hidden="true" />;
};

export const AdminSpacesPage: React.FC = () => {
  const { isSuperAdmin, isOwner } = useAuth();
  const [parkings, setParkings] = useState<Parking[]>([]);
  const [selectedParkingId, setSelectedParkingId] = useState<number | null>(null);
  const [spaces, setSpaces] = useState<ParkingSpace[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedSpace, setSelectedSpace] = useState<ParkingSpace | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [newSpaceCode, setNewSpaceCode] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const { success, error } = useToast();

  useEffect(() => {
    const loadParkings = async () => {
      try {
        setLoading(true);
        const data = isOwner ? await parkingService.getMyParkings() : await parkingService.getParkings();
        setParkings(data);
        if (data.length > 0) {
          setSelectedParkingId(data[0].id);
        }
      } catch (err) {
        console.error('Error loading parkings', err);
      } finally {
        setLoading(false);
      }
    };
    loadParkings();
  }, [isOwner]);

  useEffect(() => {
    const loadSpaces = async () => {
      if (!selectedParkingId) return;
      try {
        const list = await parkingService.getSpaces(selectedParkingId);
        setSpaces(list);
      } catch (err) {
        console.error('Error loading spaces', err);
      }
    };
    loadSpaces();
  }, [selectedParkingId]);

  const handleSpaceClick = (space: ParkingSpace) => {
    setSelectedSpace(space);
    setIsStatusModalOpen(true);
  };

  const handleChangeStatus = async (status: SpaceStatus) => {
    if (!selectedSpace) return;
    try {
      const updated = await parkingService.updateSpaceStatus(selectedSpace.id, status);
      setSpaces((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      success(`Plaza ${selectedSpace.code} actualizada a ${updated.status_display}`);
      setIsStatusModalOpen(false);
    } catch (err: any) {
      error(err.message || 'Error al cambiar estado');
    }
  };

  const handleChangeType = async (spaceType: SpaceType) => {
    if (!selectedSpace || selectedSpace.space_type === spaceType) return;
    try {
      const updated = await parkingService.updateSpaceType(selectedSpace.id, spaceType);
      setSpaces((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      // La ventana queda abierta para poder cambiar también el estado
      setSelectedSpace(updated);
      const typeLabel: Partial<Record<SpaceType, string>> = { disabled: 'accesible', moto: 'de moto', bike: 'de bicicleta' };
      success(`Plaza ${selectedSpace.code} marcada como ${typeLabel[spaceType] ?? 'común'}`);
    } catch (err: any) {
      error(err.message || 'Error al cambiar el tipo de plaza');
    }
  };

  const handleAddSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParkingId || !newSpaceCode.trim()) return;

    try {
      const created = await parkingService.updateParking(selectedParkingId, {}); // or create space API
      // For MVP we can refresh spaces
      const list = await parkingService.getSpaces(selectedParkingId);
      setSpaces(list);
      success(`Plaza ${newSpaceCode.toUpperCase()} añadida`);
      setNewSpaceCode('');
      setIsAddModalOpen(false);
    } catch (err: any) {
      error('No se pudo añadir la plaza');
    }
  };

  const currentParking = parkings.find((p) => p.id === selectedParkingId);

  const countAvailable = spaces.filter((s) => s.status === 'available').length;
  const countOccupied = spaces.filter((s) => s.status === 'occupied').length;
  const countReserved = spaces.filter((s) => s.status === 'reserved').length;
  const countMaintenance = spaces.filter((s) => s.status === 'maintenance').length;

  const filteredSpaces = spaces.filter((s) => {
    if (filterStatus === 'all') return true;
    return s.status === filterStatus;
  });

  return (
    <div className="pk-bg min-h-screen py-8 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                isOwner 
                  ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/50' 
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50'
              }`}>
                {isOwner ? 'Panel Dueño de Garaje' : 'Super Administrador'}
              </span>
              <span className="pk-eyebrow text-xs">
                Monitoreo de Ocupación en Tiempo Real
              </span>
            </div>
            <h1 className="pk-title text-3xl sm:text-4xl">
              Gestión de Plazas Vacantes
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Visualiza en vivo los espacios libres, autos estacionados y modifica la disponibilidad con 1 toque.
            </p>
          </div>

          <Link to="/admin/gate">
            <Button
              variant="emerald"
              size="md"
              leftIcon={<ScanLine className="w-4 h-4" />}
              className="shadow-md shadow-emerald-500/20"
            >
              Ir a Cámara Escáner QR
            </Button>
          </Link>
        </div>

        <div className="space-y-6">
            
            {/* Garage Selector & Vacancy Counters */}
            <div className="pk-card rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="w-full sm:w-auto flex-1">
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  {isOwner && parkings.length <= 1 ? 'Garaje Asignado' : 'Estacionamiento Seleccionado'}
                </label>
                {isOwner && parkings.length <= 1 ? (
                  <div className="w-full sm:max-w-md bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl px-4 py-2.5 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-300 dark:ring-emerald-700" />
                      <div>
                        <h4 className="text-sm font-extrabold text-navy-900 dark:text-white leading-tight">
                          {currentParking?.name || parkings[0]?.name || 'Tu Garaje'}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          {currentParking?.address || parkings[0]?.address}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-extrabold bg-emerald-200/60 dark:bg-emerald-800/60 text-emerald-800 dark:text-emerald-200 px-2 py-0.5 rounded-full uppercase">
                      Tu Garaje
                    </span>
                  </div>
                ) : (
                  <select
                    value={selectedParkingId || ''}
                    onChange={(e) => setSelectedParkingId(Number(e.target.value))}
                    className="w-full sm:max-w-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-parkia-line-dark rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {parkings.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.address})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Status Counters */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setFilterStatus(filterStatus === 'available' ? 'all' : 'available')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                    filterStatus === 'available'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50 hover:bg-emerald-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${filterStatus === 'available' ? 'bg-white' : 'bg-emerald-500'}`} />
                  {countAvailable} Libres
                </button>
                <button
                  onClick={() => setFilterStatus(filterStatus === 'occupied' ? 'all' : 'occupied')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                    filterStatus === 'occupied'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-md'
                      : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/50 hover:bg-rose-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${filterStatus === 'occupied' ? 'bg-white' : 'bg-rose-500'}`} />
                  {countOccupied} Ocupados
                </button>
                <button
                  onClick={() => setFilterStatus(filterStatus === 'reserved' ? 'all' : 'reserved')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                    filterStatus === 'reserved'
                      ? 'bg-amber-600 text-white border-amber-600 shadow-md'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/50 hover:bg-amber-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${filterStatus === 'reserved' ? 'bg-white' : 'bg-amber-500'}`} />
                  {countReserved} Reservados
                </button>
                <button
                  onClick={() => setFilterStatus(filterStatus === 'maintenance' ? 'all' : 'maintenance')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                    filterStatus === 'maintenance'
                      ? 'bg-slate-700 text-white border-slate-700 shadow-md'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-parkia-line-dark hover:bg-slate-200'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${filterStatus === 'maintenance' ? 'bg-white' : 'bg-slate-400'}`} />
                  {countMaintenance} Taller
                </button>
              </div>
            </div>

            {/* Interactive Grid of Spaces */}
            <div className="pk-card rounded-3xl p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                    Cuadrícula de Plazas - {currentParking?.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Toca cualquier plaza para liberarla u ocuparla inmediatamente.
                  </p>
                </div>

                {filterStatus !== 'all' && (
                  <button
                    onClick={() => setFilterStatus('all')}
                    className="text-xs text-teal-600 dark:text-teal-400 font-bold hover:underline cursor-pointer"
                  >
                    Mostrar todas ({spaces.length})
                  </button>
                )}
              </div>

              {filteredSpaces.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  No hay plazas registradas con el filtro seleccionado.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
                  {filteredSpaces.map((space) => {
                    const isAvailable = space.status === 'available';
                    const isOccupied = space.status === 'occupied';
                    const isReserved = space.status === 'reserved';
                    const isMaintenance = space.status === 'maintenance';

                    return (
                      <button
                        key={space.id}
                        onClick={() => handleSpaceClick(space)}
                        className={`p-3.5 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-1.5 hover:scale-105 active:scale-95 shadow-sm group ${
                          isAvailable
                            ? 'bg-emerald-50/60 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                            : isOccupied
                            ? 'bg-rose-50/60 border-rose-300 text-rose-900 hover:bg-rose-100'
                            : isReserved
                            ? 'bg-amber-50/60 border-amber-300 text-amber-900 hover:bg-amber-100'
                            : 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <SpaceIcon type={space.space_type} className={`w-5 h-5 ${
                          isAvailable ? 'text-emerald-600' : isOccupied ? 'text-rose-600' : isReserved ? 'text-amber-600' : 'text-slate-400'
                        }`} />
                        <span className="font-extrabold text-sm tracking-wider">{space.code}</span>
                        <span className="text-[10px] font-semibold opacity-75 flex items-center gap-1">
                          {space.space_type === 'disabled' && (
                            <AccessibleSign className="w-4 h-4" fondo="text-plaza-simbolo" figura="text-plaza-simbolo-figura" />
                          )}
                          {space.floor}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>

      {/* Modal: Change Status */}
      {selectedSpace && (
        <Modal
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          title={`Plaza ${spaceLabel(selectedSpace.code, selectedSpace.floor)}${selectedSpace.space_type === 'disabled' ? ' · Accesible' : ''}`}
          maxWidth="sm"
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Tipo de plaza</p>
              <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="Tipo de plaza">
                <button
                  type="button"
                  role="radio"
                  onClick={() => handleChangeType('standard')}
                  aria-checked={isCarSpace(selectedSpace)}
                  className={`w-full p-3 min-h-[44px] rounded-xl border bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors ${
                    isCarSpace(selectedSpace) ? 'border-slate-400 dark:border-slate-500 ring-2 ring-slate-300 dark:ring-slate-600' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Car className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    <span>Común</span>
                  </span>
                  {isCarSpace(selectedSpace)
                    ? <Check className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    : <span className="w-3 h-3 rounded-full border-2 border-slate-300 dark:border-slate-600" />}
                </button>
                <button
                  type="button"
                  role="radio"
                  onClick={() => handleChangeType('disabled')}
                  aria-checked={selectedSpace.space_type === 'disabled'}
                  className={`w-full p-3 min-h-[44px] rounded-xl border bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-900 dark:text-blue-200 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors ${
                    selectedSpace.space_type === 'disabled' ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800' : 'border-blue-200 dark:border-blue-900/60'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <AccessibleSign className="w-4 h-4 shrink-0" fondo="text-plaza-simbolo" figura="text-plaza-simbolo-figura" />
                    <span>Accesible (personas con discapacidad)</span>
                  </span>
                  {selectedSpace.space_type === 'disabled'
                    ? <Check className="w-4 h-4 text-blue-700 dark:text-blue-300" aria-hidden="true" />
                    : <span className="w-3 h-3 rounded-full bg-parkia-blue" />}
                </button>
                <button
                  type="button"
                  role="radio"
                  onClick={() => handleChangeType('moto')}
                  aria-checked={selectedSpace.space_type === 'moto'}
                  className={`w-full p-3 min-h-[44px] rounded-xl border bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors ${
                    selectedSpace.space_type === 'moto' ? 'border-slate-400 dark:border-slate-500 ring-2 ring-slate-300 dark:ring-slate-600' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Motorbike className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    <span>Moto</span>
                  </span>
                  {selectedSpace.space_type === 'moto'
                    ? <Check className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    : <span className="w-3 h-3 rounded-full border-2 border-slate-300 dark:border-slate-600" />}
                </button>
                <button
                  type="button"
                  role="radio"
                  onClick={() => handleChangeType('bike')}
                  aria-checked={selectedSpace.space_type === 'bike'}
                  className={`w-full p-3 min-h-[44px] rounded-xl border bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors ${
                    selectedSpace.space_type === 'bike' ? 'border-slate-400 dark:border-slate-500 ring-2 ring-slate-300 dark:ring-slate-600' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Bike className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    <span>Bicicleta</span>
                  </span>
                  {selectedSpace.space_type === 'bike'
                    ? <Check className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    : <span className="w-3 h-3 rounded-full border-2 border-slate-300 dark:border-slate-600" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Las plazas accesibles solo las pueden reservar personas con credencial de discapacidad verificada. Las de moto y bicicleta solo se ofrecen a esos vehículos.
              </p>
            </div>

            <p className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider pt-2 border-t border-slate-100 dark:border-slate-800">Estado</p>
            <p className="text-xs text-slate-500 -mt-2">
              Selecciona el nuevo estado operativo para esta plaza:
            </p>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleChangeStatus('available')}
                className="w-full p-3 min-h-[44px] rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>Disponible (Libre para reservar)</span>
                </span>
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
              </button>

              <button
                type="button"
                onClick={() => handleChangeStatus('occupied')}
                className="w-full p-3 min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <X className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                  <span>Ocupado (Auto estacionado en garita)</span>
                </span>
                <span className="w-3 h-3 rounded-full bg-rose-500" />
              </button>

              <button
                type="button"
                onClick={() => handleChangeStatus('reserved')}
                className="w-full p-3 min-h-[44px] rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                  <span>Reservado (Bloqueado temporalmente)</span>
                </span>
                <span className="w-3 h-3 rounded-full bg-amber-500" />
              </button>

              <button
                type="button"
                onClick={() => handleChangeStatus('maintenance')}
                className="w-full p-3 min-h-[44px] rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  <span>Fuera de servicio / Mantenimiento</span>
                </span>
                <span className="w-3 h-3 rounded-full bg-slate-400" />
              </button>
            </div>

            <Button variant="outline" onClick={() => setIsStatusModalOpen(false)} className="w-full mt-2">
              Cerrar
            </Button>
          </div>
        </Modal>
      )}

    </div>
  );
};
