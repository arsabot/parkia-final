import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Heart, Frown } from 'lucide-react';
import { Parking } from '../types';
import { parkingService } from '../services/parkingService';
import { useAuth } from '../context/AuthContext';
import { ParkingCard } from '../components/parking/ParkingCard';
import { EmptyState } from '../components/common/EmptyState';
import { BookingModal } from '../components/reservations/BookingModal';

export const FavoritesPage: React.FC = () => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [favorites, setFavorites] = useState<Parking[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingParking, setBookingParking] = useState<Parking | null>(null);

  const fetchFavorites = async () => {
    try {
      setLoading(true);
      const data = await parkingService.getFavorites();
      setFavorites(data.map((f) => f.parking));
    } catch (err) {
      console.error('Error fetching favorites', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/login');
      return;
    }
    if (isAuthenticated) {
      fetchFavorites();
    }
  }, [isAuthenticated, authLoading, navigate]);

  return (
    <div className="pk-bg min-h-screen py-10 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="pk-load">
          <h1 className="pk-title text-3xl sm:text-4xl flex items-center gap-3">
            <span className="pk-icon-tile sm"><Bookmark className="w-5 h-5" /></span>
            Mis Favoritos
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-2">
            Tus estacionamientos guardados para un acceso y reserva rápida.
          </p>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="pk-card h-36 rounded-3xl animate-pulse" />
            <div className="pk-card h-36 rounded-3xl animate-pulse" />
          </div>
        ) : favorites.length === 0 ? (
          <EmptyState
            icon={<Heart className="w-8 h-8 text-rose-500" />}
            title="Aún no tienes estacionamientos favoritos"
            description="Explora el mapa y haz click en el icono de corazón para guardar tus garages preferidos."
            actionText="Explorar estacionamientos"
            onAction={() => navigate('/search')}
          />
        ) : (
          <div className="pk-reveal space-y-4">
            {favorites.map((parking) => (
              <ParkingCard
                key={parking.id}
                parking={parking}
                onQuickBook={(p) => setBookingParking(p)}
              />
            ))}
          </div>
        )}
      </div>

      {bookingParking && (
        <BookingModal
          isOpen={!!bookingParking}
          onClose={() => setBookingParking(null)}
          parking={bookingParking}
        />
      )}
    </div>
  );
};
