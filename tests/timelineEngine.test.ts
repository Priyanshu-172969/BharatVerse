import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clusterTimelineLane,
  computeDataDrivenBounds,
  computeFocalZoomScrollLeft,
  filterTimelineItems,
  pxToYear,
  yearToPx,
} from '../src/lib/timelineEngine';
import type { TimelineItem } from '../src/types/database';

const SAMPLE_ITEMS: TimelineItem[] = [
  {
    id: 'event:e1',
    entityId: 'e1',
    slug: 'indus-valley-civilization',
    kind: 'event',
    title: 'Urban Zenith of the Indus Valley Civilization',
    subtitle: 'Indus Basin',
    summary: 'Mature Harappan urban planning.',
    startYear: -2600,
    endYear: -1900,
    isApproximate: true,
    dateLabel: 'c. 2600 – 1900 BCE',
    category: 'archaeology',
    eraId: 'era-indus',
    civilizationId: 'indus',
    dynastyId: 'indus',
    route: '/events/indus-valley-civilization',
  },
  {
    id: 'event:e4',
    entityId: 'e4',
    slug: 'founding-of-mauryan-empire',
    kind: 'event',
    title: 'Founding of the Mauryan Empire',
    subtitle: 'Pataliputra',
    summary: 'Chandragupta Maurya unifies Magadha.',
    startYear: -321,
    endYear: -185,
    isApproximate: true,
    dateLabel: 'c. 321 BCE',
    category: 'polity',
    eraId: 'era-mauryan',
    civilizationId: 'mauryan',
    dynastyId: 'maurya',
    route: '/events/founding-of-mauryan-empire',
  },
  {
    id: 'event:e5',
    entityId: 'e5',
    slug: 'kalinga-war-and-ashoka',
    kind: 'event',
    title: 'Kalinga War',
    subtitle: 'Kalinga',
    summary: 'Turning point of Ashoka’s reign.',
    startYear: -261,
    endYear: -256,
    isApproximate: true,
    dateLabel: 'c. 261 BCE',
    category: 'military',
    eraId: 'era-mauryan',
    civilizationId: 'mauryan',
    dynastyId: 'maurya',
    route: '/events/kalinga-war-and-ashoka',
  },
  {
    id: 'personality:p2',
    entityId: 'p2',
    slug: 'ashoka-the-great',
    kind: 'personality',
    title: 'Ashoka the Great',
    subtitle: 'Emperor',
    summary: 'Third Mauryan emperor.',
    startYear: -304,
    endYear: -232,
    activeStartYear: -268,
    activeEndYear: -232,
    isApproximate: true,
    dateLabel: 'c. 304 – 232 BCE',
    category: 'ruler',
    eraId: 'era-mauryan',
    civilizationId: 'mauryan',
    dynastyId: 'maurya',
    route: '/people/ashoka-the-great',
  },
];

test('yearToPx and pxToYear round-trip accurately without year zero', () => {
  const px = yearToPx(-261, -3500, 2000, 5500);
  const roundTrip = pxToYear(px, -3500, 2000, 5500);
  assert.ok(Math.abs(roundTrip - -261) <= 1);
  assert.notEqual(pxToYear(yearToPx(1, -3500, 2000, 5500), -3500, 2000, 5500), 0);
});

test('computeFocalZoomScrollLeft preserves focal point under pointer when zooming', () => {
  const oldCanvasWidth = 4000;
  const newCanvasWidth = 8000;
  const currentScrollLeft = 1000;
  const viewportWidth = 1000;
  const pointerOffsetX = 400; // anchor at 1400 / 4000 = 0.35 of timeline

  const nextScroll = computeFocalZoomScrollLeft({
    currentScrollLeft,
    viewportWidth,
    pointerOffsetX,
    oldCanvasWidth,
    newCanvasWidth,
  });

  // 0.35 * 8000 = 2800; minus 400 = 2400
  assert.equal(nextScroll, 2400);
});

test('filterTimelineItems filters by kind, era, category, search, and year bounds', () => {
  const mauryanPeople = filterTimelineItems(SAMPLE_ITEMS, {
    kinds: new Set(['personality']),
    categories: new Set(),
    eraId: 'era-mauryan',
    dynastyId: 'all',
    search: 'ashoka',
    yearMin: null,
    yearMax: null,
  });
  assert.equal(mauryanPeople.length, 1);
  assert.equal(mauryanPeople[0].entityId, 'p2');

  const ancientOnly = filterTimelineItems(SAMPLE_ITEMS, {
    kinds: new Set(['event', 'personality']),
    categories: new Set(),
    eraId: 'all',
    dynastyId: 'all',
    search: '',
    yearMin: -3000,
    yearMax: -1000,
  });
  assert.equal(ancientOnly.length, 1);
  assert.equal(ancientOnly[0].entityId, 'e1');
});

test('clusterTimelineLane groups nearby records and expands when clustering disabled', () => {
  const clustered = clusterTimelineLane(SAMPLE_ITEMS, 'event', {
    domainMinYear: -3500,
    domainMaxYear: 2000,
    canvasWidth: 2000,
    thresholdPx: 60,
    disableClustering: false,
  });

  // e4 (-321) and e5 (-261) are 60 years apart -> ~22px on 2000px canvas -> clustered together!
  assert.equal(clustered.length, 2);
  assert.equal(clustered[0].items.length, 1);
  assert.equal(clustered[1].items.length, 2);

  const expanded = clusterTimelineLane(SAMPLE_ITEMS, 'event', {
    domainMinYear: -3500,
    domainMaxYear: 2000,
    canvasWidth: 2000,
    thresholdPx: 60,
    disableClustering: true,
  });
  assert.equal(expanded.length, 3);
});

test('computeDataDrivenBounds derives range from items safely', () => {
  const bounds = computeDataDrivenBounds(SAMPLE_ITEMS);
  assert.ok(bounds.minYear <= -2600);
  assert.ok(bounds.maxYear >= -185);
});
