import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  GraduationCap,
  Info,
  Landmark,
  MapPin,
  Network,
  Scroll,
  Share2,
  Atom,
  BookOpen,
  CircleDollarSign,
} from 'lucide-react';
import { CONFIDENCE_LEVELS, EVIDENCE_TYPES } from '../lib/constants';
import { formatDateRange } from '../lib/dates';
import { shareArchiveItem } from '../lib/share';
import { useBookmarks } from '../context/BookmarkContext';
import { useToast } from '../context/ToastContext';
import {
  useCivilizations,
  useEras,
  useEvent,
  useEventEvidence,
  useEventRelations,
} from '../lib/queries';
import { usePageMetadata } from '../lib/seo';
import { SkeletonArticle } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import type { ArticleSection, RippleStage } from '../types/database';

const EVIDENCE_ICONS: Record<
  string,
  React.ComponentType<{ className?: string; style?: React.CSSProperties }>
> = {
  archaeology: Landmark,
  inscriptions: Scroll,
  coins: CircleDollarSign,
  literary: BookOpen,
  foreign: Globe,
  carbon: Atom,
  academic: GraduationCap,
  primary: FileText,
};

export function EventPage() {
  const { slug, id } = useParams();
  const lookup = slug ?? id;

  const { data: event, loading, error, refetch } = useEvent(lookup);
  const { data: evidenceSources } = useEventEvidence(event?.id);
  const { data: relations } = useEventRelations(event?.id);
  const { data: civilizations } = useCivilizations();
  const { data: eras } = useEras();

  const [activeSection, setActiveSection] = useState('overview');
  const [readingProgress, setReadingProgress] = useState(0);
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { showToast } = useToast();

  usePageMetadata(event?.title, event?.summary);

  const sections = useMemo<ArticleSection[]>(() => {
    const raw = event?.article_body?.sections;
    return Array.isArray(raw) ? raw : [];
  }, [event?.article_body]);

  const rippleStages = useMemo<RippleStage[]>(() => {
    return Array.isArray(event?.ripple_stages) ? event.ripple_stages : [];
  }, [event?.ripple_stages]);

  const interestingFacts = useMemo<string[]>(() => {
    return Array.isArray(event?.interesting_facts) ? event.interesting_facts : [];
  }, [event?.interesting_facts]);

  useEffect(() => {
    const handler = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setReadingProgress(docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0);
    };
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => {
    if (sections.length === 0) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: '-28% 0px -60% 0px' },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [sections]);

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
        <QueryErrorState title="Unable to load historical event" message={error} onRetry={refetch} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container-content py-28 text-center">
        <h1 className="mb-4 font-heading text-h2 text-ink">Historical Event Not Found</h1>
        <p className="mb-8 font-body text-ink-muted">
          This historical entry could not be found in the BharatVerse archive.
        </p>
        <Link to="/timeline" className="btn-primary">
          Return to Timeline
        </Link>
      </div>
    );
  }

  const civ = civilizations?.find((c) => c.id === event.civilization_id);
  const era = eras?.find((er) => er.id === event.era_id);
  const confidence =
    CONFIDENCE_LEVELS[event.confidence as keyof typeof CONFIDENCE_LEVELS] ??
    CONFIDENCE_LEVELS.likely;
  const dateDisplay = formatDateRange(event.year, event.end_year, {
    approximate: event.is_approximate ?? false,
    displayOverride: event.date_display,
  });
  const bookmarked = isBookmarked(event.id, 'event');

  const navTabs = [
    ...sections.map((s) => ({ id: s.id, title: s.title })),
    ...(rippleStages.length > 0 ? [{ id: 'ripple-effect', title: 'Historical Context & Impact' }] : []),
    { id: 'connected', title: 'Connected History' },
    { id: 'sources', title: 'Sources & Evidence' },
  ];

  const handleShare = async () => {
    const res = await shareArchiveItem({
      title: `${event.title} | BharatVerse`,
      text: event.summary,
    });
    if (res === 'shared') showToast('Shared historical article', 'info');
    else if (res === 'copied') showToast('Article link copied to clipboard', 'info');
    else showToast('Unable to copy link', 'error');
  };

  const handleBookmark = () => {
    const added = toggleBookmark({
      id: event.id,
      type: 'event',
      title: event.title,
      subtitle: event.category,
      dateLabel: dateDisplay,
      route: `/events/${event.slug ?? event.id}`,
    });
    showToast(added ? 'Saved to library' : 'Removed from saved items', 'bookmark');
  };

  return (
    <article className="relative">
      <div className="fixed left-0 right-0 top-[72px] z-50 h-0.5 bg-transparent">
        <div
          className="h-full bg-bronze transition-all duration-150"
          style={{ width: `${readingProgress}%` }}
        />
      </div>

      <header className="relative overflow-hidden border-b border-white/[0.06] bg-charcoal-50/30">
        <div className="container-content relative z-10 py-14 lg:py-20">
          <Link
            to="/timeline"
            className="mb-8 inline-flex items-center gap-2 font-body text-sm text-ink-muted transition-colors hover:text-bronze"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Timeline
          </Link>

          <div className="mb-5 flex flex-wrap items-center gap-3">
            <span className="chip chip-bronze capitalize">{event.category}</span>
            <span className="font-numeric text-sm text-bronze">{dateDisplay}</span>
            {era && (
              <Link to={`/eras/${era.slug}`} className="chip hover:chip-bronze">
                {era.name}
              </Link>
            )}
            {civ && (
              <Link to={`/explore?civilization=${civ.id}`} className="chip hover:chip-bronze">
                {civ.name}
              </Link>
            )}
            {event.location && (
              <span className="flex items-center gap-1 font-body text-xs text-ink-muted">
                <MapPin className="h-3.5 w-3.5" /> {event.location}
              </span>
            )}
            {event.reading_time_min && (
              <span className="flex items-center gap-1 font-body text-xs text-ink-muted">
                <Clock className="h-3.5 w-3.5" /> {event.reading_time_min} min read
              </span>
            )}
          </div>

          <h1 className="mb-6 max-w-4xl font-heading text-4xl font-medium leading-[1.08] text-ink text-balance sm:text-h1">
            {event.title}
          </h1>
          <p className="mb-8 max-w-3xl font-body text-body-lg leading-relaxed text-ink-secondary">
            {event.summary}
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <button onClick={handleBookmark} className="btn-primary">
              <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-charcoal' : ''}`} />
              {bookmarked ? 'Saved' : 'Save Article'}
            </button>
            <button className="btn-secondary" onClick={handleShare}>
              <Share2 className="h-4 w-4" /> Share
            </button>
          </div>
        </div>
      </header>

      {navTabs.length > 0 && (
        <div className="sticky top-[72px] z-40 border-b border-white/[0.06] bg-charcoal/85 backdrop-blur-xl">
          <div className="container-content">
            <nav className="flex gap-1 overflow-x-auto scrollbar-hide" aria-label="Article sections">
              {navTabs.map((section) => (
                <button
                  key={section.id}
                  onClick={() => {
                    setActiveSection(section.id);
                    document.getElementById(section.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`relative whitespace-nowrap px-4 py-3.5 font-body text-sm transition-colors ${
                    activeSection === section.id
                      ? 'text-ink'
                      : 'text-ink-muted hover:text-ink-secondary'
                  }`}
                >
                  {section.title}
                  {activeSection === section.id && (
                    <span className="absolute bottom-0 left-4 right-4 h-0.5 rounded-full bg-bronze" />
                  )}
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      <div className="container-content py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="reading-column">
              {sections.length > 0 ? (
                sections.map((section, sIdx) => (
                  <section key={section.id} id={section.id} className="mb-12 scroll-mt-32">
                    <h2 className="mb-6 font-heading text-h3 font-medium text-ink">
                      {section.title}
                    </h2>
                    {section.paragraphs.map((para, pIdx) => (
                      <p
                        key={pIdx}
                        className={`mb-6 font-body text-body-lg leading-[1.8] text-ink-secondary ${
                          sIdx === 0 && pIdx === 0 ? 'drop-cap' : ''
                        }`}
                      >
                        {para}
                      </p>
                    ))}
                    {section.footnotes && section.footnotes.length > 0 && (
                      <div className="mt-4 border-l-2 border-bronze/25 pl-4">
                        <p className="mb-1 font-body text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Footnotes
                        </p>
                        {section.footnotes.map((fn) => (
                          <p key={fn.ref} className="mb-1 font-body text-xs text-ink-muted">
                            <span className="text-bronze">[{fn.ref}]</span> {fn.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </section>
                ))
              ) : (
                <section className="mb-12 rounded-card border border-bronze/25 bg-bronze/[0.05] p-6">
                  <div className="flex items-start gap-3">
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-bronze" />
                    <div>
                      <h2 className="font-heading text-xl font-medium text-ink">
                        Historical Article Under Editorial Preparation
                      </h2>
                      <p className="mt-2 font-body text-sm leading-relaxed text-ink-secondary">
                        A full multi-section scholarly essay for this record is still being
                        prepared and verified against primary sources. The summary, chronology,
                        and connected archive links below reflect currently verified data.
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {rippleStages.length > 0 && (
                <section id="ripple-effect" className="mb-12 scroll-mt-32">
                  <h2 className="mb-4 font-heading text-h3 font-medium text-ink">
                    Historical Context & Consequences
                  </h2>
                  <p className="mb-8 font-body text-body-lg leading-[1.8] text-ink-secondary">
                    Causation, immediate developments, and documented historical outcomes.
                  </p>
                  <RippleEffect stages={rippleStages} />
                </section>
              )}

              <section id="connected" className="mb-12 scroll-mt-32">
                <h2 className="mb-6 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                  <Network className="h-5 w-5 text-bronze" /> Connected History
                </h2>

                {((relations?.personalities.length ?? 0) > 0 ||
                  (relations?.dynasties.length ?? 0) > 0 ||
                  (relations?.places.length ?? 0) > 0) ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {relations?.personalities.map((p) => (
                      <Link
                        key={`p-${p.id}`}
                        to={`/people/${p.slug ?? p.id}`}
                        className="card-editorial group flex items-center justify-between gap-3 p-4"
                      >
                        <div>
                          <span className="font-body text-[10px] font-semibold uppercase tracking-wider text-bronze">
                            Historical Figure
                          </span>
                          <p className="font-body text-sm font-medium text-ink group-hover:text-bronze-light">
                            {p.name}
                          </p>
                          <p className="font-body text-xs text-ink-muted">
                            {p.title ?? p.role ?? p.historical_period}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-bronze" />
                      </Link>
                    ))}
                    {relations?.dynasties.map((d) => (
                      <Link
                        key={`d-${d.id}`}
                        to={`/dynasties/${d.slug ?? d.id}`}
                        className="card-editorial group flex items-center justify-between gap-3 p-4"
                      >
                        <div>
                          <span className="font-body text-[10px] font-semibold uppercase tracking-wider text-bronze">
                            Dynasty / Kingdom
                          </span>
                          <p className="font-body text-sm font-medium text-ink group-hover:text-bronze-light">
                            {d.name}
                          </p>
                          <p className="font-numeric text-xs text-ink-muted">{d.period}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-bronze" />
                      </Link>
                    ))}
                    {relations?.places.map((pl) => (
                      <Link
                        key={`pl-${pl.id}`}
                        to={`/places?selected=${pl.slug}`}
                        className="card-editorial group flex items-center justify-between gap-3 p-4"
                      >
                        <div>
                          <span className="font-body text-[10px] font-semibold uppercase tracking-wider text-bronze">
                            Historical Place
                          </span>
                          <p className="font-body text-sm font-medium text-ink group-hover:text-bronze-light">
                            {pl.name}
                          </p>
                          <p className="font-body text-xs text-ink-muted">{pl.region}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-bronze" />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-sm text-ink-muted">
                    No direct relational links have been published for this event yet.
                  </p>
                )}
              </section>

              {interestingFacts.length > 0 && (
                <section className="mb-12">
                  <h2 className="mb-6 font-heading text-h3 font-medium text-ink">
                    Archival Notes
                  </h2>
                  <div className="space-y-3">
                    {interestingFacts.map((fact, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-3 rounded-card border border-white/[0.06] bg-charcoal-100/40 p-4"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bronze/15 font-numeric text-xs font-medium text-bronze">
                          {i + 1}
                        </span>
                        <p className="font-body text-sm leading-relaxed text-ink-secondary">
                          {fact}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section id="sources" className="scroll-mt-32">
                <h2 className="mb-6 font-heading text-h3 font-medium text-ink">
                  Sources & Primary Evidence
                </h2>
                {evidenceSources && evidenceSources.length > 0 ? (
                  <div className="space-y-3">
                    {evidenceSources.map((ev) => {
                      const Icon = EVIDENCE_ICONS[ev.evidence_type] ?? FileText;
                      const meta =
                        EVIDENCE_TYPES[ev.evidence_type as keyof typeof EVIDENCE_TYPES];
                      return (
                        <details key={ev.id} className="card-editorial group p-4" open>
                          <summary className="flex cursor-pointer items-center gap-3">
                            <Icon
                              className="h-5 w-5 shrink-0"
                              style={{ color: meta?.color ?? '#B88746' }}
                            />
                            <span className="flex-1 font-body text-sm font-medium text-ink">
                              {ev.source_title ?? meta?.label ?? ev.evidence_type}
                            </span>
                            {ev.confidence && (
                              <span className="chip text-xs capitalize">{ev.confidence}</span>
                            )}
                            <ChevronRight className="h-4 w-4 text-ink-muted transition-transform group-open:rotate-90" />
                          </summary>
                          <div className="mt-3 space-y-1 pl-8">
                            {ev.description && (
                              <p className="font-body text-sm text-ink-secondary">
                                {ev.description}
                              </p>
                            )}
                            {(ev.author_or_institution || ev.publication_info) && (
                              <p className="font-body text-xs text-ink-muted">
                                {[ev.author_or_institution, ev.publication_info]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-card border border-white/[0.06] bg-charcoal-100/40 p-5 font-body text-sm text-ink-muted">
                    Primary source citations are pending editorial entry for this record.
                  </div>
                )}
              </section>
            </div>
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-32 space-y-6">
              <div className="card-editorial p-5">
                <h3 className="mb-3 font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Evidentiary Basis
                </h3>
                <div className="mb-3 flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: confidence.color }}
                  />
                  <span className="font-heading text-lg font-medium text-ink">
                    {confidence.label}
                  </span>
                </div>
                <div className="flex gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-1.5 flex-1 rounded-full"
                      style={{
                        backgroundColor:
                          i < confidence.segments ? confidence.color : 'rgba(255,255,255,0.08)',
                      }}
                    />
                  ))}
                </div>
                {event.editorial_note && (
                  <p className="mt-3 font-body text-xs text-ink-muted">{event.editorial_note}</p>
                )}
              </div>

              <div className="card-editorial p-5">
                <h3 className="mb-4 font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Archival Metadata
                </h3>
                <dl className="space-y-3">
                  <div className="flex justify-between gap-3">
                    <dt className="font-body text-sm text-ink-muted">Date</dt>
                    <dd className="text-right font-numeric text-sm text-ink">{dateDisplay}</dd>
                  </div>
                  {event.location && (
                    <div className="flex justify-between gap-3">
                      <dt className="font-body text-sm text-ink-muted">Location</dt>
                      <dd className="text-right font-body text-sm text-ink">{event.location}</dd>
                    </div>
                  )}
                  {era && (
                    <div className="flex justify-between gap-3">
                      <dt className="font-body text-sm text-ink-muted">Historical Era</dt>
                      <dd className="text-right font-body text-sm text-bronze-light">
                        <Link to={`/eras/${era.slug}`} className="hover:underline">
                          {era.name}
                        </Link>
                      </dd>
                    </div>
                  )}
                  {civ && (
                    <div className="flex justify-between gap-3">
                      <dt className="font-body text-sm text-ink-muted">Civilization</dt>
                      <dd className="text-right font-body text-sm text-ink">{civ.name}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="font-body text-sm text-ink-muted">Domain</dt>
                    <dd className="text-right font-body text-sm capitalize text-ink">
                      {event.category}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}

function RippleEffect({ stages }: { stages: RippleStage[] }) {
  const [expanded, setExpanded] = useState<number | null>(0);

  return (
    <div className="space-y-0">
      {stages.map((stage, i) => (
        <div key={stage.title} className="relative flex items-start gap-4">
          {i < stages.length - 1 && (
            <div className="absolute left-5 top-11 h-full w-px bg-gradient-to-b from-bronze/40 to-transparent" />
          )}
          <button
            onClick={() => setExpanded(expanded === i ? null : i)}
            className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-bronze/35 bg-charcoal-100 transition-colors hover:border-bronze"
            aria-expanded={expanded === i}
            aria-label={`Toggle ${stage.title}`}
          >
            <span className="font-numeric text-xs font-medium text-bronze">{i + 1}</span>
          </button>
          <div className="flex-1 pb-7">
            <button
              onClick={() => setExpanded(expanded === i ? null : i)}
              className="flex items-center gap-2 text-left"
            >
              <h3 className="font-heading text-lg font-medium text-ink">{stage.title}</h3>
              <ChevronDown
                className={`h-4 w-4 text-ink-muted transition-transform ${
                  expanded === i ? 'rotate-180' : ''
                }`}
              />
            </button>
            <p className="mt-1 font-body text-sm leading-relaxed text-ink-secondary">
              {stage.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default EventPage;
