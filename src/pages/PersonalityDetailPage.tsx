import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpen,
  Bookmark,
  Calendar,
  Crown,
  ExternalLink,
  MapPin,
  Share2,
  User,
  Users,
} from 'lucide-react';
import { usePersonality } from '../lib/queries';
import { formatDateRange } from '../lib/dates';
import { shareArchiveItem } from '../lib/share';
import { useBookmarks } from '../context/BookmarkContext';
import { useToast } from '../context/ToastContext';
import { usePageMetadata } from '../lib/seo';
import { SkeletonArticle } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';

function slugifyLookup(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function PersonalityDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = usePersonality(slug);
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { showToast } = useToast();

  const person = data?.personality ?? null;
  const relatedEvents = data?.relatedEvents ?? [];
  const connectedPeople = data?.connectedPeople ?? [];
  const linkedDynasties = data?.linkedDynasties ?? [];
  const structuredRelationships = data?.structuredRelationships ?? [];
  const evidenceSources = data?.evidenceSources ?? [];

  useEffect(() => {
    if (data?.redirectedSlug && data.redirectedSlug !== slug) {
      navigate(`/people/${data.redirectedSlug}`, { replace: true });
    }
  }, [data?.redirectedSlug, slug, navigate]);

  usePageMetadata(
    person ? person.name : 'Historical Figure',
    person?.meta_description ?? person?.short_description ?? person?.legacy ?? undefined,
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
        <QueryErrorState title="Unable to load biography" message={error} onRetry={refetch} />
      </div>
    );
  }

  if (!person) {
    return (
      <div className="container-content py-28 text-center">
        <h1 className="mb-4 font-heading text-h2 text-ink">Historical Figure Not Found</h1>
        <p className="mb-8 font-body text-ink-muted">
          This biographical record could not be located in the BharatVerse archive.
        </p>
        <Link to="/people" className="btn-primary">
          Return to Historical Figures
        </Link>
      </div>
    );
  }

  const lifespanText =
    person.birth_text || person.death_text
      ? [person.birth_text, person.death_text].filter(Boolean).join(' – ')
      : person.birth_year || person.death_year
        ? formatDateRange(person.birth_year, person.death_year, { approximate: true })
        : person.era ?? null;

  const activeText =
    person.active_start_year || person.active_end_year
      ? formatDateRange(person.active_start_year, person.active_end_year, { approximate: true })
      : null;

  const personSlug = person.slug ?? person.id;
  const bookmarked = isBookmarked(person.id, 'personality');

  const connectedByName = new Map(
    connectedPeople.map((cp) => [cp.name.toLowerCase(), cp]),
  );

  const structuredKeys = new Set(
    structuredRelationships.map((sr) => `${sr.relationshipType}:${sr.person.name.toLowerCase()}`),
  );

  const structuredLabelMap: Record<string, string> = {
    parent: 'Parents & Family',
    child: 'Children',
    spouse: 'Spouse',
    teacher: 'Teachers / Mentors',
    student: 'Students / Disciples',
    predecessor: 'Predecessor',
    successor: 'Successor',
    contemporary: 'Contemporaries',
  };

  const legacyRelationshipGroups: { label: string; names: string[] }[] = [
    ...(person.father && !structuredKeys.has(`parent:${person.father.toLowerCase()}`)
      ? [{ label: 'Father', names: [person.father] }]
      : []),
    ...(person.mother && !structuredKeys.has(`parent:${person.mother.toLowerCase()}`)
      ? [{ label: 'Mother', names: [person.mother] }]
      : []),
    ...(person.spouse && person.spouse.length > 0 ? [{ label: 'Spouse', names: person.spouse }] : []),
    ...(person.children && person.children.length > 0 ? [{ label: 'Children', names: person.children }] : []),
    ...(person.teacher && person.teacher.length > 0 ? [{ label: 'Teachers / Mentors', names: person.teacher }] : []),
    ...(person.students && person.students.length > 0 ? [{ label: 'Students / Disciples', names: person.students }] : []),
    ...(person.predecessor ? [{ label: 'Predecessor', names: [person.predecessor] }] : []),
    ...(person.successor ? [{ label: 'Successor', names: [person.successor] }] : []),
    ...(person.contemporaries && person.contemporaries.length > 0
      ? [{ label: 'Contemporaries', names: person.contemporaries }]
      : []),
  ];
  const facts: { label: string; value: string }[] = [
    ...(person.title ? [{ label: 'Historical Title', value: person.title }] : []),
    ...(person.occupation && person.occupation.length > 0
      ? [{ label: 'Occupation', value: person.occupation.join(', ') }]
      : person.role
        ? [{ label: 'Role', value: person.role }]
        : []),
    ...(lifespanText ? [{ label: 'Lifespan', value: lifespanText }] : []),
    ...(activeText ? [{ label: 'Active Period', value: activeText }] : []),
    ...(person.historical_period ? [{ label: 'Historical Period', value: person.historical_period }] : []),
    ...(person.dynasty ? [{ label: 'Dynasty', value: person.dynasty }] : []),
    ...(person.kingdom ? [{ label: 'Polity / Kingdom', value: person.kingdom }] : []),
    ...(person.civilization ? [{ label: 'Civilization', value: person.civilization }] : []),
    ...(person.birthplace ? [{ label: 'Birthplace', value: person.birthplace }] : []),
    ...(person.death_place ? [{ label: 'Place of Death', value: person.death_place }] : []),
    ...(person.region ? [{ label: 'Historical Region', value: person.region }] : []),
  ];

  const handleShare = async () => {
    const res = await shareArchiveItem({
      title: `${person.name} | BharatVerse`,
      text: person.short_description ?? person.famous_for ?? undefined,
    });
    if (res === 'shared') showToast('Shared biographical record', 'info');
    else if (res === 'copied') showToast('Profile link copied to clipboard', 'info');
    else showToast('Unable to copy share link', 'error');
  };

  const handleBookmark = () => {
    const added = toggleBookmark({
      id: person.id,
      type: 'personality',
      title: person.name,
      subtitle: person.title ?? person.role ?? person.historical_period ?? 'Historical Figure',
      dateLabel: lifespanText ?? activeText ?? '',
      route: `/people/${personSlug}`,
    });
    showToast(added ? 'Saved figure to library' : 'Removed from saved items', 'bookmark');
  };

  const externalSources = [
    ...(person.wikipedia_url ? [{ label: 'Wikipedia Reference', url: person.wikipedia_url }] : []),
    ...(person.britannica_url ? [{ label: 'Encyclopaedia Britannica', url: person.britannica_url }] : []),
  ];

  const textCitations = [
    ...(person.official_sources ?? []),
    ...(person.references ?? []),
    ...(person.citations ?? []),
  ].filter((s) => s && s.trim().length > 0);

  return (
    <article className="relative">
      {/* Editorial Hero */}
      <header className="border-b border-white/[0.06] bg-charcoal-50/30">
        <div className="container-content py-14 lg:py-20">
          <Link
            to="/people"
            className="mb-8 inline-flex items-center gap-2 font-body text-sm text-ink-muted transition-colors hover:text-bronze"
          >
            <ArrowLeft className="h-4 w-4" /> All Historical Figures
          </Link>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Portrait Column */}
            <div className="lg:col-span-3">
              {person.image_url || person.thumbnail_url ? (
                <img
                  src={person.image_url ?? person.thumbnail_url ?? ''}
                  alt={`Historical portrait of ${person.name}`}
                  className="aspect-[4/5] w-full max-w-[260px] rounded-card border border-bronze/25 object-cover shadow-2xl"
                />
              ) : (
                <div className="flex aspect-[4/5] w-full max-w-[240px] flex-col items-center justify-center rounded-card border border-bronze/20 bg-charcoal-100/70 p-6 text-center">
                  <User className="mb-3 h-14 w-14 text-bronze/75" />
                  <span className="font-heading text-lg text-ink-secondary">{person.name}</span>
                  {person.century && (
                    <span className="mt-1 font-numeric text-xs text-ink-muted">{person.century}</span>
                  )}
                </div>
              )}
            </div>

            {/* Identity & Lead Summary */}
            <div className="lg:col-span-9">
              <div className="mb-4 flex flex-wrap items-center gap-2.5">
                {person.historical_period && (
                  <span className="chip chip-bronze">{person.historical_period}</span>
                )}
                {lifespanText && (
                  <span className="font-numeric text-sm text-bronze">{lifespanText}</span>
                )}
                {person.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indus/30 bg-indus/10 px-2.5 py-0.5 font-body text-xs text-indus">
                    <BadgeCheck className="h-3.5 w-3.5" /> Historically Attested
                  </span>
                )}
                {person.verified === false && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-saffron/30 bg-saffron/10 px-2.5 py-0.5 font-body text-xs text-saffron-light">
                    Traditional / Epic Tradition
                  </span>
                )}
              </div>

              <h1 className="mb-2 font-heading text-4xl font-medium leading-[1.08] text-ink sm:text-h1">
                {person.name}
              </h1>

              {person.alternate_names && person.alternate_names.length > 0 && (
                <p className="mb-4 font-body text-sm text-ink-muted">
                  Also known as: {person.alternate_names.join(' · ')}
                </p>
              )}

              {(person.short_description || person.famous_for || person.legacy) && (
                <p className="mb-7 max-w-3xl font-body text-body-lg leading-relaxed text-ink-secondary">
                  {person.short_description ?? person.famous_for ?? person.legacy}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button onClick={handleBookmark} className="btn-primary">
                  <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-charcoal' : ''}`} />
                  {bookmarked ? 'Saved' : 'Save Figure'}
                </button>
                <button onClick={handleShare} className="btn-secondary">
                  <Share2 className="h-4 w-4" />
                  Share
                </button>
                {person.dynasty && (
                  <Link
                    to={`/dynasties/${slugifyLookup(person.dynasty)}`}
                    className="btn-ghost border border-white/10"
                  >
                    <Crown className="h-4 w-4 text-bronze" />
                    {person.dynasty}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content + Facts Sidebar */}
      <div className="container-content py-14">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Main Biography Column */}
          <div className="space-y-12 lg:col-span-8">
            {(person.biography || person.famous_for || person.legacy) && (
              <section>
                <h2 className="mb-5 font-heading text-h3 font-medium text-ink">
                  Historical Biography & Significance
                </h2>
                <div className="space-y-4 font-body text-body-lg leading-[1.8] text-ink-secondary">
                  {person.biography && <p className="drop-cap">{person.biography}</p>}
                  {person.famous_for && <p>{person.famous_for}</p>}
                  {person.legacy && person.legacy !== person.famous_for && <p>{person.legacy}</p>}
                </div>
              </section>
            )}

            {/* Personal Timeline: Lifespan vs Active Period */}
            {(person.birth_year || person.death_year || person.active_start_year) && (
              <section className="card-editorial p-6">
                <h2 className="mb-4 flex items-center gap-2 font-heading text-xl font-medium text-ink">
                  <Calendar className="h-5 w-5 text-bronze" />
                  Personal Chronology
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {lifespanText && (
                    <div className="rounded-btn border border-white/[0.06] bg-charcoal-50/50 p-4">
                      <p className="font-body text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        Documented Lifespan
                      </p>
                      <p className="mt-1 font-numeric text-base text-ink">{lifespanText}</p>
                    </div>
                  )}
                  {activeText && (
                    <div className="rounded-btn border border-bronze/25 bg-bronze/[0.07] p-4">
                      <p className="font-body text-xs font-semibold uppercase tracking-wider text-bronze">
                        Historically Active / Reign Period
                      </p>
                      <p className="mt-1 font-numeric text-base text-ink">{activeText}</p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Major Achievements */}
            {person.achievements && person.achievements.length > 0 && (
              <section>
                <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                  <Award className="h-5 w-5 text-bronze" />
                  Documented Contributions & Achievements
                </h2>
                <ul className="space-y-3">
                  {person.achievements.map((item, idx) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 rounded-card border border-white/[0.06] bg-charcoal-100/40 p-4"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bronze/15 font-numeric text-xs font-medium text-bronze">
                        {idx + 1}
                      </span>
                      <span className="font-body text-sm leading-relaxed text-ink-secondary">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Notable Works */}
            {person.notable_works && person.notable_works.length > 0 && (
              <section>
                <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                  <BookOpen className="h-5 w-5 text-bronze" />
                  Notable Works & Monuments
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  {person.notable_works.map((work) => (
                    <span key={work} className="chip chip-bronze text-xs">
                      {work}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Linked Dynasties */}
            {linkedDynasties.length > 0 && (
              <section>
                <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                  <Crown className="h-5 w-5 text-bronze" />
                  Associated Dynasties & Kingdoms
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {linkedDynasties.map((dyn) => (
                    <Link
                      key={dyn.id}
                      to={`/dynasties/${dyn.slug ?? dyn.id}`}
                      className="card-editorial group flex items-center justify-between p-4"
                    >
                      <div className="min-w-0">
                        <p className="font-numeric text-xs text-bronze">{dyn.period}</p>
                        <h3 className="font-heading text-lg font-medium text-ink group-hover:text-bronze-light">
                          {dyn.name}
                        </h3>
                        {dyn.relationRole && (
                          <p className="font-body text-xs capitalize text-ink-muted">
                            Role: {dyn.relationRole.replace(/_/g, ' ')}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-bronze" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Structured & Connected Historical Figures */}
            {(structuredRelationships.length > 0 || legacyRelationshipGroups.length > 0) && (
              <section>
                <h2 className="mb-5 flex items-center gap-2 font-heading text-h3 font-medium text-ink">
                  <Users className="h-5 w-5 text-bronze" />
                  Historical Relationships & Contemporaries
                </h2>
                {structuredRelationships.length > 0 && (
                  <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {structuredRelationships.map((sr, idx) => (
                      <Link
                        key={`${sr.relationshipType}-${sr.person.id}-${idx}`}
                        to={`/people/${sr.person.slug ?? sr.person.id}`}
                        className="card-editorial group flex items-start justify-between gap-3 p-4"
                      >
                        <div className="min-w-0">
                          <span className="font-body text-[11px] font-semibold uppercase tracking-wider text-bronze">
                            {structuredLabelMap[sr.relationshipType] ?? sr.relationshipType}
                          </span>
                          <h3 className="mt-0.5 font-heading text-lg font-medium text-ink group-hover:text-bronze-light">
                            {sr.person.name}
                          </h3>
                          {(sr.notes || sr.person.title) && (
                            <p className="mt-1 line-clamp-2 font-body text-xs text-ink-muted">
                              {sr.notes ?? sr.person.title}
                            </p>
                          )}
                        </div>
                        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-bronze" />
                      </Link>
                    ))}
                  </div>
                )}
                {legacyRelationshipGroups.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {legacyRelationshipGroups.map((grp) => (
                      <div
                        key={grp.label}
                        className="rounded-card border border-white/[0.06] bg-charcoal-100/40 p-4"
                      >
                        <p className="mb-2 font-body text-xs font-semibold uppercase tracking-wider text-bronze">
                          {grp.label}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {grp.names.map((name) => {
                            const linked = connectedByName.get(name.toLowerCase());
                            if (linked) {
                              return (
                                <Link
                                  key={name}
                                  to={`/people/${linked.slug ?? linked.id}`}
                                  className="chip hover:chip-bronze text-xs"
                                >
                                  {name}
                                </Link>
                              );
                            }
                            return (
                              <Link
                                key={name}
                                to={`/people?q=${encodeURIComponent(name)}`}
                                className="chip hover:chip-bronze text-xs"
                              >
                                {name}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Related Events */}
            {relatedEvents.length > 0 && (
              <section>
                <h2 className="mb-5 font-heading text-h3 font-medium text-ink">
                  Related Historical Events
                </h2>
                <div className="space-y-3">
                  {relatedEvents.map((ev) => (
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
                        <p className="line-clamp-1 font-body text-xs text-ink-muted">
                          {ev.summary}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-bronze" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Sources, Evidence & Citations */}
            {(evidenceSources.length > 0 || externalSources.length > 0 || textCitations.length > 0) && (
              <section>
                <h2 className="mb-5 font-heading text-h3 font-medium text-ink">
                  Historical Sources & Citations
                </h2>
                <div className="space-y-3">
                  {evidenceSources.map((src) => (
                    <div
                      key={src.id}
                      className="rounded-card border border-bronze/20 bg-charcoal-100/50 p-4"
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="chip chip-bronze capitalize text-[11px]">
                          {src.evidence_type}
                        </span>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-body text-xs text-bronze hover:text-bronze-light"
                          >
                            Source Link <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {src.source_title && (
                        <h3 className="font-heading text-base font-medium text-ink">
                          {src.source_title}
                        </h3>
                      )}
                      {(src.author_or_institution || src.publication_info) && (
                        <p className="mt-0.5 font-body text-xs text-ink-muted">
                          {[src.author_or_institution, src.publication_info].filter(Boolean).join(' — ')}
                        </p>
                      )}
                      {src.description && (
                        <p className="mt-2 font-body text-sm text-ink-secondary">{src.description}</p>
                      )}
                    </div>
                  ))}
                  {externalSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="card-editorial flex items-center justify-between p-4 text-sm text-ink-secondary hover:text-bronze-light"
                    >
                      <span>{src.label}</span>
                      <ExternalLink className="h-4 w-4 text-bronze" />
                    </a>
                  ))}
                  {textCitations.map((cite) => (
                    <div
                      key={cite}
                      className="rounded-card border border-white/[0.06] bg-charcoal-100/40 p-4 font-body text-sm text-ink-secondary"
                    >
                      {cite}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Historical Facts Panel */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 space-y-6">
              <div className="card-editorial p-6">
                <h3 className="mb-4 font-body text-xs font-semibold uppercase tracking-wider text-bronze">
                  Historical Facts
                </h3>
                <dl className="space-y-3.5">
                  {facts.map((f) => (
                    <div
                      key={f.label}
                      className="flex flex-col gap-0.5 border-b border-white/[0.04] pb-3 last:border-none last:pb-0"
                    >
                      <dt className="font-body text-xs text-ink-muted">{f.label}</dt>
                      <dd className="font-body text-sm font-medium text-ink">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {person.notable_titles && person.notable_titles.length > 0 && (
                <div className="card-editorial p-6">
                  <h3 className="mb-3 font-body text-xs font-semibold uppercase tracking-wider text-bronze">
                    Recorded Titles & Epithets
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {person.notable_titles.map((t) => (
                      <span key={t} className="chip text-xs">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(person.present_state || person.present_country) && (
                <div className="card-editorial p-6">
                  <h3 className="mb-3 flex items-center gap-1.5 font-body text-xs font-semibold uppercase tracking-wider text-bronze">
                    <MapPin className="h-3.5 w-3.5" /> Modern Geography
                  </h3>
                  <p className="font-body text-sm text-ink-secondary">
                    {[person.present_state, person.present_country].filter(Boolean).join(', ')}
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}

export default PersonalityDetailPage;
