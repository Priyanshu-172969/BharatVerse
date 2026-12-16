import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Calendar,
  Filter,
  X,
  Bookmark,
  ArrowRight,
  ChevronDown,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  List,
  SlidersHorizontal,
  User,
  Crown,
  Sparkles,
} from 'lucide-react';
import { HISTORICAL_CATEGORIES } from '../lib/constants';
import {
  formatDateRange,
  formatYear,
  generateAxisTicks,
  getTimelineScaleConfig,
  historicalYearSpan,
  toLinearYear,
} from '../lib/dates';
import {
  clusterTimelineLane,
  computeDataDrivenBounds,
  computeFocalZoomScrollLeft,
  filterTimelineItems,
  pxToYear,
  yearToPx,
  type TimelineCluster,
} from '../lib/timelineEngine';
import { useTimelineEntities } from '../lib/queries';
import { useBookmarks } from '../context/BookmarkContext';
import { useToast } from '../context/ToastContext';
import { usePageMetadata } from '../lib/seo';
import { SkeletonTimeline } from '../components/ui/Skeletons';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import type { TimelineEntityKind, TimelineItem } from '../types/database';

const BASE_WIDTH = 4200;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 14;

const CATEGORY_COLORS: Record<string, string> = Object.fromEntries(
  HISTORICAL_CATEGORIES.map((c) => [c.id, c.color]),
);
const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  HISTORICAL_CATEGORIES.map((c) => [c.id, c.label]),
);

const ENTITY_KIND_META: Record<
  TimelineEntityKind,
  { label: string; color: string; badge: string }
> = {
  event: { label: 'Events', color: '#D68A28', badge: 'Event' },
  personality: { label: 'Historical Figures', color: '#4C78A8', badge: 'Figure' },
  dynasty: { label: 'Dynasties & Kingdoms', color: '#B88746', badge: 'Dynasty' },
};

function getEventMarkerShape(category: string): 'square' | 'diamond' | 'triangle' | 'hexagon' | 'circle' {
  switch (category) {
    case 'polity':
    case 'law':
      return 'square';
    case 'military':
      return 'diamond';
    case 'architecture':
    case 'religion':
      return 'triangle';
    case 'science':
    case 'inscriptions':
      return 'hexagon';
    default:
      return 'circle';
  }
}

function ShapeMarker({ shape, color, size = 14 }: { shape: string; color: string; size?: number }) {
  const half = size / 2;
  switch (shape) {
    case 'square':
      return <rect x={-half} y={-half} width={size} height={size} rx={2} fill={color} />;
    case 'diamond':
      return <polygon points={`0,${-half} ${half},0 0,${half} ${-half},0`} fill={color} />;
    case 'hexagon': {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (i * 60 * Math.PI) / 180;
        return `${half * Math.cos(a)},${half * Math.sin(a)}`;
      }).join(' ');
      return <polygon points={pts} fill={color} />;
    }
    case 'triangle':
      return <polygon points={`0,${-half} ${half},${half} ${-half},${half}`} fill={color} />;
    default:
      return <circle r={half} fill={color} />;
  }
}

