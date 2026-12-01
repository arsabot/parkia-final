import React, { useState, useEffect } from 'react';
import { 
  Car, 
  Plus, 
  Edit, 
  Trash2, 
  Check, 
  X, 
  MapPin, 
  Clock, 
  DollarSign, 
  Layers, 
  AlertTriangle,
  Search,
  Mail,
  UserCheck,
  AlertCircle
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Badge } from '../../components/common/Badge';
import { useToast } from '../../context/ToastContext';
import { parkingService } from '../../services/parkingService';
import { Parking } from '../../types';
import { isValidImageUrl } from '../../utils/securityValidation';
import { Pagination } from '../../components/common/Pagination';

export const AdminParkingsPage: React.FC = () => {
  const [parkings, setParkings] = useState<Parking[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingParking, setEditingParking] = useState<Parking | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Parking | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { success, error } = useToast();

  // Precios por hora de moto y bici: vacío = sin precio propio (se usa el de auto).
  const [twoWheelPrices, setTwoWheelPrices] = useState({ moto: '', bike: '' });

  // Form fields
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    city: 'Buenos Aires',
    latitude: -34.6037,
    longitude: -58.3816,
    description: '',
    phone: '',
    owner_email: '',
    price_per_hour: 4500,
    price_per_day: 25000,
    opening_time: '07:00:00',
    closing_time: '23:00:00',
    is_24_hours: false,
    capacity: 25,
    is_active: true,
    is_covered: true,
    has_security: true,
    has_ev_charging: false,
    has_disabled_access: true,
    has_car_wash: false,
    has_valet: false,
    image_url: 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800',
  });

  const fetchParkings = async () => {
    try {
      setLoading(true);
      const data = await parkingService.getParkings();
      setParkings(data);
    } catch (err) {
      console.error('Error fetching parkings', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParkings();
  }, []);

  const handleOpenCreate = () => {
    setEditingParking(null);
    setTwoWheelPrices({ moto: '', bike: '' });
    setFormData({
      name: '',
      address: '',
      city: 'Buenos Aires',
      latitude: -34.6037,
      longitude: -58.3816,
      description: '',
      phone: '',
      owner_email: '',
      price_per_hour: 4500,
      price_per_day: 25000,
      opening_time: '07:00:00',
      closing_time: '23:00:00',
      is_24_hours: false,
      capacity: 25,
      is_active: true,
      is_covered: true,
      has_security: true,
      has_ev_charging: false,
      has_disabled_access: true,
      has_car_wash: false,
      has_valet: false,
      image_url: 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: Parking) => {
    setEditingParking(p);
    setTwoWheelPrices({
      moto: p.price_per_hour_moto != null ? String(Number(p.price_per_hour_moto)) : '',
      bike: p.price_per_hour_bike != null ? String(Number(p.price_per_hour_bike)) : '',
    });
    setFormData({
      name: p.name,
      address: p.address,
      city: p.city,
      latitude: p.latitude,
      longitude: p.longitude,
      description: p.description,
      phone: p.phone,
      owner_email: p.owner_email || '',
      price_per_hour: Number(p.price_per_hour),
      price_per_day: Number(p.price_per_day || 15000),
      opening_time: p.opening_time,
      closing_time: p.closing_time,
      is_24_hours: p.is_24_hours,
      capacity: p.capacity,
      is_active: p.is_active,
      is_covered: p.is_covered,
      has_security: p.has_security,
      has_ev_charging: p.has_ev_charging,
      has_disabled_access: p.has_disabled_access,
      has_car_wash: p.has_car_wash,
      has_valet: p.has_valet,
      image_url: p.image_url,
    });
    setIsModalOpen(true);
  };

  const handleToggleActive = async (p: Parking) => {
    try {
      const updated = await parkingService.updateParking(p.id, { is_active: !p.is_active });
      setParkings((prev) => prev.map((item) => (item.id === p.id ? { ...item, is_active: updated.is_active } : item)));
      success(`Estacionamiento ${updated.is_active ? 'activado' : 'desactivado'} correctamente.`);
    } catch (err: any) {
      error(err.message || 'Error al actualizar estado');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.image_url) {
      const imgValidation = isValidImageUrl(formData.image_url);
      if (!imgValidation.valid) {
        error(imgValidation.error || 'La URL de la foto debe ser un enlace válido (.jpg, .jpeg o .png).');
        return;
      }
    }
    // Solo se mandan si tienen valor o si había uno que se borró (así no falla una base sin estas columnas).
    const prices: Partial<Parking> = {};
    if (twoWheelPrices.moto !== '' || editingParking?.price_per_hour_moto != null) prices.price_per_hour_moto = twoWheelPrices.moto === '' ? null : Number(twoWheelPrices.moto);
    if (twoWheelPrices.bike !== '' || editingParking?.price_per_hour_bike != null) prices.price_per_hour_bike = twoWheelPrices.bike === '' ? null : Number(twoWheelPrices.bike);
    const payload = { ...formData, ...prices };
    try {
      setIsSubmitting(true);
      if (editingParking) {
        const updated = await parkingService.updateParking(editingParking.id, payload);
        setParkings((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        success('Estacionamiento actualizado correctamente.');
      } else {
        const created = await parkingService.createParking(payload);
        setParkings((prev) => [created, ...prev]);
        success('Nuevo estacionamiento creado exitosamente.');
      }
      setIsModalOpen(false);
    } catch (err: any) {
      error(err.message || 'Error al guardar el estacionamiento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteCandidate) return;
    try {
      await parkingService.deleteParking(deleteCandidate.id);
      setParkings((prev) => prev.filter((item) => item.id !== deleteCandidate.id));
      success('Estacionamiento eliminado.');
      setDeleteCandidate(null);
    } catch (err: any) {
      error(err.message || 'Error al eliminar');
    }
  };

  const filteredParkings = parkings.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.city.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const paginatedParkings = filteredParkings.slice(
    (currentPage - 1) * pageSize,
    (currentPage - 1) * pageSize + pageSize
  );

  return (
    <div className="pk-bg min-h-screen py-8 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/50">
                Super Admin • Ariel
              </span>
              <span className="pk-eyebrow text-xs">
                Gestión Central de la Plataforma
              </span>
            </div>
            <h1 className="pk-title text-3xl sm:text-4xl">
              Alta y Baja de Estacionamientos
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Habilita o da de baja estacionamientos en la red, aprueba nuevos garajes, ajusta tarifas y administra la flota completa.
            </p>
          </div>

          <Button
            variant="primary"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="w-4 h-4" />}
            className="shadow-lg shadow-brand-500/25 font-bold"
          >
            Dar de Alta Nuevo Garaje
          </Button>
        </div>

        <div className="space-y-6">
            
            {/* Search Input */}
            <Input
              type="text"
              placeholder="Filtrar estacionamientos por nombre o dirección..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />

            {/* Tablet Portrait & Mobile Cards List (<lg) */}
            <div className="pk-card lg:hidden divide-y divide-slate-100 dark:divide-parkia-line-dark rounded-3xl overflow-hidden">
              {paginatedParkings.map((p) => (
                <div key={p.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.image_url || 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=100'}
                        alt=""
                        className="w-14 h-14 rounded-2xl object-cover shrink-0 shadow-sm"
                      />
                      <div>
                        <strong className="text-slate-900 dark:text-white block font-bold text-sm sm:text-base">{p.name}</strong>
                        <span className="text-xs text-slate-400 block">{p.address}</span>
                        {p.owner_email ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200/60 dark:border-teal-800/60 px-2 py-0.5 rounded-md mt-1">
                            <UserCheck className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                            <span>Dueño: {p.owner_email}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/60 dark:border-amber-800/50 px-2 py-0.5 rounded-md mt-1">
                            <AlertCircle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>Sin dueño asignado</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleActive(p)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                        p.is_active
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-parkia-line-dark'
                      }`}
                    >
                      {p.is_active ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>Activo</span>
                        </>
                      ) : (
                        <>
                          <X className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>Inactivo</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-parkia-page-dark p-3 rounded-2xl text-xs border border-slate-100 dark:border-parkia-line-dark">
                    <div>
                      <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">Tarifa/h</span>
                      <span className="font-bold text-slate-900 dark:text-white sm:text-sm">${Number(p.price_per_hour).toLocaleString('es-AR')}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">Capacidad</span>
                      <span className="font-bold text-slate-900 dark:text-white sm:text-sm">{p.capacity} plazas</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] font-bold uppercase tracking-wider">Horario</span>
                      <span className="font-bold text-slate-900 dark:text-white sm:text-sm">{p.is_24_hours ? '24hs' : `${p.opening_time?.slice(0, 5) || '08:00'}`}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-50 dark:border-parkia-line-dark">
                    <button
                      onClick={() => handleOpenEdit(p)}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit className="w-4 h-4" />
                      <span>Editar Garaje</span>
                    </button>
                    <button
                      onClick={() => setDeleteCandidate(p)}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>=lg) */}
            <div className="pk-card hidden lg:block rounded-3xl overflow-hidden">
              <div className="overflow-x-auto w-full">
                <table className="w-full min-w-[920px] text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-parkia-line-dark text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider bg-slate-50/50 dark:bg-parkia-navy/60">
                    <tr>
                      <th className="py-4 px-4">Estacionamiento</th>
                      <th className="py-4 px-3">Dueño Asignado</th>
                      <th className="py-4 px-3">Tarifa/h</th>
                      <th className="py-4 px-3">Horario</th>
                      <th className="py-4 px-3">Capacidad</th>
                      <th className="py-4 px-3">Estado</th>
                      <th className="py-4 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-parkia-line-dark text-slate-700 dark:text-slate-300 font-medium">
                    {paginatedParkings.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.image_url || 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=100'}
                              alt=""
                              className="w-10 h-10 rounded-xl object-cover shrink-0"
                            />
                            <div>
                              <strong className="text-slate-900 dark:text-white block font-bold text-sm">{p.name}</strong>
                              <span className="text-[11px] text-slate-400">{p.address}</span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          {p.owner_email ? (
                            <div>
                              <span className="font-bold text-slate-900 dark:text-white block text-xs">{p.owner_email}</span>
                              <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold">{p.owner_name || 'Operador'}</span>
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/50">
                              Sin asignar
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-white text-sm">
                          ${Number(p.price_per_hour).toLocaleString('es-AR')}
                        </td>

                        <td className="py-3 px-3">
                          {p.is_24_hours ? (
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">24 Horas</span>
                          ) : (
                            `${p.opening_time ? p.opening_time.slice(0, 5) : '08:00'} - ${p.closing_time ? p.closing_time.slice(0, 5) : '22:00'}`
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 dark:text-white">{p.capacity}</span> plazas
                        </td>

                        <td className="py-3 px-3">
                          <button
                            onClick={() => handleToggleActive(p)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                              p.is_active
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-parkia-line-dark hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {p.is_active ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                <span>Activo</span>
                              </>
                            ) : (
                              <>
                                <X className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                                <span>Inactivo</span>
                              </>
                            )}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEdit(p)}
                              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition-colors cursor-pointer"
                              title="Editar"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteCandidate(p)}
                              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                              title="Eliminar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination Controls */}
            {filteredParkings.length > 0 && (
              <div className="pt-2">
                <Pagination
                  currentPage={currentPage}
                  totalItems={filteredParkings.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                  }}
                  pageSizeOptions={[5, 10, 15]}
                  itemLabel="cocheras"
                />
              </div>
            )}

          </div>
        </div>

      {/* Modal: Create & Edit Parking */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingParking ? `Editar ${editingParking.name}` : 'Nuevo Estacionamiento'}
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: General Info */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-3 flex items-center gap-1.5">
              <Car className="w-4 h-4" aria-hidden="true" />
              <span>Información General del Garaje</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Nombre del Estacionamiento"
                required
                containerClassName="sm:col-span-2"
                placeholder="Ej: PARKIA Centro Premium"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />

              <Input
                label="Dirección"
                required
                placeholder="Av. Corrientes 1000"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />

              <Input
                label="Ciudad"
                required
                placeholder="Buenos Aires"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />

              <Input
                label="Teléfono de Contacto"
                placeholder="+54 11 4321-8899"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />

              <Input
                label="URL de Foto del Garaje"
                type="url"
                placeholder="https://images.unsplash.com/... o enlace a .jpg/.png"
                value={formData.image_url}
                onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                hint="Debe ser un enlace seguro a una imagen (.jpg, .jpeg o .png)."
              />

              <Input
                label="Correo del Dueño / Operador (Asignación)"
                type="email"
                containerClassName="sm:col-span-2"
                placeholder="ej: dueno@parkia.com o nuevo@garaje.com"
                value={formData.owner_email}
                onChange={(e) => setFormData({ ...formData, owner_email: e.target.value })}
                leftIcon={<Mail className="w-4 h-4 text-teal-600" />}
                hint="Al guardar, este garaje se asignará a la cuenta de este dueño para su gestión en tablets o móviles."
              />
            </div>
          </div>

          {/* Section 2: Pricing & Capacity */}
          <div className="pt-4 border-t border-slate-100 dark:border-parkia-line-dark">
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-3 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4" aria-hidden="true" />
              <span>Tarifas y Capacidad</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <Input
                label="Precio / Hora ($)"
                type="number"
                required
                min="0"
                value={formData.price_per_hour}
                onChange={(e) => setFormData({ ...formData, price_per_hour: Number(e.target.value) })}
              />

              <Input
                label="Precio / Estadía Día ($)"
                type="number"
                min="0"
                value={formData.price_per_day}
                onChange={(e) => setFormData({ ...formData, price_per_day: Number(e.target.value) })}
              />

              <Input
                label="Capacidad de Plazas"
                type="number"
                required
                min="1"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-3.5">
              <Input
                label="Precio / Hora moto ($)"
                type="number"
                min="0"
                placeholder="Igual que auto"
                value={twoWheelPrices.moto}
                onChange={(e) => setTwoWheelPrices((p) => ({ ...p, moto: e.target.value }))}
              />
              <Input
                label="Precio / Hora bici ($)"
                type="number"
                min="0"
                placeholder="Igual que auto"
                value={twoWheelPrices.bike}
                onChange={(e) => setTwoWheelPrices((p) => ({ ...p, bike: e.target.value }))}
              />
            </div>
          </div>

          {/* Section 3: Coordinates & Schedule */}
          <div className="pt-4 border-t border-slate-100 dark:border-parkia-line-dark">
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-3 flex items-center gap-1.5">
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>Coordenadas GPS y Horarios</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
              <Input
                label="Latitud GPS"
                type="number"
                step="any"
                required
                value={formData.latitude}
                onChange={(e) => setFormData({ ...formData, latitude: Number(e.target.value) })}
              />

              <Input
                label="Longitud GPS"
                type="number"
                step="any"
                required
                value={formData.longitude}
                onChange={(e) => setFormData({ ...formData, longitude: Number(e.target.value) })}
              />

              <Input
                label="Hora Apertura"
                type="time"
                disabled={formData.is_24_hours}
                value={formData.opening_time}
                onChange={(e) => setFormData({ ...formData, opening_time: e.target.value })}
              />

              <Input
                label="Hora Cierre"
                type="time"
                disabled={formData.is_24_hours}
                value={formData.closing_time}
                onChange={(e) => setFormData({ ...formData, closing_time: e.target.value })}
              />
            </div>
          </div>

          {/* Section 4: Amenities toggles */}
          <div className="pt-4 border-t border-slate-100 dark:border-parkia-line-dark">
            <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2.5">
              Comodidades, Servicios y Estado
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {[
                { key: 'is_24_hours', label: 'Abierto 24 Horas' },
                { key: 'is_covered', label: 'Techo Cubierto' },
                { key: 'has_security', label: 'Seguridad CCTV 24hs' },
                { key: 'has_ev_charging', label: 'Carga Autos Eléctricos' },
                { key: 'has_disabled_access', label: 'Acceso Discapacitados' },
                { key: 'is_active', label: 'Garaje Activo en Red' },
              ].map((item) => (
                <label 
                  key={item.key} 
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer select-none transition-all ${
                    (formData as any)[item.key]
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 font-bold'
                      : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!!(formData as any)[item.key]}
                    onChange={(e) => setFormData({ ...formData, [item.key]: e.target.checked })}
                    className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Section 5: Description */}
          <div className="pt-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Descripción Adicional
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Indicaciones para llegar, altura máxima de vehículos, etc."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-parkia-page-dark border border-slate-200 dark:border-parkia-line-dark rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white dark:focus:bg-parkia-page-dark transition-all"
            />
          </div>

          <div className="flex items-center gap-3 pt-4 border-t border-slate-100 dark:border-parkia-line-dark">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} className="flex-1">
              Cancelar
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting} className="flex-1 font-bold">
              {editingParking ? 'Guardar Cambios' : 'Crear Estacionamiento'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      {deleteCandidate && (
        <Modal
          isOpen={!!deleteCandidate}
          onClose={() => setDeleteCandidate(null)}
          title="Confirmar eliminación"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              ¿Estás seguro de que deseas eliminar <strong>{deleteCandidate.name}</strong>? Se borrarán todos sus espacios asociados y reservas históricas.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <Button variant="outline" onClick={() => setDeleteCandidate(null)} className="flex-1">
                Cancelar
              </Button>
              <Button variant="danger" onClick={handleDelete} className="flex-1 font-bold">
                Eliminar Definitivamente
              </Button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
};
