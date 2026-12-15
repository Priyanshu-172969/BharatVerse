import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Calendar, ChevronLeft, Clock, Crown, FolderOpen, User } from 'lucide-react';
import { useCollection, useCollections } from '../lib/queries';
import { formatDateRange } from '../lib/dates';
import { usePageMetadata } from '../lib/seo';
import { SkeletonArticle, SkeletonGrid } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import type { CollectionRow, DynastyRow, EventRow, PersonalitySummaryRow } from '../types/database';

const COLLECTION_GRADIENTS = [
  'from-bronze/20 to-charcoal-200',
  'from-river/20 to-charcoal-200',
  'from-indus/20 to-charcoal-200',
  'from-terracotta/20 to-charcoal-200',
  'from-saffron/20 to-charcoal-200',
];

export function CollectionsPage() {
  const { slug } = useParams();

  if (slug) {
    return <CollectionDetailView slug={slug} />;
  }

  return <CollectionsDirectoryView />;
}

function CollectionsDirectoryView() {
  usePageMetadata(
    'Curated Historical Collections',
    'Thematic journeys across Indian history connecting events, empires, universities, and architecture.',
  );

  const { data: collections, loading, error, refetch } = useCollections();

  return (
    <div className="container-content py-16">
      <div className="mb-12 max-w-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-10 bg-bronze/40" />
          <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
            Curated Historical Journeys
          </span>
        </div>
        <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
          Collections
        </h1>
        <p className="font-body text-body-lg text-ink-secondary">
          Structured pathways through Indian history linking key events, intellectual centers,
          ruling houses, and primary evidence.
        </p>
      </div>

      {error ? (
        <QueryErrorState message={error} onRetry={refetch} />
      ) : loading ? (
        <SkeletonGrid count={6} />
      ) : (collections ?? []).length === 0 ? (
        <div className="card-editorial p-12 text-center">
          <p className="font-body text-ink-muted">No curated collections are published yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {(collections ?? []).map((col: CollectionRow, i: number) => {
            const eventCount = col.event_ids?.length ?? 0;
            const peopleCount = col.personality_ids?.length ?? 0;
            const dynastyCount = col.dynasty_ids?.length ?? 0;
            const totalCount = eventCount + peopleCount + dynastyCount;
            const gradient = COLLECTION_GRADIENTS[i % COLLECTION_GRADIENTS.length];
            const routeSlug = col.slug ?? col.id;
            return (
              <Link
                key={col.id}
                to={`/collections/${routeSlug}`}
                className="card-editorial group relative flex flex-col justify-between overflow-hidden"
              >
                <div className={`relative h-36 overflow-hidden bg-gradient-to-br ${gradient}`}>
                  <div className="absolute left-5 top-5 flex h-10 w-10 items-center justify-center rounded-xl border border-bronze/25 bg-charcoal/50">
                    <FolderOpen className="h-5 w-5 text-bronze" />
                  </div>
                  <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between">
                    {col.era_range && (
                      <span className="font-numeric text-xs text-bronze-light">
                        {col.era_range}
                      </span>
                    )}
                    <span className="flex items-center gap-1 font-numeric text-xs text-ink-secondary">
                      <Clock className="h-3 w-3" /> {totalCount} {totalCount === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>
                </div>
                <div className="p-5">
                  <h2 className="mb-2 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                    {col.title}
                  </h2>
                  {col.description && (
                    <p className="mb-4 line-clamp-3 font-body text-sm leading-relaxed text-ink-muted">
                      {col.description}
                    </p>
                  )}
                  <span className="inline-flex items-center gap-1 font-body text-xs font-medium text-bronze">
                    Open Journey <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CollectionDetailView({ slug }: { slug: string }) {
  const { data, loading, error, refetch } = useCollection(slug);
  const collection = data?.collection ?? null;
  const events = data?.events ?? [];
  const personalities = data?.personalities ?? [];
  const dynasties = data?.dynasties ?? [];
  const totalEntries = events.length + personalities.length + dynasties.length;

  usePageMetadata(collection?.title, collection?.description ?? undefined);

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

  if (!collection) {
    return (
      <div className="container-content py-28 text-center">
        <h1 className="mb-4 font-heading text-h2 text-ink">Collection Not Found</h1>
        <Link to="/collections" className="btn-primary">
          All Collections
        </Link>
      </div>
    );
  }

  return (
    <div className="container-content py-16">
      <Link
        to="/collections"
        className="mb-8 inline-flex items-center gap-2 font-body text-sm text-ink-muted transition-colors hover:text-bronze"
      >
        <ChevronLeft className="h-4 w-4" /> All Collections
      </Link>

      <header className="mb-12 max-w-3xl border-b border-white/[0.06] pb-8">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {collection.theme && <span className="chip chip-bronze">{collection.theme}</span>}
          {collection.era_range && (
            <span className="font-numeric text-sm text-bronze">{collection.era_range}</span>
          )}
          <span className="font-numeric text-xs text-ink-muted">
            {totalEntries} historical {totalEntries === 1 ? 'entry' : 'entries'}
          </span>
        </div>
        <h1 className="mb-4 font-heading text-4xl font-medium leading-tight text-ink sm:text-h1">
          {collection.title}
        </h1>
        {collection.description && (
          <p className="font-body text-body-lg leading-relaxed text-ink-secondary">
            {collection.description}
          </p>
        )}
      </header>

      {totalEntries > 0 ? (
        <div className="space-y-12">
          {events.length > 0 && (
            <section>
              <h2 className="mb-4 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                <Calendar className="h-5 w-5 text-bronze" />
                Historical Events ({events.length})
              </h2>
              <div className="space-y-4">
                {events.map((event: EventRow, i: number) => (
                  <Link
                    key={event.id}
                    to={`/events/${event.slug ?? event.id}`}
                    className="card-editorial group flex items-center gap-5 p-5"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-bronze/25 bg-charcoal-200/40 font-numeric text-sm font-medium text-bronze">
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="chip chip-bronze capitalize text-[11px]">{event.category}</span>
                        <span className="font-numeric text-xs text-bronze">
                          {formatDateRange(event.year, event.end_year, {
                            approximate: event.is_approximate ?? false,
                            displayOverride: event.date_display,
                          })}
                        </span>
                      </div>
                      <h3 className="font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                        {event.title}
                      </h3>
                      <p className="line-clamp-2 font-body text-sm text-ink-muted">{event.summary}</p>
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-bronze" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {personalities.length > 0 && (
            <section>
              <h2 className="mb-4 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                <User className="h-5 w-5 text-bronze" />
                Key Personalities ({personalities.length})
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {personalities.map((person: PersonalitySummaryRow) => (
                  <Link
                    key={person.id}
                    to={`/people/${person.slug ?? person.id}`}
                    className="card-editorial group flex flex-col justify-between p-5"
                  >
                    <div>
                      <p className="font-numeric text-xs text-bronze">
                        {person.birth_year || person.death_year
                          ? formatDateRange(person.birth_year, person.death_year, { approximate: true })
                          : person.historical_period ?? ''}
                      </p>
                      <h3 className="mt-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                        {person.name}
                      </h3>
                      {(person.title || person.role) && (
                        <p className="mt-0.5 font-body text-xs text-ink-muted">
                          {person.title ?? person.role}
                        </p>
                      )}
                      {person.short_description && (
                        <p className="mt-2 line-clamp-2 font-body text-xs text-ink-secondary">
                          {person.short_description}
                        </p>
                      )}
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 font-body text-xs font-medium text-bronze">
                      Read Biography <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {dynasties.length > 0 && (
            <section>
              <h2 className="mb-4 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                <Crown className="h-5 w-5 text-bronze" />
                Dynasties & Polities ({dynasties.length})
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {dynasties.map((dyn: DynastyRow) => (
                  <Link
                    key={dyn.id}
                    to={`/dynasties/${dyn.slug ?? dyn.id}`}
                    className="card-editorial group p-5"
                  >
                    <p className="font-numeric text-xs text-bronze">{dyn.period}</p>
                    <h3 className="mt-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                      {dyn.name}
                    </h3>
                    {dyn.capital && (
                      <p className="mt-1 font-body text-xs text-ink-muted">Capital: {dyn.capital}</p>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="card-editorial p-10 text-center">
          <p className="font-body text-sm text-ink-muted">
            No linked historical records are currently available in this collection.
          </p>
        </div>
      )}
    </div>
  );
}

export default CollectionsPage;
