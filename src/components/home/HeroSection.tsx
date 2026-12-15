import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Quote,
  BadgeCheck,
  BookOpen,
} from 'lucide-react';
import { BharatVerseLogo } from '../brand/BharatVerseLogo';
import { VERIFIED_HISTORICAL_QUOTES } from '../../lib/constants';
import { formatDateRange } from '../../lib/dates';
import { useCountUp, useInView } from '../../lib/hooks';
import { ParticleField } from '../effects/ParticleField';
import { useEvents, useStats } from '../../lib/queries';
import { QueryErrorState } from '../ui/QueryErrorState';
import type { EventRow } from '../../types/database';

function StatCounter({ value, label, start }: { value: number; label: string; start: boolean }) {
  const animated = useCountUp(value, 1400, start && value > 0);
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="font-numeric text-2xl font-medium text-bronze">
        {value > 0 ? animated.toLocaleString() : '—'}
      </span>
      <span className="font-body text-xs text-ink-muted">{label}</span>
    </div>
  );
}

export function HeroSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [statsRef, statsInView] = useInView<HTMLDivElement>({ threshold: 0.2 });
  const [touchStart, setTouchStart] = useState(0);

  const { data: events, loading: eventsLoading, error: eventsError, refetch: refetchEvents } = useEvents();
  const { data: stats } = useStats();

  // Select curated featured events first, falling back to well-attested milestone events
  const featuredHighlights = useMemo<EventRow[]>(() => {
    if (!events || events.length === 0) return [];
    const explicitlyFeatured = events.filter((e) => e.featured);
    if (explicitlyFeatured.length > 0) return explicitlyFeatured.slice(0, 6);
    const verified = events.filter((e) => e.confidence === 'verified');
    return (verified.length > 0 ? verified : events).slice(0, 6);
  }, [events]);

  // Curated archival spotlight (honest curated discovery — no fake day/month modulo)
  const spotlightEvent = useMemo<EventRow | null>(() => {
    if (!events || events.length === 0) return null;
    return events.find((e) => e.id === 'e5') ?? featuredHighlights[0] ?? events[0];
  }, [events, featuredHighlights]);

  const goPrev = useCallback(() => {
    setActiveIndex((i) => (i - 1 + featuredHighlights.length) % Math.max(featuredHighlights.length, 1));
  }, [featuredHighlights.length]);

  const goNext = useCallback(() => {
    setActiveIndex((i) => (i + 1) % Math.max(featuredHighlights.length, 1));
  }, [featuredHighlights.length]);

  useEffect(() => {
    if (featuredHighlights.length <= 1) return undefined;
    const interval = window.setInterval(
      () => setActiveIndex((i) => (i + 1) % featuredHighlights.length),
      7000,
    );
    return () => window.clearInterval(interval);
  }, [featuredHighlights.length]);

  useEffect(() => {
    const interval = window.setInterval(
      () => setQuoteIndex((i) => (i + 1) % VERIFIED_HISTORICAL_QUOTES.length),
      8000,
    );
    return () => window.clearInterval(interval);
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => setTouchStart(e.touches[0].clientX);
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStart - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) goNext();
      else goPrev();
    }
  };

  const realStats = useMemo(() => {
    if (!stats) return [];
    return [
      { label: 'Events Documented', value: stats.events },
      { label: 'Historical Figures', value: stats.personalities },
      { label: 'Dynasties & Kingdoms', value: stats.dynasties },
      { label: 'Historical Places', value: stats.places },
    ];
  }, [stats]);

  return (
    <section className="relative min-h-[calc(100vh-72px)] overflow-hidden border-b border-white/[0.04]">
      {/* Subtle archival background layers */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute left-1/2 top-1/2 h-[760px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.06]"
          style={{ background: 'radial-gradient(circle, rgba(184,135,70,0.4) 0%, transparent 60%)' }}
        />
        <svg className="absolute inset-0 h-full w-full opacity-[0.02]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="archive-grid" width="80" height="80" patternUnits="userSpaceOnUse">
              <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#B88746" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#archive-grid)" />
        </svg>
      </div>

      <ParticleField className="pointer-events-none absolute inset-0 h-full w-full" count={22} />

      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.04]">
        <BharatVerseLogo variant="emblem" className="h-[420px] w-[420px]" />
      </div>

      <div className="container-content relative z-10 grid min-h-[calc(100vh-72px)] grid-cols-1 items-center gap-12 py-14 lg:grid-cols-12 lg:py-20">
        {/* Left: Editorial headline, quote, CTAs, real DB metrics */}
        <div className="lg:col-span-7">
          <div className="mb-5 flex items-center gap-2">
            <span className="h-px w-10 bg-bronze/50" />
            <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
              Digital Historical Archive
            </span>
          </div>

          <h1 className="mb-5 font-heading text-4xl font-medium leading-[1.06] text-ink text-balance sm:text-h1">
            Explore the History of <span className="text-bronze">Bharat</span>
          </h1>

          <p className="mb-7 max-w-xl font-body text-body-lg leading-relaxed text-ink-secondary text-pretty">
            Discover the historical events, civilizations, ruling dynasties, biographies, and
            archaeological sites of the Indian subcontinent — organized chronologically and backed
            by primary evidence.
          </p>

          {/* Verified historical quotation */}
          <div className="mb-8 flex max-w-xl items-start gap-3 rounded-card border border-white/[0.06] bg-charcoal-100/50 p-4">
            <Quote className="mt-0.5 h-5 w-5 shrink-0 text-bronze/70" />
            <div className="relative min-h-[76px] flex-1">
              {VERIFIED_HISTORICAL_QUOTES.map((q, i) => (
                <div
                  key={q.source}
                  className={`transition-all duration-500 ease-calm ${
                    i === quoteIndex
                      ? 'relative opacity-100'
                      : 'pointer-events-none absolute inset-0 opacity-0'
                  }`}
                >
                  <p className="font-heading text-base italic leading-relaxed text-ink-secondary">
                    &ldquo;{q.text}&rdquo;
                  </p>
                  <p className="mt-1.5 font-body text-xs text-ink-muted">— {q.source}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mb-9 flex flex-wrap items-center gap-4">
            <Link to="/explore" className="btn-primary group">
              Explore History
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link to="/timeline" className="btn-secondary">
              <Clock className="h-4 w-4 text-bronze" />
              Discover the Timeline
            </Link>
          </div>

          {/* Real database statistics (only shown when loaded from database) */}
          {realStats.length > 0 && (
            <div ref={statsRef} className="grid grid-cols-2 gap-6 border-t border-white/[0.06] pt-6 sm:grid-cols-4">
              {realStats.map((stat) => (
                <StatCounter
                  key={stat.label}
                  value={stat.value}
                  label={stat.label}
                  start={statsInView}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right: Archival Spotlight & Curated Featured Discoveries */}
        <div className="lg:col-span-5">
          {spotlightEvent && (
            <Link
              to={`/events/${spotlightEvent.slug ?? spotlightEvent.id}`}
              className="mb-4 flex items-center gap-3 rounded-card border border-bronze/25 bg-bronze/[0.07] p-3.5 transition-all duration-200 hover:border-bronze/45 hover:bg-bronze/[0.12]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-bronze/15">
                <BookOpen className="h-5 w-5 text-bronze" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-body text-[11px] font-semibold uppercase tracking-wider text-bronze">
                  Curated Archival Spotlight · {formatDateRange(spotlightEvent.year, spotlightEvent.end_year, {
                    approximate: spotlightEvent.is_approximate ?? false,
                    displayOverride: spotlightEvent.date_display,
                  })}
                </p>
                <p className="truncate font-body text-sm font-medium text-ink">
                  {spotlightEvent.title}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-bronze" />
            </Link>
          )}

          {eventsError ? (
            <QueryErrorState
              title="Featured Discoveries Unavailable"
              message={eventsError}
              onRetry={refetchEvents}
            />
          ) : eventsLoading ? (
            <div className="skeleton h-80 w-full" />
          ) : featuredHighlights.length > 0 ? (
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="card-editorial relative overflow-hidden"
            >
              <div className="relative h-36 overflow-hidden border-b border-white/[0.06]">
                {featuredHighlights[activeIndex]?.image_url ? (
                  <img
                    src={featuredHighlights[activeIndex].image_url ?? ''}
                    alt={featuredHighlights[activeIndex].title}
                    className="h-full w-full object-cover opacity-50"
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="absolute inset-0 transition-all duration-700 ease-calm"
                    style={{ background: `linear-gradient(135deg, ${getDiscoveryGradient(activeIndex)})` }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal-100 via-charcoal-100/40 to-transparent" />
                <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-bronze" />
                    <span className="font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      Featured Historical Discoveries
                    </span>
                  </div>
                  <span className="font-numeric text-xs text-ink-muted">
                    {activeIndex + 1} / {featuredHighlights.length}
                  </span>
                </div>
              </div>

              <div className="p-5">
                {featuredHighlights[activeIndex] && (() => {
                  const event = featuredHighlights[activeIndex];
                  const dateText = formatDateRange(event.year, event.end_year, {
                    approximate: event.is_approximate ?? false,
                    displayOverride: event.date_display,
                  });
                  return (
                    <Link to={`/events/${event.slug ?? event.id}`} className="block min-h-[172px]">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="chip chip-bronze capitalize">{event.category}</span>
                        <span className="font-numeric text-sm text-bronze">{dateText}</span>
                        {event.confidence === 'verified' && (
                          <span className="flex items-center gap-1 rounded-full border border-indus/30 bg-indus/10 px-2 py-0.5">
                            <BadgeCheck className="h-3 w-3 text-indus" />
                            <span className="font-body text-[10px] font-medium text-indus">
                              Well-Attested
                            </span>
                          </span>
                        )}
                      </div>
                      <h3 className="mb-2 font-heading text-2xl font-medium leading-tight text-ink">
                        {event.title}
                      </h3>
                      <p className="mb-4 line-clamp-3 font-body text-sm leading-relaxed text-ink-secondary">
                        {event.summary}
                      </p>
                      <span className="inline-flex items-center gap-1.5 font-body text-xs font-medium text-bronze">
                        Read historical entry <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  );
                })()}

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-4">
                  <div className="flex gap-1.5">
                    {featuredHighlights.map((ev, i) => (
                      <button
                        key={ev.id}
                        onClick={() => setActiveIndex(i)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          i === activeIndex ? 'w-8 bg-bronze' : 'w-2 bg-white/15 hover:bg-white/30'
                        }`}
                        aria-label={`View featured discovery ${i + 1}: ${ev.title}`}
                      />
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={goPrev}
                      className="icon-btn h-8 w-8"
                      aria-label="Previous featured discovery"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={goNext}
                      className="icon-btn h-8 w-8"
                      aria-label="Next featured discovery"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function getDiscoveryGradient(index: number): string {
  const gradients = [
    '#3A2E22, #1A1E22',
    '#2E353D, #1A1E22',
    '#3A424B, #242A30',
    '#3A2E22, #2E353D',
    '#2E353D, #3A424B',
  ];
  return gradients[index % gradients.length];
}

export default HeroSection;
