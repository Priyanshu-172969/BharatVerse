import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, Crown, Layers, MapPin, User } from 'lucide-react';
import {
  useCivilizations,
  useDynasties,
  useEra,
  useEraPersonalities,
  useEras,
  useEvents,
  usePlaces,
} from '../lib/queries';
import { formatDateRange } from '../lib/dates';
import { usePageMetadata } from '../lib/seo';
import { SkeletonArticle, SkeletonGrid } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';

export function ErasPage() {
  const { slug } = useParams();

  if (slug) {
    return <EraDetailView slug={slug} />;
  }

  return <ErasDirectoryView />;
}

function ErasDirectoryView() {
  usePageMetadata(
    'Historical Eras',
    'Chronological periods of Indian history from the Indus Valley Civilization to Independence in 1947.',
  );

  const { data: eras, loading, error, refetch } = useEras();

  return (
    <div className="container-content py-16">
      <div className="mb-12 max-w-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-10 bg-bronze/40" />
          <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
            Chronological Epochs
          </span>
        </div>
        <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
          Historical Eras
        </h1>
        <p className="font-body text-body-lg text-ink-secondary">
          Explore the chronological arc of the Indian subcontinent across ten major historical
          periods, from Neolithic settlements to 1947.
        </p>
      </div>

      {error ? (
        <QueryErrorState message={error} onRetry={refetch} />
      ) : loading ? (
        <SkeletonGrid count={6} />
      ) : (
        <div className="space-y-4">
          {(eras ?? []).map((era, idx) => (
            <Link
              key={era.id}
              to={`/eras/${era.slug}`}
              className="card-editorial group flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-bronze/25 bg-charcoal-200/40 font-numeric text-sm font-semibold text-bronze">
                  {String(idx + 1).padStart(2, '0')}
                </div>
                <div>
                  <span className="font-numeric text-xs text-bronze">{era.date_display}</span>
                  <h2 className="mt-0.5 font-heading text-2xl font-medium text-ink group-hover:text-bronze-light">
                    {era.name}
                  </h2>
                  <p className="mt-1.5 max-w-2xl font-body text-sm text-ink-secondary">
                    {era.summary}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 font-body text-xs font-medium text-bronze">
                Explore Era <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function EraDetailView({ slug }: { slug: string }) {
  const { data: era, loading, error, refetch } = useEra(slug);
  const { data: civilizations, error: civError } = useCivilizations();
  const { data: dynasties, error: dynError } = useDynasties(era ? { eraId: era.id } : undefined);
  const { data: events, error: eventsError } = useEvents(era ? { eraId: era.id } : undefined);
  const { data: personalities, error: peopleError } = useEraPersonalities(era?.id);
  const { data: places, error: placesError } = usePlaces(era ? { eraId: era.id } : undefined);
  const subQueryError = civError ?? dynError ?? eventsError ?? peopleError ?? placesError ?? null;

  usePageMetadata(era?.name, era?.summary);

  if (loading) {
    return (
      <div className="container-content py-16">
        <SkeletonArticle />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-content py-16">
        <QueryErrorState message={error} onRetry={refetch} />
      </div>
    );
  }

  if (!era) {
    return (
      <div className="container-content py-28 text-center">
        <h1 className="mb-4 font-heading text-h2 text-ink">Historical Era Not Found</h1>
        <Link to="/eras" className="btn-primary">
          All Historical Eras
        </Link>
      </div>
    );
  }

  const eraCivs = (civilizations ?? []).filter((c) => c.era_id === era.id);

  return (
    <div className="container-content py-16">
      <Link
        to="/eras"
        className="mb-8 inline-flex items-center gap-2 font-body text-sm text-ink-muted transition-colors hover:text-bronze"
      >
        <ArrowLeft className="h-4 w-4" /> All Historical Eras
      </Link>

      <header className="mb-12 max-w-3xl border-b border-white/[0.06] pb-10">
        <div className="mb-3 flex items-center gap-2">
          <Layers className="h-4 w-4 text-bronze" />
          <span className="font-numeric text-sm text-bronze">{era.date_display}</span>
        </div>
        <h1 className="mb-4 font-heading text-4xl font-medium leading-[1.08] text-ink sm:text-h1">
          {era.name}
        </h1>
        <p className="mb-4 font-body text-body-lg leading-relaxed text-ink-secondary">
          {era.summary}
        </p>
        {era.overview && (
          <p className="font-body text-sm leading-relaxed text-ink-muted">{era.overview}</p>
        )}
      </header>

      <div className="space-y-14">
        {eraCivs.length > 0 && (
          <section>
            <h2 className="mb-5 font-heading text-h3 font-medium text-ink">
              Civilizations & Polities
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {eraCivs.map((c) => (
                <Link
                  key={c.id}
                  to={`/explore?civilization=${c.id}`}
                  className="card-editorial group p-5"
                >
                  <p className="font-numeric text-xs text-bronze">{c.period}</p>
                  <h3 className="mt-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                    {c.name}
                  </h3>
                  <p className="mt-2 font-body text-sm text-ink-secondary">{c.description}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {subQueryError && (
          <QueryErrorState
            title="Some era records could not be loaded"
            message={subQueryError}
            onRetry={refetch}
          />
        )}

        <section>
          <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
            <Calendar className="h-5 w-5 text-bronze" />
            Key Historical Events
          </h2>
          {events && events.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/events/${ev.slug ?? ev.id}`}
                  className="card-editorial group p-5"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span className="chip chip-bronze capitalize text-[11px]">{ev.category}</span>
                    <span className="font-numeric text-xs text-bronze">
                      {formatDateRange(ev.year, ev.end_year, {
                        approximate: ev.is_approximate ?? false,
                        displayOverride: ev.date_display,
                      })}
                    </span>
                  </div>
                  <h3 className="mb-2 font-heading text-lg font-medium text-ink group-hover:text-bronze-light">
                    {ev.title}
                  </h3>
                  <p className="line-clamp-3 font-body text-xs text-ink-muted">{ev.summary}</p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="font-body text-sm text-ink-muted">
              No published events are linked directly to this era yet.
            </p>
          )}
        </section>

        {dynasties && dynasties.length > 0 && (
          <section>
            <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
              <Crown className="h-5 w-5 text-bronze" />
              Dynasties & Ruling Houses
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dynasties.map((d) => (
                <Link
                  key={d.id}
                  to={`/dynasties/${d.slug ?? d.id}`}
                  className="card-editorial group p-5"
                >
                  <p className="font-numeric text-xs text-bronze">{d.period}</p>
                  <h3 className="mt-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                    {d.name}
                  </h3>
                  {d.capital && (
                    <p className="mt-1 font-body text-xs text-ink-muted">Capital: {d.capital}</p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {personalities && personalities.length > 0 && (
          <section>
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                <User className="h-5 w-5 text-bronze" />
                Notable Historical Figures
              </h2>
              <Link
                to="/people"
                className="inline-flex items-center gap-1 font-body text-xs font-medium text-bronze hover:text-bronze-light"
              >
                Explore All Figures <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {personalities.map((p) => (
                <Link
                  key={p.id}
                  to={`/people/${p.slug ?? p.id}`}
                  className="card-editorial group p-5"
                >
                  <p className="font-numeric text-xs text-bronze">
                    {p.birth_year || p.death_year
                      ? formatDateRange(p.birth_year, p.death_year, { approximate: true })
                      : p.historical_period ?? ''}
                  </p>
                  <h3 className="mt-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                    {p.name}
                  </h3>
                  {(p.title || p.role) && (
                    <p className="mt-0.5 font-body text-xs text-ink-muted">
                      {p.title ?? p.role}
                    </p>
                  )}
                  {p.short_description && (
                    <p className="mt-2 line-clamp-2 font-body text-xs text-ink-secondary">
                      {p.short_description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {places && places.length > 0 && (
          <section>
            <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
              <MapPin className="h-5 w-5 text-bronze" />
              Associated Historical Places
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {places.map((pl) => (
                <Link
                  key={pl.id}
                  to={`/places?selected=${pl.slug}`}
                  className="card-editorial group p-5"
                >
                  <p className="font-body text-xs text-bronze">{pl.region}</p>
                  <h3 className="mt-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                    {pl.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 font-body text-xs text-ink-muted">
                    {pl.description}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default ErasPage;
