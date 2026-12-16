import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { User, ArrowRight, Search, BadgeCheck, X } from 'lucide-react';
import { useEras, usePersonalitiesDirectory, type ChronologyFilter } from '../lib/queries';
import { DIRECTORY_CATEGORY_OPTIONS, formatCategoryLabel } from '../lib/categoryTaxonomy';
import { formatDateRange } from '../lib/dates';
import { usePageMetadata } from '../lib/seo';
import { SkeletonGrid } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import type { PersonalitySummaryRow } from '../types/database';

const PAGE_SIZE = 24;

const PERIOD_OPTIONS = [
  { value: 'all', label: 'All Historical Periods' },
  { value: 'Ancient', label: 'Ancient India' },
  { value: 'Classical', label: 'Classical India' },
  { value: 'Medieval', label: 'Medieval India' },
  { value: 'Early Modern', label: 'Early Modern India' },
  { value: 'Modern', label: 'Modern India' },
];

export function PersonalitiesPage() {
  usePageMetadata(
    'Historical Figures',
    'Browse biographies of Indian rulers, scholars, mathematicians, astronomers, philosophers, commanders, and freedom fighters.',
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('q') ?? '');
  const [eraId, setEraId] = useState(searchParams.get('era') ?? 'all');
  const [period, setPeriod] = useState(searchParams.get('period') ?? 'all');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [dynasty, setDynasty] = useState(searchParams.get('dynasty') ?? 'all');
  const [chronology, setChronology] = useState<ChronologyFilter>(
    (searchParams.get('chronology') as ChronologyFilter) ?? 'all',
  );
  const [sort, setSort] = useState<'featured' | 'name_asc' | 'chronological'>('featured');
  const [page, setPage] = useState(0);

  const { data: erasData } = useEras();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(0);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch.trim()) next.set('q', debouncedSearch.trim());
    if (eraId !== 'all') next.set('era', eraId);
    if (period !== 'all') next.set('period', period);
    if (category !== 'all') next.set('category', category);
    if (dynasty !== 'all') next.set('dynasty', dynasty);
    if (chronology !== 'all') next.set('chronology', chronology);
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, eraId, period, category, dynasty, chronology, setSearchParams]);

  const { data, loading, error, refetch } = usePersonalitiesDirectory({
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch,
    eraId,
    period,
    category,
    dynasty,
    chronology,
    sort,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setEraId('all');
    setPeriod('all');
    setCategory('all');
    setDynasty('all');
    setChronology('all');
    setSort('featured');
    setPage(0);
  };

  const hasFilters =
    searchInput.trim().length > 0 ||
    eraId !== 'all' ||
    period !== 'all' ||
    category !== 'all' ||
    dynasty !== 'all' ||
    chronology !== 'all';

  return (
    <div className="container-content py-16">
      <div className="mb-10 max-w-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-10 bg-bronze/40" />
          <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
            Biographical Directory
          </span>
        </div>
        <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
          Historical Figures
        </h1>
        <p className="font-body text-body-lg text-ink-secondary">
          Explore verified historical personalities — rulers, mathematicians, astronomers,
          philosophers, physicians, architects, military commanders, and freedom fighters.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="mb-8 grid grid-cols-1 gap-3 rounded-card border border-white/[0.06] bg-charcoal-100/50 p-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="flex items-center gap-2 rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 lg:col-span-4">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, role, or dynasty..."
            aria-label="Search historical figures"
            className="w-full bg-transparent font-body text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          {searchInput && (
            <button onClick={() => setSearchInput('')} aria-label="Clear search">
              <X className="h-3.5 w-3.5 text-ink-muted hover:text-ink" />
            </button>
          )}
        </div>

        <select
          value={eraId}
          onChange={(e) => {
            setEraId(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by historical era"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none lg:col-span-2"
        >
          <option value="all">All Historical Eras</option>
          {(erasData ?? []).map((er) => (
            <option key={er.id} value={er.id}>
              {er.name}
            </option>
          ))}
        </select>

        <select
          value={period}
          onChange={(e) => {
            setPeriod(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by historical period"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none lg:col-span-2"
        >
          {PERIOD_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by occupation or category"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none lg:col-span-2"
        >
          {DIRECTORY_CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={chronology}
          onChange={(e) => {
            setChronology(e.target.value as ChronologyFilter);
            setPage(0);
          }}
          aria-label="Filter by chronological date availability"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none lg:col-span-1"
        >
          <option value="all">All Dates</option>
          <option value="dated">Dated</option>
          <option value="undated">Undated</option>
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as 'featured' | 'name_asc' | 'chronological');
            setPage(0);
          }}
          aria-label="Sort historical figures"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/60 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none lg:col-span-1"
        >
          <option value="featured">Featured First</option>
          <option value="chronological">Chronological</option>
          <option value="name_asc">Name (A–Z)</option>
        </select>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <span className="font-numeric text-sm text-ink-muted" role="status">
          {loading ? 'Loading records...' : `${total.toLocaleString()} historical figures`}
        </span>
        {hasFilters && (
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 font-body text-xs text-bronze hover:text-bronze-light"
          >
            <X className="h-3.5 w-3.5" /> Clear filters
          </button>
        )}
      </div>

      {error ? (
        <QueryErrorState message={error} onRetry={refetch} />
      ) : loading ? (
        <SkeletonGrid count={9} />
      ) : items.length === 0 ? (
        <div className="card-editorial p-12 text-center">
          <p className="mb-4 font-body text-ink-muted">
            No historical figures matched your current search or filter criteria.
          </p>
          {hasFilters && (
            <button onClick={clearFilters} className="btn-secondary text-xs">
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((p: PersonalitySummaryRow) => {
              const slug = p.slug ?? p.id;
              const dateText =
                p.birth_year || p.death_year
                  ? formatDateRange(p.birth_year, p.death_year, { approximate: true })
                  : p.active_start_year || p.active_end_year
                    ? formatDateRange(p.active_start_year, p.active_end_year, { approximate: true })
                    : p.birth_text || p.century || `${p.historical_period ?? 'Historical Record'} · Exact dates unrecorded`;
              const description =
                p.short_description ?? p.famous_for ?? p.legacy ?? '';

              return (
                <Link
                  key={p.id}
                  to={`/people/${slug}`}
                  className="card-editorial group flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="mb-4 flex items-start justify-between gap-3">
                      {p.thumbnail_url || p.image_url ? (
                        <img
                          src={p.thumbnail_url ?? p.image_url ?? ''}
                          alt={p.name}
                          className="h-14 w-14 rounded-full border border-bronze/25 object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-bronze/20 bg-charcoal-200/40">
                          <User className="h-6 w-6 text-bronze" />
                        </div>
                      )}
                      {p.verified && (
                        <span className="flex items-center gap-1 rounded-full border border-indus/30 bg-indus/10 px-2 py-0.5">
                          <BadgeCheck className="h-3 w-3 text-indus" />
                          <span className="font-body text-[10px] font-medium text-indus">
                            Attested
                          </span>
                        </span>
                      )}
                    </div>

                    <h2 className="mb-1 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                      {p.name}
                    </h2>
                    <p className="mb-1 font-body text-sm text-bronze">
                      {p.title ?? p.role ?? p.occupation?.[0] ?? p.historical_period ?? 'Historical Figure'}
                    </p>
                    {dateText && (
                      <p className="mb-3 font-numeric text-xs text-ink-muted">{dateText}</p>
                    )}
                    {description && (
                      <p className="mb-4 line-clamp-3 font-body text-sm leading-relaxed text-ink-secondary">
                        {description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.04] pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(p.categories ?? []).slice(0, 2).map((cat) => (
                        <span key={cat} className="chip text-[10px]">
                          {formatCategoryLabel(cat)}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 font-body text-xs text-bronze">
                      Profile <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav
              className="mt-10 flex items-center justify-center gap-3"
              aria-label="Pagination"
            >
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="btn-secondary px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-35"
              >
                Previous
              </button>
              <span className="font-numeric text-sm text-ink-muted">
                Page {page + 1} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="btn-secondary px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-35"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

export default PersonalitiesPage;
