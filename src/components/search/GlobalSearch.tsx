import { useEffect, useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Clock,
  TrendingUp,
  ArrowRight,
  X,
  Calendar,
  Globe,
  Crown,
  User,
  Layers,
  MapPin,
} from 'lucide-react';
import {
  searchHistoricalArchive,
  type SearchResultType,
  type UnifiedSearchResult,
} from '../../lib/search';

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

const TYPE_ICONS: Record<SearchResultType, React.ComponentType<{ className?: string }>> = {
  event: Calendar,
  personality: User,
  dynasty: Crown,
  civilization: Globe,
  era: Layers,
  place: MapPin,
};

const TYPE_LABELS: Record<SearchResultType, string> = {
  event: 'Historical Events',
  personality: 'Historical Figures',
  dynasty: 'Dynasties & Kingdoms',
  civilization: 'Civilizations',
  era: 'Historical Eras',
  place: 'Historical Places',
};

const SUGGESTED_QUERIES = [
  'Mauryan Empire',
  'Ashoka',
  'Aryabhata',
  'Indus Valley',
  'Chola',
  'Nalanda',
];

function loadRecentSearches(): string[] {
  try {
    const stored = localStorage.getItem('bv-recent-searches');
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);
  const [results, setResults] = useState<UnifiedSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 50);
      return () => window.clearTimeout(id);
    }
    setQuery('');
    setActiveIndex(0);
    setResults([]);
    setError(null);
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setError(null);
      return undefined;
    }

    setLoading(true);
    setError(null);
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      const res = await searchHistoricalArchive(trimmed);
      if (cancelled) return;
      setResults(res.results);
      setError(res.error);
      setLoading(false);
      setActiveIndex(0);
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const grouped = useMemo(() => {
    const acc = new Map<SearchResultType, UnifiedSearchResult[]>();
    for (const r of results) {
      const list = acc.get(r.type) ?? [];
      list.push(r);
      acc.set(r.type, list);
    }
    return [...acc.entries()];
  }, [results]);

  const saveRecent = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    const updated = [clean, ...recentSearches.filter((s) => s !== clean)].slice(0, 5);
    setRecentSearches(updated);
    try {
      localStorage.setItem('bv-recent-searches', JSON.stringify(updated));
    } catch {
      // Ignore storage failures
    }
  };

  const handleResultClick = (r: UnifiedSearchResult) => {
    saveRecent(query || r.title);
    navigate(r.route);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      const target = results[activeIndex] ?? results[0];
      if (target) handleResultClick(target);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[150] flex items-start justify-center px-4 pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search historical archive"
    >
      <div
        className="absolute inset-0 bg-charcoal/75 backdrop-blur-md animate-fade-in"
        onClick={onClose}
      />
      <div className="relative w-full max-w-2xl animate-fade-up">
        <div className="overflow-hidden rounded-dialog border border-white/10 bg-charcoal-100/95 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
            <Search className="h-5 w-5 shrink-0 text-bronze" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search events, historical figures, dynasties, places..."
              className="flex-1 bg-transparent font-body text-base text-ink placeholder:text-ink-muted focus:outline-none sm:text-lg"
              aria-label="Search BharatVerse archive"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="icon-btn h-8 w-8"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <kbd className="hidden rounded-md border border-white/10 px-2 py-0.5 font-numeric text-xs text-ink-muted sm:block">
              ESC
            </kbd>
            <button
              onClick={onClose}
              className="icon-btn h-8 w-8 sm:hidden"
              aria-label="Close search"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="max-h-[58vh] overflow-y-auto p-2">
            {query.trim().length < 2 ? (
              <div className="p-3">
                {recentSearches.length > 0 && (
                  <div className="mb-4">
                    <div className="mb-2 flex items-center gap-2 px-2 font-body text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      <Clock className="h-3.5 w-3.5" /> Recent Searches
                    </div>
                    {recentSearches.map((s) => (
                      <button
                        key={s}
                        onClick={() => setQuery(s)}
                        className="flex w-full items-center gap-3 rounded-btn px-3 py-2 text-left transition-colors hover:bg-white/[0.04]"
                      >
                        <Clock className="h-4 w-4 text-ink-muted" />
                        <span className="font-body text-sm text-ink-secondary">{s}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div>
                  <div className="mb-2 flex items-center gap-2 px-2 font-body text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    <TrendingUp className="h-3.5 w-3.5" /> Suggested Historical Queries
                  </div>
                  <div className="flex flex-wrap gap-2 px-2">
                    {SUGGESTED_QUERIES.map((t) => (
                      <button
                        key={t}
                        onClick={() => setQuery(t)}
                        className="chip hover:chip-bronze"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : loading ? (
              <div className="px-5 py-12 text-center" role="status">
                <p className="font-body text-sm text-ink-muted">Searching historical records...</p>
              </div>
            ) : error ? (
              <div className="px-5 py-10 text-center" role="alert">
                <p className="font-body text-sm text-terracotta">{error}</p>
              </div>
            ) : results.length === 0 ? (
              <div className="px-5 py-12 text-center" role="status">
                <p className="font-body text-sm text-ink-muted">
                  No historical records matched &ldquo;{query}&rdquo;. Try another figure, event, dynasty, or place.
                </p>
              </div>
            ) : (
              grouped.map(([type, items]) => (
                <div key={type} className="mb-3">
                  <div className="flex items-center justify-between px-3 py-1.5">
                    <span className="font-body text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      {TYPE_LABELS[type]}
                    </span>
                    <span className="font-numeric text-xs text-ink-muted">{items.length}</span>
                  </div>
                  {items.map((r) => {
                    const idx = results.indexOf(r);
                    const Icon = TYPE_ICONS[r.type] ?? Search;
                    return (
                      <button
                        key={`${r.type}-${r.id}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleResultClick(r)}
                        className={`group flex w-full items-start gap-3 rounded-btn px-3 py-2.5 text-left transition-colors ${
                          idx === activeIndex ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-charcoal-200/50">
                          <Icon className="h-4 w-4 text-bronze" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-body text-sm font-medium text-ink">
                              {r.title}
                            </span>
                            {r.dateLabel && (
                              <span className="shrink-0 font-numeric text-xs text-bronze">
                                {r.dateLabel}
                              </span>
                            )}
                          </div>
                          <p className="truncate font-body text-xs text-ink-muted">
                            {r.subtitle}
                            {r.preview ? ` · ${r.preview}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="mt-1.5 h-4 w-4 shrink-0 text-bronze opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-2.5">
            <div className="flex items-center gap-4 font-body text-xs text-ink-muted">
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-white/10 px-1.5 py-0.5 font-numeric">↑↓</kbd> navigate
              </span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-white/10 px-1.5 py-0.5 font-numeric">↵</kbd> open
              </span>
            </div>
            <span className="font-body text-xs text-ink-muted">
              {results.length > 0 ? `${results.length} matches` : 'History Archive Search'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default GlobalSearch;
