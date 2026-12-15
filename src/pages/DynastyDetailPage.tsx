import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  Crown,
  MapPin,
  Share2,
  User,
} from 'lucide-react';
import { useDynasty, useDynastyRelations, useEras } from '../lib/queries';
import { formatDateRange } from '../lib/dates';
import { shareArchiveItem } from '../lib/share';
import { useBookmarks } from '../context/BookmarkContext';
import { useToast } from '../context/ToastContext';
import { usePageMetadata } from '../lib/seo';
import { SkeletonArticle } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';

export function DynastyDetailPage() {
  const { slug } = useParams();
  const { data: dynasty, loading, error, refetch } = useDynasty(slug);
  const {
    data: relations,
    error: relationsError,
    refetch: refetchRelations,
  } = useDynastyRelations(dynasty ?? null);
  const { data: eras } = useEras();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { showToast } = useToast();

  usePageMetadata(
    dynasty ? dynasty.name : 'Dynasty & Kingdom',
    dynasty
      ? `${dynasty.name} (${dynasty.period})${dynasty.capital ? ` — centered at ${dynasty.capital}` : ''}.`
      : undefined,
  );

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
        <QueryErrorState title="Unable to load dynasty record" message={error} onRetry={refetch} />
      </div>
    );
  }

  if (!dynasty) {
    return (
      <div className="container-content py-28 text-center">
        <h1 className="mb-4 font-heading text-h2 text-ink">Dynasty Not Found</h1>
        <p className="mb-8 font-body text-ink-muted">
          This ruling house could not be found in the archive.
        </p>
        <Link to="/dynasties" className="btn-primary">
          Return to Dynasties & Kingdoms
        </Link>
      </div>
    );
  }

  const era = eras?.find((e) => e.id === dynasty.era_id);
  const bookmarked = isBookmarked(dynasty.id, 'dynasty');
  const events = relations?.events ?? [];
  const people = relations?.personalities ?? [];
  const places = relations?.places ?? [];

  const handleShare = async () => {
    const res = await shareArchiveItem({
      title: `${dynasty.name} | BharatVerse`,
      text: `${dynasty.name} (${dynasty.period})`,
    });
    if (res === 'shared') showToast('Shared dynasty record', 'info');
    else if (res === 'copied') showToast('Dynasty link copied to clipboard', 'info');
  };

  const handleBookmark = () => {
    const added = toggleBookmark({
      id: dynasty.id,
      type: 'dynasty',
      title: dynasty.name,
      subtitle: dynasty.founder ? `Founder: ${dynasty.founder}` : 'Dynasty / Kingdom',
      dateLabel: dynasty.period,
      route: `/dynasties/${dynasty.slug ?? dynasty.id}`,
    });
    showToast(added ? 'Saved dynasty to library' : 'Removed from saved items', 'bookmark');
  };

  return (
    <article className="relative">
      <header className="border-b border-white/[0.06] bg-charcoal-50/30">
        <div className="container-content py-14 lg:py-20">
          <Link
            to="/dynasties"
            className="mb-8 inline-flex items-center gap-2 font-body text-sm text-ink-muted transition-colors hover:text-bronze"
          >
            <ArrowLeft className="h-4 w-4" /> All Dynasties & Kingdoms
          </Link>

          <div className="mb-5 flex flex-wrap items-center gap-3">
            <span className="chip chip-bronze inline-flex items-center gap-1.5">
              <Crown className="h-3.5 w-3.5" /> Ruling House
            </span>
            <span className="font-numeric text-sm text-bronze">{dynasty.period}</span>
            {era && (
              <Link to={`/eras/${era.slug}`} className="chip hover:chip-bronze">
                {era.name}
              </Link>
            )}
          </div>

          <h1 className="mb-4 max-w-3xl font-heading text-4xl font-medium leading-[1.08] text-ink sm:text-h1">
            {dynasty.name}
          </h1>

          {dynasty.overview && (
            <p className="mb-8 max-w-3xl font-body text-body-lg leading-relaxed text-ink-secondary">
              {dynasty.overview}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={handleBookmark} className="btn-primary">
              <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-charcoal' : ''}`} />
              {bookmarked ? 'Saved' : 'Save Dynasty'}
            </button>
            <button onClick={handleShare} className="btn-secondary">
              <Share2 className="h-4 w-4" /> Share
            </button>
          </div>
        </div>
      </header>

      <div className="container-content py-14">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="space-y-12 lg:col-span-8">
            {relationsError && (
              <QueryErrorState
                title="Unable to load linked dynasty records"
                message={relationsError}
                onRetry={refetchRelations}
              />
            )}
            {/* Chronology of Events */}
            <section>
              <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                <Calendar className="h-5 w-5 text-bronze" />
                Historical Chronology
              </h2>
              {events.length > 0 ? (
                <div className="space-y-3">
                  {events.map((ev) => (
                    <Link
                      key={ev.id}
                      to={`/events/${ev.slug ?? ev.id}`}
                      className="card-editorial group flex items-center justify-between gap-4 p-4"
                    >
                      <div className="min-w-0">
                        <span className="font-numeric text-xs text-bronze">
                          {formatDateRange(ev.year, ev.end_year, {
                            approximate: ev.is_approximate ?? false,
                            displayOverride: ev.date_display,
                          })}
                        </span>
                        <h3 className="font-heading text-lg font-medium text-ink group-hover:text-bronze-light">
                          {ev.title}
                        </h3>
                        <p className="line-clamp-2 font-body text-xs text-ink-muted">
                          {ev.summary}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-bronze" />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-card border border-white/[0.06] bg-charcoal-100/40 p-5 font-body text-sm text-ink-muted">
                  Detailed event entries for this dynasty are being curated.
                </div>
              )}
            </section>

            {/* Associated Historical Figures */}
            <section>
              <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                <User className="h-5 w-5 text-bronze" />
                Rulers & Associated Figures
              </h2>
              {people.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {people.map((p) => (
                    <Link
                      key={p.id}
                      to={`/people/${p.slug ?? p.id}`}
                      className="card-editorial group flex items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-heading text-lg font-medium text-ink group-hover:text-bronze-light">
                          {p.name}
                        </p>
                        <p className="truncate font-body text-xs text-ink-muted">
                          {p.title ?? p.role ?? ''}
                          {(p.birth_year || p.death_year)
                            ? ` · ${formatDateRange(p.birth_year, p.death_year, { approximate: true })}`
                            : ''}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-bronze" />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="font-body text-sm text-ink-muted">
                  No individual biographical records are linked to this dynasty yet.
                </p>
              )}
            </section>

            {/* Capitals & Associated Places */}
            {places.length > 0 && (
              <section>
                <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                  <MapPin className="h-5 w-5 text-bronze" />
                  Capitals, Monuments & Key Sites
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {places.map((pl) => (
                    <Link
                      key={pl.id}
                      to={`/places?selected=${pl.slug}`}
                      className="card-editorial group flex items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <p className="font-heading text-lg font-medium text-ink group-hover:text-bronze-light">
                          {pl.name}
                        </p>
                        <p className="font-body text-xs text-ink-muted">{pl.region}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-bronze" />
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-24 card-editorial p-6">
              <h3 className="mb-4 font-body text-xs font-semibold uppercase tracking-wider text-bronze">
                Dynastic Overview
              </h3>
              <dl className="space-y-3.5">
                <div className="border-b border-white/[0.04] pb-3">
                  <dt className="font-body text-xs text-ink-muted">Period</dt>
                  <dd className="mt-0.5 font-numeric text-sm font-medium text-ink">
                    {dynasty.period}
                  </dd>
                </div>
                {dynasty.founder && (
                  <div className="border-b border-white/[0.04] pb-3">
                    <dt className="font-body text-xs text-ink-muted">Founder</dt>
                    <dd className="mt-0.5 font-body text-sm font-medium text-ink">
                      {dynasty.founder}
                    </dd>
                  </div>
                )}
                {dynasty.capital && (
                  <div className="border-b border-white/[0.04] pb-3">
                    <dt className="font-body text-xs text-ink-muted">Capital(s)</dt>
                    <dd className="mt-0.5 font-body text-sm font-medium text-ink">
                      {dynasty.capital}
                    </dd>
                  </div>
                )}
                {dynasty.region && (
                  <div className="border-b border-white/[0.04] pb-3">
                    <dt className="font-body text-xs text-ink-muted">Historical Region</dt>
                    <dd className="mt-0.5 font-body text-sm font-medium text-ink">
                      {dynasty.region}
                    </dd>
                  </div>
                )}
                {era && (
                  <div>
                    <dt className="font-body text-xs text-ink-muted">Historical Era</dt>
                    <dd className="mt-0.5 font-body text-sm font-medium text-bronze-light">
                      <Link to={`/eras/${era.slug}`} className="hover:underline">
                        {era.name}
                      </Link>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}

export default DynastyDetailPage;
