import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Compass, Layers } from 'lucide-react';
import { HISTORICAL_CATEGORIES } from '../lib/constants';
import { formatDateRange } from '../lib/dates';
import { useCivilizations, useEras, useEvents } from '../lib/queries';
import { usePageMetadata } from '../lib/seo';
import { SkeletonGrid } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import type { CivilizationRow, EventRow } from '../types/database';

export function ExplorePage() {
  usePageMetadata(
    'Explore History',
    'Browse Indian history by chronological era, civilization, or historical domain.',
  );

  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') ?? searchParams.get('tab');
  const civilizationParam = searchParams.get('civilization') ?? searchParams.get('tab');

  const { data: civilizations, loading: civLoading, error: civError, refetch: refetchCivs } =
    useCivilizations();
  const { data: eras } = useEras();
  const { data: events, loading: eventsLoading, error: eventsError, refetch: refetchEvents } =
    useEvents();

  const activeCiv = civilizationParam
    ? civilizations?.find((c) => c.id === civilizationParam || c.slug === civilizationParam)
    : undefined;

  const activeCategory = categoryParam
    ? HISTORICAL_CATEGORIES.find((c) => c.id === categoryParam)
    : undefined;

  if (activeCiv) {
    const civEvents = (events ?? []).filter((e) => e.civilization_id === activeCiv.id);
    return (
      <div className="container-content py-16">
        <Link
          to="/explore"
          className="mb-8 inline-flex items-center gap-2 font-body text-sm text-ink-muted hover:text-bronze"
        >
          <ArrowLeft className="h-4 w-4" /> Explore History
        </Link>
        <div className="mb-10 max-w-2xl">
          <p className="mb-2 font-numeric text-sm text-bronze">{activeCiv.period}</p>
          <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
            {activeCiv.name}
          </h1>
          <p className="font-body text-body-lg text-ink-secondary">{activeCiv.description}</p>
        </div>

        {civEvents.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {civEvents.map((e: EventRow) => (
              <Link
                key={e.id}
                to={`/events/${e.slug ?? e.id}`}
                className="card-editorial group p-5"
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="chip chip-bronze capitalize text-xs">{e.category}</span>
                  <span className="font-numeric text-xs text-bronze">
                    {formatDateRange(e.year, e.end_year, {
                      approximate: e.is_approximate ?? false,
                      displayOverride: e.date_display,
                    })}
                  </span>
                </div>
                <h2 className="mb-2 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                  {e.title}
                </h2>
                <p className="line-clamp-3 font-body text-sm text-ink-muted">{e.summary}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card-editorial p-12 text-center">
            <p className="font-body text-ink-muted">
              Historical event entries for {activeCiv.name} are being compiled.
            </p>
          </div>
        )}
      </div>
    );
  }

  if (activeCategory) {
    const catEvents = (events ?? []).filter((e) => e.category === activeCategory.id);
    return (
      <div className="container-content py-16">
        <Link
          to="/explore"
          className="mb-8 inline-flex items-center gap-2 font-body text-sm text-ink-muted hover:text-bronze"
        >
          <ArrowLeft className="h-4 w-4" /> Explore History
        </Link>
        <div className="mb-10 max-w-2xl">
          <div className="mb-3 flex items-center gap-2">
            <span className="h-px w-10 bg-bronze/40" />
            <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
              Historical Domain
            </span>
          </div>
          <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
            {activeCategory.label}
          </h1>
          <p className="font-body text-body-lg text-ink-secondary">
            Historical records and primary-source articles classified under{' '}
            {activeCategory.label.toLowerCase()}.
          </p>
        </div>

        {catEvents.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {catEvents.map((e: EventRow) => (
              <Link
                key={e.id}
                to={`/events/${e.slug ?? e.id}`}
                className="card-editorial group p-5"
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="chip chip-bronze capitalize text-xs">{e.category}</span>
                  <span className="font-numeric text-xs text-bronze">
                    {formatDateRange(e.year, e.end_year, {
                      approximate: e.is_approximate ?? false,
                      displayOverride: e.date_display,
                    })}
                  </span>
                </div>
                <h2 className="mb-2 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                  {e.title}
                </h2>
                <p className="line-clamp-3 font-body text-sm text-ink-muted">{e.summary}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card-editorial p-12 text-center">
            <p className="font-body text-ink-muted">
              No published entries exist in this category yet.
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="container-content py-16">
      <div className="mb-12 max-w-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-10 bg-bronze/40" />
          <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
            Archive Directory
          </span>
        </div>
        <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
          Explore History
        </h1>
        <p className="font-body text-body-lg text-ink-secondary">
          Browse Indian history across chronological periods, civilizations, and specialized
          scholarly domains.
        </p>
      </div>

      {(civError || eventsError) && (
        <div className="mb-10">
          <QueryErrorState
            message={civError ?? eventsError ?? 'Failed to load archive'}
            onRetry={() => {
              refetchCivs();
              refetchEvents();
            }}
          />
        </div>
      )}

      {eras && eras.length > 0 && (
        <section className="mb-16">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-heading text-h3 font-medium text-ink">
              <Layers className="h-5 w-5 text-bronze" /> Historical Eras
            </h2>
            <Link to="/eras" className="font-body text-xs text-bronze hover:underline">
              View all eras →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {eras.map((era) => (
              <Link key={era.id} to={`/eras/${era.slug}`} className="card-editorial group p-5">
                <p className="font-numeric text-xs text-bronze">{era.date_display}</p>
                <h3 className="mt-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                  {era.name}
                </h3>
                <p className="mt-1.5 line-clamp-2 font-body text-xs text-ink-muted">
                  {era.summary}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mb-16">
        <h2 className="mb-6 font-heading text-h3 font-medium text-ink">Historical Domains</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {HISTORICAL_CATEGORIES.map((cat) => {
            const count = (events ?? []).filter((e) => e.category === cat.id).length;
            return (
              <Link
                key={cat.id}
                to={`/explore?category=${cat.id}`}
                className="card-editorial group flex flex-col justify-between p-4"
              >
                <div>
                  <Compass className="mb-3 h-5 w-5" style={{ color: cat.color }} />
                  <h3 className="font-body text-sm font-medium text-ink group-hover:text-bronze-light">
                    {cat.label}
                  </h3>
                </div>
                <span className="mt-2 font-numeric text-xs text-ink-muted">
                  {count} {count === 1 ? 'record' : 'records'}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-6 font-heading text-h3 font-medium text-ink">Civilizations</h2>
        {civLoading || eventsLoading ? (
          <SkeletonGrid count={6} />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(civilizations ?? []).map((c: CivilizationRow) => (
              <Link
                key={c.id}
                to={`/explore?civilization=${c.id}`}
                className="card-editorial group p-6"
              >
                <p className="mb-2 font-numeric text-sm text-bronze">{c.period}</p>
                <h3 className="mb-2 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                  {c.name}
                </h3>
                <p className="line-clamp-3 font-body text-sm text-ink-muted">{c.description}</p>
                <div className="mt-4 flex items-center gap-1 font-body text-xs text-bronze">
                  Explore <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default ExplorePage;
