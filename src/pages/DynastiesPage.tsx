import { useState, useMemo } from 'react';
import { Crown, MapPin, Calendar, ArrowRight, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDynasties, useEras } from '../lib/queries';
import { usePageMetadata } from '../lib/seo';
import { SkeletonGrid } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import type { DynastyRow } from '../types/database';

export function DynastiesPage() {
  usePageMetadata(
    'Dynasties & Kingdoms',
    'Explore ruling houses, empires, and regional kingdoms of the Indian subcontinent across millennia.',
  );

  const { data: dynasties, loading, error, refetch } = useDynasties();
  const { data: eras } = useEras();
  const [search, setSearch] = useState('');
  const [eraFilter, setEraFilter] = useState('all');

  const filtered = useMemo(() => {
    if (!dynasties) return [];
    const q = search.trim().toLowerCase();
    return dynasties.filter((d) => {
      if (eraFilter !== 'all' && d.era_id !== eraFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        (d.founder?.toLowerCase().includes(q) ?? false) ||
        (d.capital?.toLowerCase().includes(q) ?? false) ||
        (d.region?.toLowerCase().includes(q) ?? false) ||
        d.period.toLowerCase().includes(q)
      );
    });
  }, [dynasties, search, eraFilter]);

  return (
    <div className="container-content py-16">
      <div className="mb-10 max-w-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-10 bg-bronze/40" />
          <span className="font-body text-xs font-semibold uppercase tracking-[0.2em] text-bronze">
            Ruling Houses & Polities
          </span>
        </div>
        <h1 className="mb-4 font-heading text-h1 font-medium leading-tight text-ink">
          Dynasties & Kingdoms
        </h1>
        <p className="font-body text-body-lg text-ink-secondary">
          Imperial dynasties, regional kingdoms, and republics that shaped the Indian subcontinent
          from the Bronze Age to early modern history.
        </p>
      </div>

      <div className="mb-8 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-btn border border-white/[0.08] bg-charcoal-50/50 px-3 py-2">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dynasties, founders, capitals..."
            aria-label="Search dynasties and kingdoms"
            className="w-52 bg-transparent font-body text-sm text-ink placeholder:text-ink-muted focus:outline-none sm:w-72"
          />
          {search && (
            <button onClick={() => setSearch('')} aria-label="Clear search">
              <X className="h-3.5 w-3.5 text-ink-muted hover:text-ink" />
            </button>
          )}
        </div>

        <select
          value={eraFilter}
          onChange={(e) => setEraFilter(e.target.value)}
          aria-label="Filter by historical era"
          className="rounded-btn border border-white/[0.08] bg-charcoal-50/50 px-3 py-2 font-body text-sm text-ink focus:border-bronze/40 focus:outline-none"
        >
          <option value="all">All Historical Eras</option>
          {(eras ?? []).map((era) => (
            <option key={era.id} value={era.id}>
              {era.name}
            </option>
          ))}
        </select>

        <span className="ml-auto font-numeric text-sm text-ink-muted">
          {filtered.length} ruling houses
        </span>
      </div>

      {error ? (
        <QueryErrorState message={error} onRetry={refetch} />
      ) : loading ? (
        <SkeletonGrid count={9} />
      ) : filtered.length === 0 ? (
        <div className="card-editorial p-12 text-center">
          <p className="mb-4 font-body text-ink-muted">
            No dynasties matched your search criteria.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setEraFilter('all');
            }}
            className="btn-secondary text-xs"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d: DynastyRow) => (
            <Link
              key={d.id}
              to={`/dynasties/${d.slug ?? d.id}`}
              className="card-editorial group flex flex-col justify-between p-6"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-bronze/20 bg-charcoal-200/40">
                    <Crown className="h-5 w-5 text-bronze" />
                  </div>
                  {d.featured && (
                    <span className="chip chip-bronze text-[10px]">Major Empire</span>
                  )}
                </div>
                <h2 className="mb-2 font-heading text-xl font-medium text-ink group-hover:text-bronze-light">
                  {d.name}
                </h2>
                <div className="mb-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-numeric text-xs text-bronze">
                    <Calendar className="h-3.5 w-3.5 shrink-0" /> {d.period}
                  </div>
                  {d.capital && (
                    <div className="flex items-center gap-2 font-body text-xs text-ink-muted">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {d.capital}
                    </div>
                  )}
                  {d.region && (
                    <p className="font-body text-xs text-ink-secondary">{d.region}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/[0.04] pt-4">
                <span className="truncate font-body text-xs text-ink-muted">
                  {d.founder ? `Founder: ${d.founder}` : 'Historical Polity'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-bronze transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default DynastiesPage;
