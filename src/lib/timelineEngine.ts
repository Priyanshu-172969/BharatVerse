import { fromLinearYear, toLinearYear } from './dates';
import type { TimelineEntityKind, TimelineItem } from '../types/database';

export interface TimelineFilterOptions {
  kinds: Set<TimelineEntityKind>;
  categories: Set<string>;
  eraId: string;
  dynastyId: string;
  search: string;
  yearMin: number | null;
  yearMax: number | null;
}

export interface TimelineCluster {
  id: string;
  kind: TimelineEntityKind;
  x: number;
  endX: number;
  items: TimelineItem[];
  minYear: number;
  maxYear: number;
}

export function yearToPx(
  year: number,
  domainMinYear: number,
  domainMaxYear: number,
  canvasWidth: number,
): number {
  const minLin = toLinearYear(domainMinYear);
  const maxLin = toLinearYear(domainMaxYear);
  const span = Math.max(1, maxLin - minLin);
  const ratio = (toLinearYear(year) - minLin) / span;
  return Math.max(0, Math.min(canvasWidth, ratio * canvasWidth));
}

export function pxToYear(
  px: number,
  domainMinYear: number,
  domainMaxYear: number,
  canvasWidth: number,
): number {
  const minLin = toLinearYear(domainMinYear);
  const maxLin = toLinearYear(domainMaxYear);
  const span = Math.max(1, maxLin - minLin);
  const ratio = canvasWidth > 0 ? px / canvasWidth : 0;
  const clamped = Math.max(0, Math.min(1, ratio));
  return fromLinearYear(minLin + clamped * span);
}

export function computeFocalZoomScrollLeft(params: {
  currentScrollLeft: number;
  viewportWidth: number;
  pointerOffsetX?: number;
  oldCanvasWidth: number;
  newCanvasWidth: number;
}): number {
  const {
    currentScrollLeft,
    viewportWidth,
    pointerOffsetX = viewportWidth / 2,
    oldCanvasWidth,
    newCanvasWidth,
  } = params;

  if (oldCanvasWidth <= 0 || newCanvasWidth <= 0) return 0;
  const anchorPx = currentScrollLeft + pointerOffsetX;
  const ratio = anchorPx / oldCanvasWidth;
  const nextAnchorPx = ratio * newCanvasWidth;
  const maxScroll = Math.max(0, newCanvasWidth - viewportWidth);
  return Math.max(0, Math.min(maxScroll, nextAnchorPx - pointerOffsetX));
}

export function filterTimelineItems(
  items: TimelineItem[],
  filters: TimelineFilterOptions,
): TimelineItem[] {
  const q = filters.search.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.kinds.size > 0 && !filters.kinds.has(item.kind)) {
      return false;
    }
    if (filters.categories.size > 0 && !filters.categories.has(item.category)) {
      return false;
    }
    if (filters.eraId !== 'all' && item.eraId !== filters.eraId) {
      return false;
    }
    if (filters.dynastyId !== 'all' && item.dynastyId !== filters.dynastyId) {
      return false;
    }
    if (filters.yearMin !== null) {
      const effectiveEnd = item.endYear ?? item.startYear;
      if (effectiveEnd < filters.yearMin) return false;
    }
    if (filters.yearMax !== null && item.startYear > filters.yearMax) {
      return false;
    }
    if (q.length > 0) {
      const hay = `${item.title} ${item.subtitle} ${item.summary} ${item.dateLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Spatial clustering per entity lane so dense eras collapse cleanly at overview zoom
 * while preserving exact counts and expanding naturally as the user zooms in.
 */
export function clusterTimelineLane(
  items: TimelineItem[],
  kind: TimelineEntityKind,
  params: {
    domainMinYear: number;
    domainMaxYear: number;
    canvasWidth: number;
    thresholdPx: number;
    disableClustering?: boolean;
  },
): TimelineCluster[] {
  const laneItems = items
    .filter((it) => it.kind === kind)
    .map((it) => ({
      item: it,
      x: yearToPx(it.startYear, params.domainMinYear, params.domainMaxYear, params.canvasWidth),
      endX: it.endYear
        ? yearToPx(it.endYear, params.domainMinYear, params.domainMaxYear, params.canvasWidth)
        : yearToPx(it.startYear, params.domainMinYear, params.domainMaxYear, params.canvasWidth),
    }))
    .sort((a, b) => a.x - b.x);

  if (laneItems.length === 0) return [];

  if (params.disableClustering) {
    return laneItems.map((entry) => ({
      id: entry.item.id,
      kind,
      x: entry.x,
      endX: entry.endX,
      items: [entry.item],
      minYear: entry.item.startYear,
      maxYear: entry.item.endYear ?? entry.item.startYear,
    }));
  }

  const clusters: TimelineCluster[] = [];
  let bucket: typeof laneItems = [];
  let anchorX = -Infinity;

  const flushBucket = () => {
    if (bucket.length === 0) return;
    const avgX = bucket.reduce((sum, e) => sum + e.x, 0) / bucket.length;
    const maxEndX = Math.max(...bucket.map((e) => e.endX));
    const minYear = Math.min(...bucket.map((e) => e.item.startYear));
    const maxYear = Math.max(...bucket.map((e) => e.item.endYear ?? e.item.startYear));
    clusters.push({
      id: bucket.length === 1 ? bucket[0].item.id : `cluster-${kind}-${bucket[0].item.entityId}-${bucket.length}`,
      kind,
      x: bucket.length === 1 ? bucket[0].x : avgX,
      endX: bucket.length === 1 ? bucket[0].endX : maxEndX,
      items: bucket.map((e) => e.item),
      minYear,
      maxYear,
    });
  };

  for (const entry of laneItems) {
    if (bucket.length > 0 && entry.x - anchorX > params.thresholdPx) {
      flushBucket();
      bucket = [];
    }
    if (bucket.length === 0) {
      anchorX = entry.x;
    }
    bucket.push(entry);
  }
  flushBucket();

  return clusters;
}

export function computeDataDrivenBounds(
  items: TimelineItem[],
): { minYear: number; maxYear: number } {
  if (items.length === 0) {
    return { minYear: -3500, maxYear: 1960 };
  }
  let min = Infinity;
  let max = -Infinity;
  for (const it of items) {
    if (it.startYear < min) min = it.startYear;
    const end = it.endYear ?? it.startYear;
    if (end > max) max = end;
  }
  const paddedMin = Math.floor((min - 200) / 500) * 500;
  const paddedMax = Math.ceil((max + 50) / 50) * 50;
  return {
    minYear: paddedMin === 0 ? -100 : paddedMin,
    maxYear: paddedMax === 0 ? 100 : paddedMax,
  };
}