export function TimelinePage() {
  usePageMetadata(
    'Interactive Historical Timeline',
    'Navigate millennia of Indian history across events, historical figures, ruling dynasties, and archaeological periods.',
  );

  const { data, loading, error, refetch } = useTimelineEntities();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { showToast } = useToast();

  // Viewport & view state
  const [viewMode, setViewMode] = useState<'canvas' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'canvas',
  );
  const [zoom, setZoom] = useState(1.2);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(960);

  // Filters
  const [activeKinds, setActiveKinds] = useState<Set<TimelineEntityKind>>(
    () => new Set(['event', 'personality', 'dynasty']),
  );
  const [activeCategories, setActiveCategories] = useState<Set<string>>(new Set());
  const [selectedEraId, setSelectedEraId] = useState<string>('all');
  const [selectedDynastyId, setSelectedDynastyId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [yearMinFilter, setYearMinFilter] = useState<string>('');
  const [yearMaxFilter, setYearMaxFilter] = useState<string>('');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [listLimit, setListLimit] = useState(60);

  // Selection, hover & jump menus
  const [selectedItem, setSelectedItem] = useState<TimelineItem | null>(null);
  const [hoveredCluster, setHoveredCluster] = useState<TimelineCluster | null>(null);
  const [showJumpMenu, setShowJumpMenu] = useState(false);
  const [jumpYearInput, setJumpYearInput] = useState('');
  const [jumpEraSuffix, setJumpEraSuffix] = useState<'BCE' | 'CE'>('BCE');

  // Playback
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2 | 4>(1);

  const canvasRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const dragStartX = useRef(0);
  const dragStartScroll = useRef(0);
  const playRafRef = useRef<number | null>(null);
  const pendingScrollRef = useRef<number | null>(null);

  const allItems = useMemo(() => data?.items ?? [], [data?.items]);
  const eras = useMemo(() => data?.eras ?? [], [data?.eras]);
  const dynasties = useMemo(() => data?.dynasties ?? [], [data?.dynasties]);

  const bounds = useMemo(() => computeDataDrivenBounds(allItems), [allItems]);

  const filteredItems = useMemo(() => {
    const parsedMin = yearMinFilter.trim() ? parseInt(yearMinFilter, 10) : null;
    const parsedMax = yearMaxFilter.trim() ? parseInt(yearMaxFilter, 10) : null;
    return filterTimelineItems(allItems, {
      kinds: activeKinds,
      categories: activeCategories,
      eraId: selectedEraId,
      dynastyId: selectedDynastyId,
      search: searchQuery,
      yearMin: parsedMin !== null && !Number.isNaN(parsedMin) ? parsedMin : null,
      yearMax: parsedMax !== null && !Number.isNaN(parsedMax) ? parsedMax : null,
    });
  }, [
    allItems,
    activeKinds,
    activeCategories,
    selectedEraId,
    selectedDynastyId,
    searchQuery,
    yearMinFilter,
    yearMaxFilter,
  ]);

  const canvasWidth = Math.round(BASE_WIDTH * zoom);

  // Measure canvas viewport width cleanly
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const updateSize = () => setViewportWidth(el.clientWidth || 960);
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  // Apply focal-point scroll restoration after zoom updates
  useEffect(() => {
    if (pendingScrollRef.current !== null && canvasRef.current) {
      canvasRef.current.scrollLeft = pendingScrollRef.current;
      setScrollLeft(pendingScrollRef.current);
      pendingScrollRef.current = null;
    }
  }, [canvasWidth]);

  const applyZoom = useCallback(
    (nextZoomRaw: number, pointerOffsetX?: number) => {
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoomRaw.toFixed(2))));
      const el = canvasRef.current;
      if (el) {
        const oldWidth = BASE_WIDTH * zoom;
        const newWidth = BASE_WIDTH * nextZoom;
        pendingScrollRef.current = computeFocalZoomScrollLeft({
          currentScrollLeft: el.scrollLeft,
          viewportWidth: el.clientWidth,
          pointerOffsetX,
          oldCanvasWidth: oldWidth,
          newCanvasWidth: newWidth,
        });
      }
      setZoom(nextZoom);
    },
    [zoom],
  );

  const scrollToYear = useCallback(
    (year: number, smooth = true) => {
      const el = canvasRef.current;
      if (!el) return;
      const x = yearToPx(year, bounds.minYear, bounds.maxYear, canvasWidth);
      const targetLeft = Math.max(0, Math.min(canvasWidth - el.clientWidth, x - el.clientWidth / 2));
      el.scrollTo({ left: targetLeft, behavior: smooth ? 'smooth' : 'auto' });
    },
    [bounds.minYear, bounds.maxYear, canvasWidth],
  );

  const zoomToRange = useCallback(
    (minYear: number, maxYear: number) => {
      const totalSpan = Math.max(1, historicalYearSpan(bounds.minYear, bounds.maxYear));
      const targetSpan = Math.max(50, historicalYearSpan(minYear, maxYear) * 1.4);
      const desiredZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, (viewportWidth / BASE_WIDTH) * (totalSpan / targetSpan)),
      );
      const midLin = (toLinearYear(minYear) + toLinearYear(maxYear)) / 2;
      const newWidth = BASE_WIDTH * desiredZoom;
      const minLin = toLinearYear(bounds.minYear);
      const ratio = (midLin - minLin) / totalSpan;
      pendingScrollRef.current = Math.max(
        0,
        Math.min(newWidth - viewportWidth, ratio * newWidth - viewportWidth / 2),
      );
      setZoom(Number(desiredZoom.toFixed(2)));
    },
    [bounds.minYear, bounds.maxYear, viewportWidth],
  );

  // Wheel zoom with focal pointer preservation
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || viewMode !== 'canvas') return undefined;
    const handler = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const offsetX = e.clientX - rect.left;
        const factor = e.deltaY < 0 ? 1.18 : 0.85;
        applyZoom(zoom * factor, offsetX);
      }
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [applyZoom, zoom, viewMode]);

  // Playback loop via requestAnimationFrame with clean teardown
  useEffect(() => {
    if (!isPlaying || viewMode !== 'canvas') return undefined;
    let lastTime = 0;

    const step = (ts: number) => {
      const el = canvasRef.current;
      if (!el) return;
      if (lastTime === 0) lastTime = ts;
      const dt = Math.min(50, ts - lastTime);
      lastTime = ts;

      const maxScroll = Math.max(0, canvasWidth - el.clientWidth);
      const nextScroll = Math.min(maxScroll, el.scrollLeft + (dt * 0.14 * playSpeed));
      el.scrollLeft = nextScroll;

      if (nextScroll >= maxScroll) {
        setIsPlaying(false);
        return;
      }
      playRafRef.current = requestAnimationFrame(step);
    };

    playRafRef.current = requestAnimationFrame(step);
    return () => {
      if (playRafRef.current !== null) {
        cancelAnimationFrame(playRafRef.current);
        playRafRef.current = null;
      }
    };
  }, [isPlaying, playSpeed, canvasWidth, viewMode]);

  // Visible year calculation
  const centerYear = useMemo(
    () => pxToYear(scrollLeft + viewportWidth / 2, bounds.minYear, bounds.maxYear, canvasWidth),
    [scrollLeft, viewportWidth, bounds.minYear, bounds.maxYear, canvasWidth],
  );

  const visibleSpanYears = useMemo(() => {
    const totalSpan = Math.max(1, historicalYearSpan(bounds.minYear, bounds.maxYear));
    return Math.max(10, Math.round((viewportWidth / canvasWidth) * totalSpan));
  }, [bounds.minYear, bounds.maxYear, viewportWidth, canvasWidth]);

  const scaleConfig = useMemo(() => getTimelineScaleConfig(visibleSpanYears), [visibleSpanYears]);

  const majorTicks = useMemo(
    () => generateAxisTicks(bounds.minYear, bounds.maxYear, scaleConfig.majorStep),
    [bounds.minYear, bounds.maxYear, scaleConfig.majorStep],
  );

  // Separate lane clustering (Events, Personalities, Dynasties)
  const disableCluster = zoom >= 4;
  const eventClusters = useMemo(
    () =>
      clusterTimelineLane(filteredItems, 'event', {
        domainMinYear: bounds.minYear,
        domainMaxYear: bounds.maxYear,
        canvasWidth,
        thresholdPx: 54,
        disableClustering: disableCluster,
      }),
    [filteredItems, bounds.minYear, bounds.maxYear, canvasWidth, disableCluster],
  );

  const peopleClusters = useMemo(
    () =>
      clusterTimelineLane(filteredItems, 'personality', {
        domainMinYear: bounds.minYear,
        domainMaxYear: bounds.maxYear,
        canvasWidth,
        thresholdPx: 64,
        disableClustering: disableCluster,
      }),
    [filteredItems, bounds.minYear, bounds.maxYear, canvasWidth, disableCluster],
  );

  const dynastyClusters = useMemo(
    () =>
      clusterTimelineLane(filteredItems, 'dynasty', {
        domainMinYear: bounds.minYear,
        domainMaxYear: bounds.maxYear,
        canvasWidth,
        thresholdPx: 72,
        disableClustering: true, // Dynasties render as staggered duration bars
      }),
    [filteredItems, bounds.minYear, bounds.maxYear, canvasWidth],
  );

  const toggleKind = (kind: TimelineEntityKind) => {
    setActiveKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) {
        if (next.size > 1) next.delete(kind);
      } else {
        next.add(kind);
      }
      return next;
    });
  };

  const toggleCategory = (cat: string) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const clearAllFilters = () => {
    setActiveKinds(new Set(['event', 'personality', 'dynasty']));
    setActiveCategories(new Set());
    setSelectedEraId('all');
    setSelectedDynastyId('all');
    setSearchQuery('');
    setYearMinFilter('');
    setYearMaxFilter('');
  };

  const resetTimeline = () => {
    setIsPlaying(false);
    clearAllFilters();
    setSelectedItem(null);
    setZoom(1.2);
    if (canvasRef.current) {
      canvasRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  const handleJumpSubmit = () => {
    const raw = parseInt(jumpYearInput, 10);
    if (Number.isNaN(raw) || raw === 0) return;
    const signed = raw < 0 ? raw : jumpEraSuffix === 'BCE' ? -Math.abs(raw) : Math.abs(raw);
    scrollToYear(signed);
    setShowJumpMenu(false);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    isDragging.current = true;
    dragStartX.current = e.clientX;
    dragStartScroll.current = canvasRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !canvasRef.current) return;
    const dx = e.clientX - dragStartX.current;
    canvasRef.current.scrollLeft = dragStartScroll.current - dx;
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  const hasActiveFilters =
    activeCategories.size > 0 ||
    selectedEraId !== 'all' ||
    selectedDynastyId !== 'all' ||
    searchQuery.trim().length > 0 ||
    yearMinFilter.trim().length > 0 ||
    yearMaxFilter.trim().length > 0 ||
    activeKinds.size < 3;

  if (loading) {
    return (
      <div className="container-content py-16">
        <SkeletonTimeline className="h-[460px] w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-content py-16">
        <QueryErrorState title="Timeline Unavailable" message={error} onRetry={refetch} />
      </div>
    );
  }

  const filterSidebarContent = (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2.5 font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Record Types
        </h3>
        <div className="space-y-1">
          {(['event', 'personality', 'dynasty'] as TimelineEntityKind[]).map((kind) => {
            const active = activeKinds.has(kind);
            const meta = ENTITY_KIND_META[kind];
            return (
              <button
                key={kind}
                onClick={() => toggleKind(kind)}
                className={`flex w-full items-center justify-between rounded-btn px-2.5 py-2 text-left transition-colors ${
                  active ? 'bg-white/[0.06] text-ink' : 'text-ink-muted hover:bg-white/[0.03]'
                }`}
              >
                <span className="flex items-center gap-2 font-body text-xs">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: meta.color, opacity: active ? 1 : 0.3 }}
                  />
                  {meta.label}
                </span>
                <span className="font-numeric text-[11px] text-ink-muted">
                  {filteredItems.filter((i) => i.kind === kind).length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          htmlFor="tl-era-filter"
          className="mb-2 block font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary"
        >
          Historical Era
        </label>
        <select
          id="tl-era-filter"
          value={selectedEraId}
          onChange={(e) => setSelectedEraId(e.target.value)}
          className="w-full rounded-btn border border-white/10 bg-charcoal-100 px-3 py-2 font-body text-xs text-ink focus:border-bronze/50 focus:outline-none"
        >
          <option value="all">All Historical Eras</option>
          {eras.map((era) => (
            <option key={era.id} value={era.id}>
              {era.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="tl-dynasty-filter"
          className="mb-2 block font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary"
        >
          Dynasty / Kingdom
        </label>
        <select
          id="tl-dynasty-filter"
          value={selectedDynastyId}
          onChange={(e) => setSelectedDynastyId(e.target.value)}
          className="w-full rounded-btn border border-white/10 bg-charcoal-100 px-3 py-2 font-body text-xs text-ink focus:border-bronze/50 focus:outline-none"
        >
          <option value="all">All Dynasties</option>
          {[...dynasties]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
        </select>
      </div>

      <div>
        <p className="mb-2 font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Year Range (BCE negative)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            value={yearMinFilter}
            onChange={(e) => setYearMinFilter(e.target.value)}
            placeholder="From (e.g. -500)"
            aria-label="Filter from year"
            className="rounded-btn border border-white/10 bg-charcoal-100 px-2.5 py-1.5 font-numeric text-xs text-ink placeholder:text-ink-muted focus:border-bronze/50 focus:outline-none"
          />
          <input
            type="number"
            value={yearMaxFilter}
            onChange={(e) => setYearMaxFilter(e.target.value)}
            placeholder="To (e.g. 1857)"
            aria-label="Filter to year"
            className="rounded-btn border border-white/10 bg-charcoal-100 px-2.5 py-1.5 font-numeric text-xs text-ink placeholder:text-ink-muted focus:border-bronze/50 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-body text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Themes & Disciplines
        </h3>
        <div className="space-y-1">
          {HISTORICAL_CATEGORIES.map((cat) => {
            const active = activeCategories.has(cat.id);
            return (
              <button
                key={cat.id}
                onClick={() => toggleCategory(cat.id)}
                className={`flex w-full items-center gap-2 rounded-btn px-2.5 py-1.5 text-left transition-colors ${
                  active ? 'bg-white/[0.06] text-ink' : 'text-ink-muted hover:bg-white/[0.03]'
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color, opacity: active ? 1 : 0.35 }}
                />
                <span className="truncate font-body text-xs">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {hasActiveFilters && (
        <button
          onClick={clearAllFilters}
          className="flex w-full items-center justify-center gap-1.5 rounded-btn border border-bronze/30 bg-bronze/10 py-2 font-body text-xs text-bronze transition-colors hover:bg-bronze/20"
        >
          <X className="h-3.5 w-3.5" /> Clear all filters
        </button>
      )}

      <div className="rounded-btn border border-white/[0.06] bg-charcoal-100/50 p-3">
        <p className="mb-1.5 font-body text-[11px] leading-relaxed text-ink-muted">
          Figures lacking corroborated birth or active-period years are omitted from the numeric axis rather than assigned speculative dates.
        </p>
        <Link
          to="/people?chronology=undated"
          className="inline-flex items-center gap-1 font-body text-xs font-medium text-bronze hover:text-bronze-light"
        >
          Browse undated personalities →
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100vh-72px)] flex-col lg:h-[calc(100vh-72px)]">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-white/[0.06] bg-charcoal/80 px-4 py-3 backdrop-blur-md lg:px-6">
        <div className="flex items-center gap-2 rounded-btn border border-white/[0.08] bg-charcoal-50/50 px-3 py-1.5">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter timeline..."
            aria-label="Search timeline records"
            className="w-32 bg-transparent font-body text-sm text-ink placeholder:text-ink-muted focus:outline-none sm:w-48"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} aria-label="Clear timeline search">
              <X className="h-3.5 w-3.5 text-ink-muted hover:text-ink" />
            </button>
          )}
        </div>

        {/* View Toggle (Canvas vs Accessible Chronological List) */}
        <div className="flex items-center rounded-btn border border-white/[0.08] bg-charcoal-50/50 p-0.5">
          <button
            onClick={() => setViewMode('canvas')}
            className={`flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 font-body text-xs transition-colors ${
              viewMode === 'canvas' ? 'bg-bronze text-charcoal font-medium' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Chronology</span>
          </button>
          <button
            onClick={() => {
              setIsPlaying(false);
              setViewMode('list');
            }}
            className={`flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 font-body text-xs transition-colors ${
              viewMode === 'list' ? 'bg-bronze text-charcoal font-medium' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">List View</span>
          </button>
        </div>

        {viewMode === 'canvas' && (
          <>
            {/* Playback controls */}
            <div className="flex items-center gap-1 rounded-btn border border-white/[0.08] bg-charcoal-50/50 px-2 py-1">
              <button
                onClick={() => scrollToYear(bounds.minYear + 100)}
                className="icon-btn h-7 w-7"
                aria-label="Jump to earliest period"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-bronze/20 text-bronze transition-colors hover:bg-bronze/30"
                aria-label={isPlaying ? 'Pause playback' : 'Play timeline'}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-0.5" />}
              </button>
              <button
                onClick={() => scrollToYear(bounds.maxYear - 50)}
                className="icon-btn h-7 w-7"
                aria-label="Jump to latest period"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setPlaySpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                className="ml-1 rounded px-1.5 py-0.5 font-numeric text-[11px] text-ink-secondary hover:bg-white/[0.06]"
                aria-label="Change playback speed"
              >
                {playSpeed}x
              </button>
            </div>

            {/* Jump menu */}
            <div className="relative">
              <button
                onClick={() => setShowJumpMenu((v) => !v)}
                className="flex items-center gap-1.5 rounded-btn border border-white/[0.08] bg-charcoal-50/50 px-3 py-1.5 font-body text-xs text-ink-secondary hover:border-bronze/30 hover:text-ink"
              >
                <Calendar className="h-3.5 w-3.5 text-bronze" />
                Jump to Era / Year
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {showJumpMenu && (
                <div className="absolute left-0 top-full z-50 mt-2 w-80 rounded-dialog border border-white/10 bg-charcoal-100/95 p-4 shadow-2xl backdrop-blur-xl">
                  <p className="mb-2 font-body text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Jump to Historical Year
                  </p>
                  <div className="mb-4 flex gap-2">
                    <input
                      type="number"
                      value={jumpYearInput}
                      onChange={(e) => setJumpYearInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleJumpSubmit()}
                      placeholder="e.g. 261"
                      className="w-full rounded-btn border border-white/10 bg-charcoal-50 px-3 py-1.5 font-numeric text-xs text-ink focus:border-bronze/50 focus:outline-none"
                    />
                    <select
                      value={jumpEraSuffix}
                      onChange={(e) => setJumpEraSuffix(e.target.value as 'BCE' | 'CE')}
                      className="rounded-btn border border-white/10 bg-charcoal-50 px-2 py-1.5 font-numeric text-xs text-ink"
                    >
                      <option value="BCE">BCE</option>
                      <option value="CE">CE</option>
                    </select>
                    <button onClick={handleJumpSubmit} className="btn-primary px-3 py-1.5 text-xs">
                      Go
                    </button>
                  </div>

                  <p className="mb-2 font-body text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Jump to Period
                  </p>
                  <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                    {eras.map((era) => (
                      <button
                        key={era.id}
                        onClick={() => {
                          zoomToRange(era.start_year, era.end_year);
                          setShowJumpMenu(false);
                        }}
                        className="chip hover:chip-bronze text-left"
                      >
                        {era.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Zoom controls */}
            <div className="flex items-center gap-1 rounded-btn border border-white/[0.08] bg-charcoal-50/50 px-2 py-1">
              <button
                onClick={() => applyZoom(zoom * 0.75)}
                className="icon-btn h-7 w-7"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[84px] text-center font-numeric text-[11px] text-ink-secondary">
                {scaleConfig.levelLabel.replace(' Scale', '')}
              </span>
              <button
                onClick={() => applyZoom(zoom * 1.35)}
                className="icon-btn h-7 w-7"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </>
        )}

        <button
          onClick={() => setShowFiltersMobile((v) => !v)}
          className="btn-ghost px-3 py-1.5 text-xs md:hidden"
        >
          <Filter className="h-3.5 w-3.5" /> Filters
        </button>

        <button onClick={resetTimeline} className="btn-ghost px-2.5 py-1.5 text-xs">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>

        <div className="ml-auto flex items-center gap-3">
          <span className="font-numeric text-xs text-ink-muted">
            {filteredItems.length} records
          </span>
          {viewMode === 'canvas' && (
            <span className="rounded-md border border-bronze/30 bg-bronze/10 px-2.5 py-1 font-numeric text-xs font-medium text-bronze-light">
              {formatYear(centerYear)}
            </span>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Desktop Filter Sidebar */}
        <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-white/[0.06] bg-charcoal/50 p-4 md:block">
          {filterSidebarContent}
        </aside>

        {/* Mobile Filter Drawer */}
        {showFiltersMobile && (
          <div className="fixed inset-0 z-[130] flex md:hidden">
            <div className="w-72 overflow-y-auto border-r border-white/10 bg-charcoal p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-heading text-lg text-ink">Timeline Filters</span>
                <button
                  onClick={() => setShowFiltersMobile(false)}
                  className="icon-btn h-8 w-8"
                  aria-label="Close filters"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterSidebarContent}
            </div>
            <div className="flex-1 bg-black/60" onClick={() => setShowFiltersMobile(false)} />
          </div>
        )}

        {/* Canvas View OR Accessible Chronological List View */}
        {viewMode === 'list' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {filteredItems.length === 0 ? (
              <div className="card-editorial p-12 text-center">
                <p className="mb-4 font-body text-sm text-ink-muted">
                  No historical records match your current filters.
                </p>
                {hasActiveFilters && (
                  <button onClick={clearAllFilters} className="btn-secondary text-xs">
                    Clear all filters
                  </button>
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-4xl space-y-3">
                <p className="font-body text-xs text-ink-muted">
                  Showing <span className="font-numeric text-ink">{Math.min(listLimit, filteredItems.length)}</span> of{' '}
                  <span className="font-numeric text-ink">{filteredItems.length.toLocaleString()}</span> chronological records
                </p>
                {filteredItems.slice(0, listLimit).map((item) => {
                  const meta = ENTITY_KIND_META[item.kind];
                  return (
                    <Link
                      key={item.id}
                      to={item.route}
                      className="card-editorial group flex items-start gap-4 p-4"
                    >
                      <div
                        className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10"
                        style={{ backgroundColor: `${meta.color}1A` }}
                      >
                        {item.kind === 'personality' ? (
                          <User className="h-4 w-4" style={{ color: meta.color }} />
                        ) : item.kind === 'dynasty' ? (
                          <Crown className="h-4 w-4" style={{ color: meta.color }} />
                        ) : (
                          <Sparkles className="h-4 w-4" style={{ color: meta.color }} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span
                            className="rounded-full border px-2 py-0.5 font-body text-[10px] font-medium"
                            style={{ borderColor: `${meta.color}50`, color: meta.color }}
                          >
                            {meta.badge}
                          </span>
                          <span className="font-numeric text-xs text-bronze">
                            {item.dateLabel}
                          </span>
                          {item.kind === 'personality' &&
                            item.activeStartYear &&
                            item.activeEndYear && (
                              <span className="font-numeric text-[11px] text-ink-muted">
                                · Active: {formatDateRange(item.activeStartYear, item.activeEndYear, { approximate: true })}
                              </span>
                            )}
                        </div>
                        <h3 className="font-heading text-lg font-medium text-ink group-hover:text-bronze-light">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 font-body text-xs text-ink-secondary">
                          {item.summary || item.subtitle}
                        </p>
                      </div>
                      <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-bronze opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </Link>
                  );
                })}
                {listLimit < filteredItems.length && (
                  <div className="pt-3 text-center">
                    <button
                      onClick={() => setListLimit((prev) => prev + 60)}
                      className="btn-secondary text-xs"
                    >
                      Load more records ({filteredItems.length - listLimit} remaining)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="relative flex-1 overflow-hidden">
            {/* Era quick-jump strip */}
            {eras.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.04] bg-charcoal-50/30 px-4 py-2 scrollbar-hide">
                {eras.map((era) => (
                  <button
                    key={era.id}
                    onClick={() => zoomToRange(era.start_year, era.end_year)}
                    className="shrink-0 rounded-full border border-white/[0.07] bg-charcoal-100/60 px-2.5 py-1 font-body text-[11px] text-ink-secondary transition-colors hover:border-bronze/40 hover:text-bronze-light"
                  >
                    {era.name}
                  </button>
                ))}
              </div>
            )}

            <div
              ref={canvasRef}
              onScroll={() => {
                if (canvasRef.current) setScrollLeft(canvasRef.current.scrollLeft);
              }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className="h-[calc(100%-40px)] cursor-grab overflow-x-auto overflow-y-hidden select-none scrollbar-hide active:cursor-grabbing"
            >
              <div className="relative h-full min-h-[420px]" style={{ width: `${canvasWidth}px` }}>
                {/* Era background bands */}
                {eras.map((era, idx) => {
                  const left = yearToPx(era.start_year, bounds.minYear, bounds.maxYear, canvasWidth);
                  const right = yearToPx(era.end_year, bounds.minYear, bounds.maxYear, canvasWidth);
                  const width = Math.max(24, right - left);
                  return (
                    <div
                      key={era.id}
                      className="pointer-events-none absolute top-0 bottom-0 border-l border-white/[0.04]"
                      style={{
                        left: `${left}px`,
                        width: `${width}px`,
                        backgroundColor: idx % 2 === 0 ? 'rgba(184, 135, 70, 0.015)' : 'transparent',
                      }}
                    >
                      <span className="block truncate px-2 py-2 font-body text-[10px] font-semibold uppercase tracking-wider text-ink-muted/70">
                        {era.name}
                      </span>
                    </div>
                  );
                })}

                {/* Main Chronological Axis */}
                <div className="absolute left-0 right-0 top-[52%] h-px bg-white/15" />

                {/* Dynamic Scale Tick Marks */}
                {majorTicks.map((tickYear) => {
                  const x = yearToPx(tickYear, bounds.minYear, bounds.maxYear, canvasWidth);
                  return (
                    <div
                      key={tickYear}
                      className="pointer-events-none absolute top-[52%] -translate-y-1/2"
                      style={{ left: `${x}px` }}
                    >
                      <div className="h-4 w-px bg-bronze/40" />
                      <span className="absolute top-5 -translate-x-1/2 whitespace-nowrap font-numeric text-[10px] text-ink-muted">
                        {formatYear(tickYear)}
                      </span>
                    </div>
                  );
                })}

                {/* Lane 1 (Top): Historical Events & Milestones */}
                {eventClusters.map((cluster, idx) => {
                  const isCluster = cluster.items.length > 1;
                  const first = cluster.items[0];
                  const color = CATEGORY_COLORS[first.category] ?? '#D68A28';
                  const shape = getEventMarkerShape(first.category);
                  const rowOffset = (idx % 3) * 34;
                  const topPx = 70 + rowOffset;

                  return (
                    <div
                      key={cluster.id}
                      className="absolute -translate-x-1/2 cursor-pointer"
                      style={{ left: `${cluster.x}px`, top: `${topPx}px` }}
                      onMouseEnter={() => setHoveredCluster(cluster)}
                      onMouseLeave={() => setHoveredCluster(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCluster) {
                          zoomToRange(cluster.minYear, cluster.maxYear);
                        } else {
                          setSelectedItem(first);
                          scrollToYear(first.startYear);
                        }
                      }}
                    >
                      {isCluster ? (
                        <button
                          type="button"
                          className="flex h-8 min-w-8 items-center justify-center rounded-full border border-bronze/60 bg-charcoal-100/95 px-2 font-numeric text-xs font-semibold text-bronze shadow-lg transition-transform hover:scale-110"
                          aria-label={`Cluster of ${cluster.items.length} events`}
                        >
                          {cluster.items.length}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="group flex items-center gap-1.5 rounded-full border border-white/10 bg-charcoal-100/90 px-2.5 py-1 shadow transition-all hover:border-bronze/50"
                          aria-label={`${first.title} (${first.dateLabel})`}
                        >
                          <svg width="12" height="12" viewBox="-8 -8 16 16" className="shrink-0">
                            <ShapeMarker shape={shape} color={color} size={12} />
                          </svg>
                          <span className="max-w-[140px] truncate font-body text-[11px] text-ink group-hover:text-bronze-light">
                            {first.title}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Lane 2 (Below Axis): Historical Figures (Lifespan + Active Period Bars) */}
                {peopleClusters.map((cluster, idx) => {
                  const isCluster = cluster.items.length > 1;
                  const first = cluster.items[0];
                  const topPx = 245 + (idx % 3) * 30;
                  const barWidth = Math.max(12, cluster.endX - cluster.x);
                  const activeStartX =
                    !isCluster && first.activeStartYear
                      ? yearToPx(first.activeStartYear, bounds.minYear, bounds.maxYear, canvasWidth)
                      : null;
                  const activeEndX =
                    !isCluster && first.activeEndYear
                      ? yearToPx(first.activeEndYear, bounds.minYear, bounds.maxYear, canvasWidth)
                      : null;

                  return (
                    <div
                      key={cluster.id}
                      className="absolute cursor-pointer"
                      style={{ left: `${cluster.x}px`, top: `${topPx}px` }}
                      onMouseEnter={() => setHoveredCluster(cluster)}
                      onMouseLeave={() => setHoveredCluster(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCluster) {
                          zoomToRange(cluster.minYear, cluster.maxYear);
                        } else {
                          setSelectedItem(first);
                        }
                      }}
                    >
                      {isCluster ? (
                        <button
                          type="button"
                          className="flex h-7 -translate-x-1/2 items-center gap-1 rounded-full border border-river/50 bg-charcoal-100/95 px-2.5 font-numeric text-[11px] text-river-light shadow hover:scale-105"
                          aria-label={`${cluster.items.length} historical figures`}
                        >
                          <User className="h-3 w-3" />
                          {cluster.items.length}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="group relative flex items-center text-left"
                          aria-label={`${first.title} (${first.dateLabel})`}
                        >
                          <div
                            className="relative h-2.5 rounded-full border border-river/40 bg-river/25 transition-colors group-hover:border-river-light"
                            style={{ width: `${Math.max(22, barWidth)}px` }}
                          >
                            {activeStartX !== null && activeEndX !== null && (
                              <span
                                className="absolute inset-y-0 rounded-full bg-river"
                                style={{
                                  left: `${Math.max(0, activeStartX - cluster.x)}px`,
                                  width: `${Math.max(6, activeEndX - activeStartX)}px`,
                                }}
                                title="Historically active period"
                              />
                            )}
                          </div>
                          <span className="ml-2 max-w-[150px] truncate font-body text-[11px] text-ink-secondary group-hover:text-ink">
                            {first.title}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Lane 3 (Bottom): Dynasties & Kingdoms Span Bars */}
                {dynastyClusters.map((cluster, idx) => {
                  const d = cluster.items[0];
                  const topPx = 355 + (idx % 3) * 26;
                  const barWidth = Math.max(28, cluster.endX - cluster.x);
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      className="group absolute flex h-5 items-center overflow-hidden rounded border border-bronze/35 bg-bronze/15 px-2 text-left transition-colors hover:border-bronze hover:bg-bronze/25"
                      style={{ left: `${cluster.x}px`, top: `${topPx}px`, width: `${barWidth}px` }}
                      onMouseEnter={() => setHoveredCluster(cluster)}
                      onMouseLeave={() => setHoveredCluster(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItem(d);
                      }}
                    >
                      <span className="truncate font-body text-[10px] font-medium text-bronze-light">
                        {d.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hover Tooltip */}
            {hoveredCluster && !selectedItem && (
              <div className="pointer-events-none absolute right-5 top-14 z-30 w-72 rounded-card border border-white/10 bg-charcoal-100/95 p-4 shadow-2xl backdrop-blur-md">
                {hoveredCluster.items.length > 1 ? (
                  <>
                    <p className="font-numeric text-xs text-bronze">
                      {formatDateRange(hoveredCluster.minYear, hoveredCluster.maxYear)}
                    </p>
                    <p className="mt-1 font-heading text-base font-medium text-ink">
                      {hoveredCluster.items.length} {ENTITY_KIND_META[hoveredCluster.kind].label}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {hoveredCluster.items.slice(0, 4).map((it) => (
                        <li key={it.id} className="truncate font-body text-xs text-ink-secondary">
                          • {it.title} ({it.dateLabel})
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 font-body text-[11px] text-bronze">
                      Click cluster to zoom into this period
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-numeric text-xs text-bronze">
                      {hoveredCluster.items[0].dateLabel}
                    </p>
                    <h4 className="mt-1 font-heading text-lg font-medium text-ink">
                      {hoveredCluster.items[0].title}
                    </h4>
                    <p className="mt-1 line-clamp-2 font-body text-xs text-ink-secondary">
                      {hoveredCluster.items[0].summary || hoveredCluster.items[0].subtitle}
                    </p>
                  </>
                )}
              </div>
            )}

            {/* Selected Entity Preview Drawer */}
            {selectedItem && (
              <div className="absolute right-0 top-10 bottom-0 z-40 w-80 overflow-y-auto border-l border-white/[0.08] bg-charcoal-100/95 p-5 shadow-2xl backdrop-blur-xl sm:w-96">
                <div className="mb-4 flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <span
                    className="rounded-full border px-2.5 py-0.5 font-body text-[11px] font-medium"
                    style={{
                      borderColor: `${ENTITY_KIND_META[selectedItem.kind].color}50`,
                      color: ENTITY_KIND_META[selectedItem.kind].color,
                    }}
                  >
                    {ENTITY_KIND_META[selectedItem.kind].badge}
                  </span>
                  <button
                    onClick={() => setSelectedItem(null)}
                    className="icon-btn h-7 w-7"
                    aria-label="Close preview"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mb-1 font-numeric text-sm text-bronze">{selectedItem.dateLabel}</p>
                <h3 className="mb-2 font-heading text-2xl font-medium leading-tight text-ink">
                  {selectedItem.title}
                </h3>
                <p className="mb-4 font-body text-xs font-medium text-ink-muted">
                  {CATEGORY_LABELS[selectedItem.category] ?? selectedItem.subtitle}
                </p>

                {selectedItem.kind === 'personality' &&
                  selectedItem.activeStartYear &&
                  selectedItem.activeEndYear && (
                    <div className="mb-4 rounded-btn border border-river/25 bg-river/10 p-3">
                      <p className="font-body text-[11px] font-semibold uppercase tracking-wider text-river-light">
                        Historically Active Period
                      </p>
                      <p className="mt-0.5 font-numeric text-xs text-ink">
                        {formatDateRange(selectedItem.activeStartYear, selectedItem.activeEndYear, {
                          approximate: true,
                        })}
                      </p>
                    </div>
                  )}

                <p className="mb-6 font-body text-sm leading-relaxed text-ink-secondary">
                  {selectedItem.summary}
                </p>

                <div className="flex gap-2">
                  <Link to={selectedItem.route} className="btn-primary flex-1 text-xs">
                    Open Full Record <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    onClick={() => {
                      const added = toggleBookmark({
                        id: selectedItem.entityId,
                        type: selectedItem.kind,
                        title: selectedItem.title,
                        subtitle: selectedItem.subtitle,
                        dateLabel: selectedItem.dateLabel,
                        route: selectedItem.route,
                      });
                      showToast(added ? 'Saved to library' : 'Removed from saved items', 'bookmark');
                    }}
                    className="btn-secondary px-3"
                    aria-label="Save item"
                  >
                    <Bookmark
                      className={`h-4 w-4 ${
                        isBookmarked(selectedItem.entityId, selectedItem.kind)
                          ? 'fill-bronze text-bronze'
                          : ''
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Scrubber (Canvas Mode) */}
      {viewMode === 'canvas' && (
        <div className="border-t border-white/[0.06] bg-charcoal/80 px-6 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <span className="font-numeric text-xs text-ink-muted">
              {formatYear(bounds.minYear)}
            </span>
            <input
              type="range"
              min={toLinearYear(bounds.minYear)}
              max={toLinearYear(bounds.maxYear)}
              value={toLinearYear(centerYear)}
              onChange={(e) => {
                const lin = parseInt(e.target.value, 10);
                const yr = lin >= 0 ? lin + 1 : lin;
                scrollToYear(yr, false);
              }}
              className="flex-1 accent-bronze"
              aria-label="Scrub timeline year"
            />
            <span className="font-numeric text-xs text-ink-muted">
              {formatYear(bounds.maxYear)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default TimelinePage;
