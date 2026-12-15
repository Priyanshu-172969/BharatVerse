import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, User } from 'lucide-react';
import { useFeaturedPersonalities } from '../../lib/queries';
import { formatDateRange } from '../../lib/dates';
import { SkeletonGrid } from '../ui/Skeletons';
import { QueryErrorState } from '../ui/QueryErrorState';

export function FeaturedFiguresSection() {
  const { data: people, loading, error, refetch } = useFeaturedPersonalities(8);

  return (
    <section className="container-content border-t border-white/[0.04] py-20">
      <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <div className="mb-3 flex items-center gap-2">
            <span className="h-px w-10 bg-bronze/40" />
            <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
              Biographical Archive
            </span>
          </div>
          <h2 className="font-heading text-h2 font-medium leading-tight text-ink">
            Featured Historical Figures
          </h2>
        </div>
        <Link to="/people" className="btn-secondary shrink-0 text-xs">
          View all figures <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error ? (
        <QueryErrorState message={error} onRetry={refetch} />
      ) : loading ? (
        <SkeletonGrid count={4} />
      ) : people && people.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {people.map((person) => {
            const slug = person.slug ?? person.id;
            const dateStr =
              person.birth_year || person.death_year
                ? formatDateRange(person.birth_year, person.death_year, { approximate: true })
                : person.era ?? person.historical_period ?? '';
            const summary =
              person.short_description ?? person.famous_for ?? person.legacy ?? '';

            return (
              <Link
                key={person.id}
                to={`/people/${slug}`}
                className="card-editorial group flex flex-col justify-between p-5"
              >
                <div>
                  <div className="mb-4 flex items-start justify-between gap-3">
                    {person.thumbnail_url || person.image_url ? (
                      <img
                        src={person.thumbnail_url ?? person.image_url ?? ''}
                        alt={person.name}
                        className="h-14 w-14 rounded-full border border-bronze/25 object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-bronze/25 bg-charcoal-200/50">
                        <User className="h-6 w-6 text-bronze" />
                      </div>
                    )}
                    {person.verified && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indus/30 bg-indus/10 px-2 py-0.5">
                        <BadgeCheck className="h-3 w-3 text-indus" />
                        <span className="font-body text-[10px] font-medium text-indus">
                          Historical
                        </span>
                      </span>
                    )}
                  </div>

                  <h3 className="mb-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                    {person.name}
                  </h3>
                  <p className="mb-1 font-body text-xs font-medium text-bronze">
                    {person.title ?? person.role ?? person.occupation?.[0] ?? 'Historical Figure'}
                  </p>
                  {dateStr && (
                    <p className="mb-3 font-numeric text-xs text-ink-muted">{dateStr}</p>
                  )}
                  {summary && (
                    <p className="line-clamp-3 font-body text-xs leading-relaxed text-ink-secondary">
                      {summary}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.04] pt-3">
                  <span className="truncate font-body text-[11px] text-ink-muted">
                    {person.dynasty ?? person.historical_period ?? ''}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-bronze opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
                </div>
              </Link>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

export default FeaturedFiguresSection;
