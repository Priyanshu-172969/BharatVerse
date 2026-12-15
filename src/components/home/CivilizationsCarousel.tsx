import { useRef, useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, FolderOpen } from 'lucide-react';
import { useCivilizations, useCollections } from '../../lib/queries';
import { QueryErrorState } from '../ui/QueryErrorState';
import type { CivilizationRow, CollectionRow } from '../../types/database';

export function CivilizationsCarousel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [touchStart, setTouchStart] = useState(0);
  const { data: civilizations, loading, error, refetch } = useCivilizations();
  const { data: collections } = useCollections();

  const checkScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', checkScroll, { passive: true });
    checkScroll();
    return () => el.removeEventListener('scroll', checkScroll);
  }, [checkScroll, civilizations]);

  const scroll = (dir: 'left' | 'right') => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir === 'left' ? -380 : 380, behavior: 'smooth' });
  };

  const handleTouchStart = (e: React.TouchEvent) => setTouchStart(e.touches[0].clientX);
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStart - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) scroll(diff > 0 ? 'right' : 'left');
  };

  const featuredCollections = (collections ?? []).slice(0, 4);

  return (
    <>
      <section className="border-t border-white/[0.04] py-20">
        <div className="container-content mb-10 flex items-end justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-px w-10 bg-bronze/40" />
              <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
                Civilizations & Eras
              </span>
            </div>
            <h2 className="font-heading text-h2 font-medium leading-tight text-ink">
              Major Epochs of the Subcontinent
            </h2>
          </div>
          <div className="hidden gap-2 md:flex">
            <button
              onClick={() => scroll('left')}
              disabled={!canScrollLeft}
              className="icon-btn h-9 w-9 disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Scroll civilizations left"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => scroll('right')}
              disabled={!canScrollRight}
              className="icon-btn h-9 w-9 disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Scroll civilizations right"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {error ? (
          <div className="container-content">
            <QueryErrorState message={error} onRetry={refetch} />
          </div>
        ) : loading ? (
          <div className="container-content grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="skeleton h-64" />
            <div className="skeleton h-64" />
            <div className="skeleton h-64" />
          </div>
        ) : (
          <div
            ref={scrollRef}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="flex snap-x-mandatory gap-5 overflow-x-auto px-6 pb-6 scrollbar-hide lg:px-10"
          >
            {(civilizations ?? []).map((civ: CivilizationRow) => {
              const target = civ.era_id
                ? `/eras/${civ.era_id}`
                : `/explore?civilization=${civ.id}`;
              return (
                <Link
                  key={civ.id}
                  to={target}
                  className="group relative w-[330px] shrink-0 snap-start overflow-hidden rounded-card border border-white/[0.06] bg-charcoal-100/60 transition-all duration-200 ease-calm hover:-translate-y-1 hover:border-bronze/30"
                >
                  <div className="relative h-36 overflow-hidden border-b border-white/[0.04]">
                    {civ.image_url ? (
                      <img
                        src={civ.image_url}
                        alt={civ.name}
                        className="h-full w-full object-cover opacity-55 transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className="absolute inset-0 transition-transform duration-500 ease-calm group-hover:scale-105"
                        style={{ background: `linear-gradient(135deg, ${getGradient(civ.id)})` }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-charcoal-100 via-charcoal-100/35 to-transparent" />
                    <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between">
                      <span className="font-numeric text-xs text-bronze-light">{civ.period}</span>
                    </div>
                  </div>

                  <div className="p-5">
                    <h3 className="mb-2 font-heading text-xl font-medium leading-tight text-ink">
                      {civ.name}
                    </h3>
                    <p className="mb-4 line-clamp-3 font-body text-sm leading-relaxed text-ink-muted">
                      {civ.description}
                    </p>
                    <div className="flex items-center justify-between border-t border-white/[0.04] pt-3">
                      <span className="font-body text-xs text-ink-muted">Explore epoch</span>
                      <span className="flex items-center gap-1 font-body text-xs text-bronze">
                        Open <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {featuredCollections.length > 0 && (
        <section className="container-content border-t border-white/[0.04] py-20">
          <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <div className="mb-3 flex items-center gap-2">
                <span className="h-px w-10 bg-bronze/40" />
                <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
                  Curated Journeys
                </span>
              </div>
              <h2 className="font-heading text-h2 font-medium leading-tight text-ink">
                Historical Collections
              </h2>
            </div>
            <Link to="/collections" className="btn-secondary shrink-0 text-xs">
              Browse collections <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {featuredCollections.map((col: CollectionRow) => (
              <Link
                key={col.id}
                to={`/collections/${col.slug ?? col.id}`}
                className="card-editorial group flex flex-col justify-between p-5"
              >
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-bronze/20 bg-bronze/10">
                      <FolderOpen className="h-5 w-5 text-bronze" />
                    </div>
                    {col.era_range && (
                      <span className="font-numeric text-[11px] text-ink-muted">{col.era_range}</span>
                    )}
                  </div>
                  <h3 className="mb-2 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                    {col.title}
                  </h3>
                  {col.description && (
                    <p className="line-clamp-3 font-body text-xs leading-relaxed text-ink-muted">
                      {col.description}
                    </p>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.04] pt-3">
                  <span className="font-numeric text-xs text-bronze">
                    {col.event_ids?.length ?? 0} curated entries
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-bronze" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function getGradient(id: string): string {
  const gradients: Record<string, string> = {
    indus: '#2E353D, #1A1E22',
    vedic: '#3A424B, #242A30',
    mahajanapadas: '#2E353D, #1A1E22',
    mauryan: '#3A2E22, #1A1E22',
    gupta: '#2E353D, #242A30',
    chola: '#3A2E22, #2E353D',
    vijayanagara: '#2E353D, #3A424B',
    maratha: '#3A2E22, #1A1E22',
    freedom: '#2E353D, #3A424B',
  };
  return gradients[id] ?? '#2E353D, #1A1E22';
}

export default CivilizationsCarousel;
