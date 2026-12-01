import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  MapPin, 
  Navigation, 
  SlidersHorizontal, 
  Map as MapIcon, 
  List, 
  Frown,
  Sparkles
} from 'lucide-react';
import { Parking, SearchFilters } from '../types';
import { parkingService } from '../services/parkingService';
import { LeafletMap } from '../components/map/LeafletMap';
import { ParkingCard } from '../components/parking/ParkingCard';
import { FilterSidebar } from '../components/parking/FilterSidebar';
import { ParkingCardSkeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';
import { BookingModal } from '../components/reservations/BookingModal';
import { Pagination } from '../components/common/Pagination';
import { GuidedMatchModal } from '../components/parking/GuidedMatchModal';
import { getMatchReasons } from '../services/matchReasonsService';
import { AMENITIES, applyMatching, prefsFromFilters, prefsFromSearch, prefsToSearch, type MatchPrefs, type MatchedParking } from '../utils/matching';
import '../components/parking/guidedMatch.css';
import { useTheme } from '../context/ThemeContext';
import '../styles/search-page.css';
import { useI18n } from '../i18n/core';
import { hourlyPriceForVehicle } from '../utils/vehicles';
import { amenityLabelKey } from '../i18n/matching';

const SEARCH_TYPEWRITER_PHRASES = [
  '¿A dónde vas?',
  'Av. Corrientes 1200',
  'Obelisco',
  'Palermo Soho',
  'Estadio Monumental',
  'Aeroparque',
];
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// Filtros equivalentes a las respuestas del matching (solo se exigen los servicios pedidos).
const filtersFromPrefs = (prefs: MatchPrefs): SearchFilters => ({
  search: '',
  lat: prefs.lat,
  lng: prefs.lng,
  sort_by: 'recommended',
  max_price: prefs.max_price,
  max_distance: prefs.lat != null ? prefs.max_distance : undefined,
  ...Object.fromEntries(AMENITIES.map((a) => [a.key, prefs.needs.includes(a.key) ? true : undefined])),
});

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDark } = useTheme();
  const { t, locale, lang } = useI18n();
  // El buscador que se escribe solo arranca con "¿A dónde vas?" en el idioma elegido.
  const whereToRef = useRef(t('search.whereTo'));
  useEffect(() => {
    whereToRef.current = t('search.whereTo');
  }, [t]);
  const placeLabel = (d: string) => (d === 'Mi ubicación' ? t('search.myLocation') : d);

  // URL state
  const initialSearch = searchParams.get('q') || '';
  const initialLat = searchParams.get('lat') ? Number(searchParams.get('lat')) : undefined;
  const initialLng = searchParams.get('lng') ? Number(searchParams.get('lng')) : undefined;
  // Matching guiado: las respuestas viajan en la URL (?match=1&max_price=…), por ejemplo desde el chatbot.
  const initialMatch = prefsFromSearch(searchParams);
  const [matchPrefs, setMatchPrefs] = useState<MatchPrefs | null>(initialMatch);
  const [matchOpen, setMatchOpen] = useState(searchParams.get('matching') === 'open');

  const [parkings, setParkings] = useState<Parking[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [animatedSearch, setAnimatedSearch] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION_QUERY).matches
      ? t('search.whereTo')
      : ''
  );
  const typingPaused = useRef(Boolean(initialSearch));
  const [selectedParkingId, setSelectedParkingId] = useState<number | null>(null);
  const [activeBookingParking, setActiveBookingParking] = useState<Parking | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  // Pagination state (5, 10 o 15 para evitar scroll infinito)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // View mode for mobile (list or map)
  const [viewMode, setViewMode] = useState<'split' | 'list' | 'map'>('split');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Filters
  const [filters, setFilters] = useState<SearchFilters>(() =>
    initialMatch
      ? filtersFromPrefs(initialMatch)
      : {
          search: initialSearch,
          lat: initialLat,
          lng: initialLng,
          sort_by: 'recommended',
          max_price: undefined,
          max_distance: undefined,
          is_covered: undefined,
          has_security: undefined,
          has_ev_charging: undefined,
          has_disabled_access: undefined,
          is_24_hours: undefined,
        }
  );

  const loadParkings = async () => {
    try {
      setLoading(true);
      const data = await parkingService.getParkings(filters);
      setParkings(data);
    } catch (err) {
      console.error('Error al cargar estacionamientos', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadParkings();
    setCurrentPage(1);
  }, [filters]);

  // "Recomendados": deja los que cumplen lo pedido y los ordena por puntaje de matching.
  const displayed: Array<Parking | MatchedParking> = useMemo(
    () => (filters.sort_by === 'recommended' ? applyMatching(parkings, matchPrefs ?? prefsFromFilters(filters)) : parkings),
    [parkings, filters, matchPrefs]
  );

  // Sello de ParkIA: el mejor recomendado con lugar libre (orden "Recomendados", primera página).
  // En el mapa, con moto o bici, cada pin muestra el precio y los lugares de ese tipo.
  const mapParkings = useMemo(() => {
    const vt = filters.vehicle_type;
    if (!vt) return displayed;
    return displayed.map((p) => ({
      ...p,
      price_per_hour: hourlyPriceForVehicle(p, vt),
      available_spaces: (vt === 'moto' ? p.available_moto_spaces : p.available_bike_spaces) ?? 0,
    }));
  }, [displayed, filters.vehicle_type]);

  // Matching con Gemini: con las respuestas de "Encontrá tu lugar ideal", los mejores candidatos (con lugar)
  // van al backend y Gemini escribe una frase por cada uno. Mientras tanto se muestra
  // "ParkIA está eligiendo tu lugar…". Si no responde a tiempo, quedan los motivos del algoritmo.
  const [aiReasons, setAiReasons] = useState<Record<number, string>>({});
  const [aiChoosing, setAiChoosing] = useState(false);
  const aiCandidates = useMemo(
    () => (matchPrefs ? (displayed.filter((p) => 'match_score' in p && (p.available_spaces ?? 0) > 0) as MatchedParking[]).slice(0, 4) : []),
    [displayed, matchPrefs]
  );
  const aiKey = matchPrefs && !loading ? `${JSON.stringify(matchPrefs)}|${lang}|${aiCandidates.map((p) => p.id).join(',')}` : '';
  useEffect(() => {
    if (!aiKey || !matchPrefs) {
      setAiReasons({});
      setAiChoosing(false);
      return;
    }
    let alive = true;
    setAiChoosing(true);
    getMatchReasons(matchPrefs, aiCandidates, lang).then((r) => {
      if (!alive) return;
      setAiReasons(r);
      setAiChoosing(false);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiKey]);

  const aiPick = useMemo(() => {
    if (filters.sort_by !== 'recommended' || currentPage !== 1) return null;
    const top = displayed.find((p) => (p.available_spaces ?? 0) > 0);
    if (!top) return null;
    const reasons = 'match_reasons' in top ? top.match_reasons.filter((r) => !r.startsWith('Completo')) : [];
    return { id: top.id, reason: aiReasons[top.id] ?? reasons[0] ?? '' };
  }, [displayed, filters.sort_by, currentPage, aiReasons]);

  const paginatedParkings = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return displayed.slice(startIndex, startIndex + pageSize);
  }, [displayed, currentPage, pageSize]);

  const applyMatch = (prefs: MatchPrefs) => {
    setMatchOpen(false);
    setMatchPrefs(prefs);
    setSearchTerm('');
    setFilters(filtersFromPrefs(prefs));
    setSearchParams(prefsToSearch(prefs), { replace: true });
  };

  const clearMatch = () => {
    setMatchPrefs(null);
    setSearchParams({}, { replace: true });
    setFilters({ search: '', sort_by: 'recommended' });
  };

  // Si se tocan los filtros a mano, el matching deja de estar activo (los filtros mandan).
  const handleFiltersChange = (f: SearchFilters) => {
    setFilters(f);
    if (matchPrefs) {
      setMatchPrefs(null);
      setSearchParams({}, { replace: true });
    }
  };

  const handleSelectParking = (p: Parking) => {
    setSelectedParkingId(p.id);
    const index = displayed.findIndex((item) => item.id === p.id);
    if (index !== -1) {
      const targetPage = Math.floor(index / pageSize) + 1;
      if (targetPage !== currentPage) {
        setCurrentPage(targetPage);
      }
    }
  };

  useEffect(() => {
    let phraseIndex = 0;
    let characterIndex = 0;
    let deleting = false;
    let timer = 0;

    const typeNextCharacter = () => {
      if (typingPaused.current) {
        timer = window.setTimeout(typeNextCharacter, 100);
        return;
      }

      const phrase = phraseIndex === 0 ? whereToRef.current : SEARCH_TYPEWRITER_PHRASES[phraseIndex];
      let delay = deleting ? 35 : 75;

      if (!deleting) {
        characterIndex += 1;
        if (characterIndex >= phrase.length) {
          characterIndex = phrase.length;
          deleting = true;
          delay = 1500;
        }
      } else {
        characterIndex -= 1;
        if (characterIndex <= 0) {
          characterIndex = 0;
          deleting = false;
          phraseIndex = (phraseIndex + 1) % SEARCH_TYPEWRITER_PHRASES.length;
          delay = 350;
        }
      }

      setAnimatedSearch(phrase.slice(0, characterIndex));
      timer = window.setTimeout(typeNextCharacter, delay);
    };

    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      return;
    }

    timer = window.setTimeout(typeNextCharacter, 900);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchTerm.trim() }));
  };

  const handleUseMyLocation = () => {
    if (navigator.geolocation) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setIsLocating(false);
          setFilters((prev) => ({
            ...prev,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            sort_by: 'closest',
          }));
        },
        () => {
          setIsLocating(false);
          // Fallback to Buenos Aires center
          setFilters((prev) => ({
            ...prev,
            lat: -34.6037,
            lng: -58.3816,
            sort_by: 'closest',
          }));
        }
      );
    }
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    typingPaused.current = false;
    if (matchPrefs) {
      setMatchPrefs(null);
      setSearchParams({}, { replace: true });
    }
    setFilters({
      search: '',
      sort_by: 'recommended',
    });
  };

  const userCoords = useMemo(() => {
    if (filters.lat && filters.lng) {
      return { lat: filters.lat, lng: filters.lng };
    }
    return null;
  }, [filters.lat, filters.lng]);
  return (
    <div className="pk-search-page min-h-[calc(100vh-5rem)] flex flex-col transition-colors">
      <div className="pk-search-page__stars" aria-hidden="true" />
      
      {/* Top Search Bar & Controls */}
      <div className="pk-search-toolbar bg-white dark:bg-parkia-navy sticky top-16 sm:top-20 z-30 py-3.5">
        <div className="max-w-7xl xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3">
          
          {/* Search form */}
          <form onSubmit={handleSearchSubmit} className="pk-search-hero-form">
            <label className="pk-search-hero-label" htmlFor="parking-destination">
              <MapPin className="pk-search-hero-pin" aria-hidden="true" />
              <span className="pk-search-hero-input-wrap">
                <input
                  id="parking-destination"
                  type="text"
                  value={searchTerm}
                  autoComplete="off"
                  aria-label={t('search.whereTo')}
                  onFocus={() => {
                    typingPaused.current = true;
                    setAnimatedSearch('');
                  }}
                  onBlur={() => {
                    typingPaused.current = searchTerm.length > 0;
                  }}
                  onChange={(event) => {
                    typingPaused.current = true;
                    setAnimatedSearch('');
                    setSearchTerm(event.target.value);
                  }}
                  className="pk-search-hero-input"
                />
                {!searchTerm && (
                  <span className="pk-search-hero-typing" aria-hidden="true">
                    {animatedSearch}
                    <span className="pk-search-hero-caret" />
                  </span>
                )}
              </span>
              <button
                type="button"
                className="pk-search-hero-geo"
                onClick={handleUseMyLocation}
                disabled={isLocating}
                title={t('search.useLocation')}
                aria-label={t('search.useLocation')}
              >
                <Navigation className={isLocating ? 'pk-search-hero-geo-spin' : ''} aria-hidden="true" />
                <span>{t('search.nearMe')}</span>
              </button>
            </label>
            <button type="submit" className="pk-search-hero-submit">
              {t('search.searchBtn')}
            </button>
          </form>

          {/* Controls: Filter modal toggle + Mobile view switch */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end">
            <button
              onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
              className="lg:hidden flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-parkia-line-dark bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              aria-expanded={mobileFilterOpen}
              aria-label={t('search.openFilters')}
            >
              <SlidersHorizontal className="w-4 h-4 text-brand-600 dark:text-brand-400" aria-hidden="true" />
              <span>{t('search.filters')}</span>
            </button>

            {/* Mobile View Switcher (List vs Map) */}
            <div className="lg:hidden flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl" role="group" aria-label={t('search.resultsView')}>
              <button
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list' || viewMode === 'split'}
                className={`flex items-center gap-1.5 min-h-[38px] max-sm:min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  viewMode === 'list' || viewMode === 'split' ? 'bg-white dark:bg-slate-700 text-navy-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('search.list')}</span>
              </button>
              <button
                onClick={() => setViewMode('map')}
                aria-pressed={viewMode === 'map'}
                className={`flex items-center gap-1.5 min-h-[38px] max-sm:min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  viewMode === 'map' ? 'bg-white dark:bg-slate-700 text-navy-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('search.map')}</span>
              </button>
            </div>

            <div className="hidden lg:block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('search.showing')} <strong className="pk-search-result-count text-navy-900 dark:text-white font-extrabold">{displayed.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}-{Math.min(currentPage * pageSize, displayed.length)}</strong> {t('search.of')} <strong className="pk-search-result-count text-navy-900 dark:text-white font-extrabold">{displayed.length}</strong> {t('search.garages')}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="pk-search-page__content max-w-7xl xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full">
        
        {/* Mobile Filter Drawer */}
        {mobileFilterOpen && (
          <div className="lg:hidden mb-6 animate-fade-in">
            <FilterSidebar
              filters={filters}
              onChange={handleFiltersChange}
              onReset={handleResetFilters}
              className="pk-search-filter"
            />
          </div>
        )}

        {/* Matching guiado (celular y tablet) */}
        <div className="lg:hidden mb-4">
          <button type="button" className="pkg-launch" onClick={() => setMatchOpen(true)}>
            <span className="pk-icon-tile sm"><Sparkles size={18} /></span>
            <span><b>{t('search.idealTitle')} <em className="pkg-ia">{t('search.ia')}</em></b><small>{t('search.idealMobile')}</small></span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
          
          {/* Desktop Left Column: Filters Sidebar (3 cols) */}
          <div className="hidden lg:block lg:col-span-4 xl:col-span-3">
            <div className="sticky top-28 space-y-4">
              <button type="button" className="pkg-launch" onClick={() => setMatchOpen(true)}>
                <span className="pk-icon-tile sm"><Sparkles size={18} /></span>
                <span><b>{t('search.idealTitle')} <em className="pkg-ia">{t('search.ia')}</em></b><small>{t('search.idealDesktop')}</small></span>
              </button>
              <FilterSidebar
                filters={filters}
                onChange={handleFiltersChange}
                onReset={handleResetFilters}
                className="pk-search-filter"
              />
            </div>
          </div>

          {/* Center Column: Results List (6 cols on 2xl, 5 on xl, or 8 cols without map) */}
          <div
            className={`pk-search-results space-y-4 min-w-0 ${
              viewMode === 'map' ? 'hidden lg:block' : 'block'
            } lg:col-span-8 xl:col-span-5 2xl:col-span-5`}
          >
            {matchPrefs && (
              <div className="pkg-banner pk-in">
                <div className="pkg-banner-t">
                  <span className="pk-icon-tile sm"><Sparkles size={18} /></span>
                  <div>
                    <b>{t('search.forYou')}</b>
                    <small>{loading ? t('search.searching') : displayed.length === 1 ? t('search.matchOne') : t('search.matchMany', { n: displayed.length })}</small>
                  </div>
                </div>
                <div className="pkg-banner-btns">
                  <button type="button" className="pk-btn-ghost" onClick={() => setMatchOpen(true)}>{t('search.editAnswers')}</button>
                  <button type="button" className="pk-btn-ghost" onClick={clearMatch}>{t('search.clear')}</button>
                </div>
                <div className="pkg-banner-chips">
                  {matchPrefs.destination && <span><MapPin size={12} className="inline -mt-0.5 mr-1" />{placeLabel(matchPrefs.destination)}</span>}
                  {matchPrefs.max_price && <span>{t('search.upTo', { p: `$${matchPrefs.max_price.toLocaleString(locale)}` })}</span>}
                  {matchPrefs.max_distance && <span>{t('search.within', { d: matchPrefs.max_distance < 1 ? `${matchPrefs.max_distance * 1000} m` : `${matchPrefs.max_distance} km` })}</span>}
                  {matchPrefs.needs.map((k) => <span key={k}>{t(amenityLabelKey(k))}</span>)}
                </div>
              </div>
            )}
            {!loading && aiChoosing ? (
              <div className="pkg-ai-choosing" role="status" aria-live="polite">
                <span className="pkg-ai-choosing-ic" aria-hidden="true">✨</span>
                {t('search.aiChoosing')}
              </div>
            ) : loading ? (
              <>
                <ParkingCardSkeleton />
                <ParkingCardSkeleton />
                <ParkingCardSkeleton />
              </>
            ) : displayed.length === 0 ? (
              <EmptyState
                icon={<Frown className="w-8 h-8" />}
                title={t('search.emptyTitle')}
                description={matchPrefs ? t('search.emptyMatch') : t('search.emptyFilters')}
                actionText={matchPrefs ? t('search.editAnswers') : t('search.resetFilters')}
                onAction={matchPrefs ? () => setMatchOpen(true) : handleResetFilters}
                className="pk-search-empty-state"
              />
            ) : (
              <>
                {paginatedParkings.map((p) => (
                  <ParkingCard
                    key={p.id}
                    parking={p}
                    matchScore={matchPrefs && 'match_score' in p ? p.match_score : undefined}
                    matchReasons={matchPrefs && 'match_reasons' in p ? (aiReasons[p.id] && aiPick?.id !== p.id ? [aiReasons[p.id], ...p.match_reasons.slice(0, 2)] : p.match_reasons) : undefined}
                    aiPick={aiPick?.id === p.id ? aiPick.reason : undefined}
                    vehicleType={filters.vehicle_type}
                    isSelected={p.id === selectedParkingId}
                    onHover={(id) => setSelectedParkingId(id)}
                    onQuickBook={(parking) => setActiveBookingParking(parking)}
                  />
                ))}

                <div className="pt-2 pb-6">
                  <Pagination
                    currentPage={currentPage}
                    totalItems={displayed.length}
                    pageSize={pageSize}
                    onPageChange={(page) => {
                      setCurrentPage(page);
                      window.scrollTo({ top: 80, behavior: 'smooth' });
                    }}
                    onPageSizeChange={(size) => {
                      setPageSize(size);
                      setCurrentPage(1);
                    }}
                    pageSizeOptions={[5, 10, 15]}
                    itemLabel="cocheras"
                  />
                </div>
              </>
            )}
          </div>

          {/* Right Column: Sticky Interactive Leaflet Map (4 cols on xl) */}
          <div
            className={`pk-search-map h-[450px] lg:h-[calc(100vh-14rem)] sticky top-36 ${
              viewMode === 'list' ? 'hidden lg:block' : 'block'
            } lg:col-span-8 xl:col-span-4 2xl:col-span-4 lg:hidden xl:block`}
          >
            <LeafletMap
              parkings={mapParkings}
              selectedParkingId={selectedParkingId}
              onSelectParking={handleSelectParking}
              userCoords={userCoords}
              userLabel={matchPrefs?.destination && matchPrefs.destination !== 'Mi ubicación' ? t('search.yourDestination', { d: matchPrefs.destination }) : undefined}
              zoom={12}
              darkTiles={isDark}
            />
          </div>

        </div>
      </div>

      <GuidedMatchModal isOpen={matchOpen} initial={matchPrefs} onClose={() => setMatchOpen(false)} onApply={applyMatch} />

      {/* Booking Modal Instance */}
      {activeBookingParking && (
        <BookingModal
          isOpen={!!activeBookingParking}
          onClose={() => setActiveBookingParking(null)}
          parking={activeBookingParking}
        />
      )}

    </div>
  );
};
