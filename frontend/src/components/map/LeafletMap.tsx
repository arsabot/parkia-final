import React, { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Parking } from '../../types';
import { Star, Shield, Zap, ArrowRight, Navigation } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/core';

interface LeafletMapProps {
  parkings: Parking[];
  selectedParkingId?: number | null;
  onSelectParking?: (parking: Parking) => void;
  userCoords?: { lat: number; lng: number } | null;
  center?: [number, number];
  zoom?: number;
  darkTiles?: boolean;
  /** Texto del pin de origen (por defecto "Tu ubicación actual"). */
  userLabel?: string;
}

// Controller component to smoothly move map center
const MapController: React.FC<{
  center: [number, number];
  zoom: number;
  selectedParking?: Parking | null;
}> = ({ center, zoom, selectedParking }) => {
  const map = useMap();

  useEffect(() => {
    if (selectedParking) {
      map.flyTo(
        [selectedParking.latitude, selectedParking.longitude],
        Math.min(map.getZoom(), zoom + 1),
        {
          duration: 0.8,
        }
      );
    }
  }, [selectedParking, map, zoom]);

  return null;
};

// ---- Marcador de estacionamiento: pin con "P" (como la mayoría de los mapas) y el precio debajo.
// Se cachean los íconos para no recrearlos en cada render (así no se pierde el hover).
const PIN_PATH = 'M20 1.5C9.8 1.5 1.5 9.6 1.5 19.7c0 12.9 15.6 28.6 17.5 30.5a1.4 1.4 0 0 0 2 0c1.9-1.9 17.5-17.6 17.5-30.5C38.5 9.6 30.2 1.5 20 1.5z';
const iconCache = new Map<string, L.DivIcon>();
const priceFmt = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

function parkingPinIcon(parking: Parking, selected: boolean): L.DivIcon {
  const full = (parking.available_spaces ?? 1) <= 0;
  const price = priceFmt.format(Number(parking.price_per_hour));
  const key = `${price}|${selected ? 1 : 0}|${full ? 1 : 0}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const icon = L.divIcon({
    className: 'pkm-wrap',
    html: `<div class="pkm${selected ? ' active' : ''}${full ? ' full' : ''}">
      <span class="pkm-pulse"></span>
      <svg class="pkm-pin" viewBox="0 0 40 52" width="34" height="44" aria-hidden="true"><path d="${PIN_PATH}"/><text x="20" y="27.5" text-anchor="middle">P</text></svg>
      <span class="pkm-price">${price}${full ? ' · Completo' : ''}</span>
    </div>`,
    iconSize: [34, 66],
    iconAnchor: [17, 43],
    popupAnchor: [0, -40],
  });
  iconCache.set(key, icon);
  return icon;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  parkings,
  selectedParkingId,
  onSelectParking,
  userCoords,
  center = [-34.6037, -58.3816], // Default Buenos Aires
  zoom = 13,
  darkTiles = false,
  userLabel,
}) => {
  const { t } = useI18n();
  const selectedParking = parkings.find((p) => p.id === selectedParkingId);
  const tileStyle = 'voyager';
  const cartoKey = import.meta.env.VITE_CARTO_API_KEY;

  const userIcon = L.divIcon({
    className: 'custom-user-pin-wrapper',
    html: `<div class="custom-user-pin"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden shadow-inner border border-slate-200 dark:border-parkia-line-dark">
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        {/* CARTO pide API key; sin key se usan los mapas estándar de OpenStreetMap. */}
        <TileLayer
          className={darkTiles ? 'pk-map-dark-tiles' : ''}
          attribution={
            cartoKey
              ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
              : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          }
          url={
            cartoKey
              ? `https://{s}.basemaps.cartocdn.com/rastertiles/${tileStyle}/{z}/{x}/{y}{r}.png?key=${cartoKey}`
              : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
          }
          maxZoom={19}
        />

        <MapController
          center={center}
          zoom={zoom}
          selectedParking={selectedParking}
        />

        {/* User location pin */}
        {userCoords && (
          <Marker position={[userCoords.lat, userCoords.lng]} icon={userIcon}>
            <Popup>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 p-1">
                <Navigation className="w-3.5 h-3.5 text-[var(--pk-acc)]" />
                {userLabel ?? 'Tu ubicación actual'}
              </div>
            </Popup>
          </Marker>
        )}

        {/* Parking lot pins */}
        {parkings.map((p) => {
          const isSelected = p.id === selectedParkingId;
          return (
            <Marker
              key={p.id}
              position={[p.latitude, p.longitude]}
              icon={parkingPinIcon(p, isSelected)}
              zIndexOffset={isSelected ? 1000 : 0}
              eventHandlers={{
                click: () => {
                  if (onSelectParking) onSelectParking(p);
                },
              }}
            >
              <Popup className={`custom-popup ${darkTiles ? 'custom-popup-dark' : ''}`} maxWidth={300} minWidth={240}>
                <div className="p-1">
                  {p.image_url && (
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="w-full h-28 object-cover rounded-xl mb-2.5"
                    />
                  )}
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1 mb-1">{p.name}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mb-2">{p.address}</p>

                  <div className="flex items-center justify-between text-xs font-semibold mb-3">
                    <span className="text-brand-600 dark:text-brand-400 font-bold text-sm">
                      ${Number(p.price_per_hour).toLocaleString('es-AR')}/h
                    </span>
                    {p.reviews_count ? (
                      <span className="flex items-center gap-1 text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-md">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {p.rating}
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400 font-medium">{t('badge.noReviews')}</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-parkia-line-dark">
                    <span className="text-emerald-600 dark:text-parkia-lime font-medium">
                      {p.available_spaces > 0 ? `${p.available_spaces} libres` : 'Completo'}
                    </span>
                    <Link
                      to={`/parking/${p.id}`}
                      className="inline-flex items-center gap-1 font-bold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
                    >
                      Ver detalle <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};
