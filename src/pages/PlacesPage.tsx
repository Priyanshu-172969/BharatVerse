import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, MapPin, Search, X, Compass } from 'lucide-react';
import { useEras, usePlaces } from '../lib/queries';
import { PLACE_TYPE_LABELS } from '../lib/constants';
import { usePageMetadata } from '../lib/seo';
import { SkeletonGrid } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import type { PlaceRow } from '../types/database';

const PLACE_TYPES = [
  { value: 'all', label: 'All Site Types' },
  { value: 'capital', label: 'Historical Capitals' },
  { value: 'archaeological_site', label: 'Archaeological Sites' },
  { value: 'monument', label: 'Monuments & Forts' },
  { value: 'university', label: 'Ancient Universities' },
  { value: 'battlefield', label: 'Battlefields' },
  { value: 'sacred_site', label: 'Sacred Sites' },
];

export function PlacesPage() {
  usePageMetadata(
    'Historical Places & Archaeological Sites',
    'Explore capitals, archaeological excavations, universities, forts, and monuments of the Indian subcontinent with verified coordinates.',
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedParam = searchParams.get('selected');
  const typeParam = searchParams.get('type') ?? 'all';

  const [search, setSearch] = useState('');
  const [placeType, setPlaceType] = useState(typeParam);
  const [eraId, setEraId] = useState('all');

  const { data: places, loading, error, refetch } = usePlaces({
    placeType: placeType !== 'all' ? placeType : undefined,
    eraId: eraId !== 'all' ? eraId : undefined,
  });
  const { data: eras } = useEras();

  const filtered = useMemo(() => {
    if (!places) return [];
    const q = search.trim().toLowerCase();
    if (!q) return places;
    return places.filter(
      (pl) =>
        pl.name.toLowerCase().includes(q) ||
        pl.region.toLowerCase().includes(q) ||
        (pl.present_state?.toLowerCase().includes(q) ?? false) ||
        pl.description.toLowerCase().includes(q) ||
        (pl.alternate_names?.some((a) => a.toLowerCase().includes(q)) ?? false),
    );
  }, [places, search]);

  const selectedPlace = useMemo<PlaceRow | null>(() => {
    if (!selectedParam || !places) return null;
    return places.find((p) => p.slug === selectedParam || p.id === selectedParam) ?? null;
  }, [selectedParam, places]);

  const selectPlace = (slug: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set('selected', slug);
    else next.delete('selected');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="container-content py-16">
      <div className="mb-10 max-w-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-10 bg-bronze/40" />
          <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
            Historical Geography
          </span>
        </div>
        <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
          Historical Places & Sites
        </h1>
        <p className="font-body text-body-lg text-ink-secondary">
          Capitals, archaeological excavations, centers of learning, and monuments documented with
          verified geographic coordinates — without speculative boundary polygons.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-8 grid grid-cols-1 gap-3 rounded-card border border-white/[0.06] bg-charcoal-100/50 p-4 sm:grid-cols-3">
        <div className="flex items-center gap-2 rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search site, city, or region..."
            aria-label="Search historical places"
            className="w-full bg-transparent font-body text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          {search && (
            <button onClick={() => setSearch('')} aria-label="Clear search">
              <X className="h-3.5 w-3.5 text-ink-muted hover:text-ink" />
            </button>
          )}
        </div>

        <select
          value={placeType}
          onChange={(e) => setPlaceType(e.target.value)}
          aria-label="Filter by place type"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none"
        >
          {PLACE_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          value={eraId}
          onChange={(e) => setEraId(e.target.value)}
          aria-label="Filter by historical era"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none"
        >
          <option value="all">All Historical Eras</option>
          {(eras ?? []).map((era) => (
            <option key={era.id} value={era.id}>
              {era.name}
            </option>
          ))}
        </select>
      </div>

      {/* Highlighted Place Detail Card when selected */}
      {selectedPlace && (
        <div className="mb-10 rounded-card border border-bronze/35 bg-charcoal-100/80 p-6 shadow-xl">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <span className="chip chip-bronze text-xs">
                {PLACE_TYPE_LABELS[selectedPlace.place_type] ?? selectedPlace.place_type}
              </span>
              <h2 className="mt-2 font-heading text-3xl font-medium text-ink">
                {selectedPlace.name}
              </h2>
              {selectedPlace.alternate_names && selectedPlace.alternate_names.length > 0 && (
                <p className="mt-1 font-body text-xs text-ink-muted">
                  Historical names: {selectedPlace.alternate_names.join(', ')}
                </p>
              )}
            </div>
            <button
              onClick={() => selectPlace(null)}
              className="icon-btn h-8 w-8"
              aria-label="Close site details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mb-4 font-body text-base leading-relaxed text-ink-secondary">
            {selectedPlace.description}
          </p>
          {selectedPlace.historical_significance && (
            <p className="mb-5 font-body text-sm leading-relaxed text-ink-muted">
              {selectedPlace.historical_significance}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-4">
            <span className="font-body text-xs text-ink-secondary">
              Location: {[selectedPlace.present_state, selectedPlace.present_country].filter(Boolean).join(', ')}
            </span>
            {selectedPlace.period && (
              <span className="font-numeric text-xs text-bronze">{selectedPlace.period}</span>
            )}
            {selectedPlace.coordinates_verified &&
              selectedPlace.latitude !== null &&
              selectedPlace.longitude !== null && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${selectedPlace.latitude}&mlon=${selectedPlace.longitude}#map=10/${selectedPlace.latitude}/${selectedPlace.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-numeric text-xs text-bronze-light hover:underline"
                >
                  <Compass className="h-3.5 w-3.5" />
                  {selectedPlace.latitude.toFixed(4)}° N, {selectedPlace.longitude.toFixed(4)}° E
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            {selectedPlace.era_id && (
              <Link
                to={`/eras/${selectedPlace.era_id}`}
                className="ml-auto font-body text-xs font-medium text-bronze hover:underline"
              >
                Explore Era →
              </Link>
            )}
          </div>
        </div>
      )}

      {error ? (
        <QueryErrorState message={error} onRetry={refetch} />
      ) : loading ? (
        <SkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <div className="card-editorial p-12 text-center">
          <p className="mb-4 font-body text-ink-muted">
            No historical places matched your current filters.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setPlaceType('all');
              setEraId('all');
            }}
            className="btn-secondary text-xs"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((pl: PlaceRow) => (
            <button
              key={pl.id}
              onClick={() => selectPlace(pl.slug)}
              className={`card-editorial group flex flex-col justify-between p-6 text-left ${
                selectedPlace?.id === pl.id ? 'border-bronze/60 bg-bronze/[0.06]' : ''
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="chip text-[11px]">
                    {PLACE_TYPE_LABELS[pl.place_type] ?? pl.place_type}
                  </span>
                  {pl.period && (
                    <span className="font-numeric text-xs text-bronze">{pl.period}</span>
                  )}
                </div>

                <h2 className="mb-1.5 flex items-center gap-2 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                  <MapPin className="h-4 w-4 shrink-0 text-bronze" />
                  {pl.name}
                </h2>
                <p className="mb-3 font-body text-xs text-ink-muted">
                  {[pl.region, pl.present_state, pl.present_country].filter(Boolean).join(' · ')}
                </p>
                <p className="line-clamp-3 font-body text-sm leading-relaxed text-ink-secondary">
                  {pl.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.04] pt-3">
                <span className="font-numeric text-[11px] text-ink-muted">
                  {pl.coordinates_verified && pl.latitude !== null && pl.longitude !== null
                    ? `${pl.latitude.toFixed(2)}°N, ${pl.longitude.toFixed(2)}°E`
                    : 'Coordinates unverified'}
                </span>
                <span className="font-body text-xs text-bronze">Inspect →</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default PlacesPage;
