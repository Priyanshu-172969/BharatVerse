import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimelineItems, fetchAllPaginatedPersonalities } from '../src/lib/queryHelpers';
import {
  clusterTimelineLane,
  computeDataDrivenBounds,
  filterTimelineItems,
  mapPersonalityCategoryToDomain,
} from '../src/lib/timelineEngine';
import type { DynastyRow, EventRow, PersonalitySummaryRow } from '../src/types/database';

function makeSyntheticPeople(count: number): PersonalitySummaryRow[] {
  return Array.from({ length: count }, (_, idx) => {
    const startYear = -500 + ((idx * 2) % 2400) || 1;
    const isScience = idx % 3 === 0;
    const isLiterature = idx % 3 === 1;
    return {
      id: `syn-${idx + 1}`,
      slug: `figure-${idx + 1}`,
      name: `Historical Figure ${idx + 1}`,
      alternate_names: null,
      title: isScience ? 'Mathematician' : isLiterature ? 'Poet' : 'Ruler',
      role: isScience ? 'Mathematician' : isLiterature ? 'Poet' : 'Monarch',
      era: 'Classical',
      era_id: idx % 2 === 0 ? 'era-gupta' : 'era-colonial-freedom',
      primary_dynasty_id: idx % 4 === 0 ? 'gupta' : null,
      region: 'Northern India',
      is_historical: true,
      legacy: 'Documented contribution.',
      short_description: `Biographical summary for historical figure ${idx + 1}.`,
      famous_for: 'Historical achievement.',
      historical_period: 'Classical Period',
      dynasty: idx % 4 === 0 ? 'Gupta Empire' : null,
      occupation: [isScience ? 'mathematician' : isLiterature ? 'poet' : 'ruler'],
      categories: [isScience ? 'science' : isLiterature ? 'literature' : 'polity'],
      birth_year: startYear,
      death_year: startYear + 60 || 61,
      birth_text: null,
      death_text: null,
      active_start_year: startYear + 25 || 26,
      active_end_year: startYear + 55 || 56,
      verified: true,
      featured: false,
      image_url: null,
      thumbnail_url: null,
    };
  });
}

test('fetchAllPaginatedPersonalities loads > 200 and > 1,000 records cleanly across pages', async () => {
  const dataset = makeSyntheticPeople(1350);
  let calls = 0;

  const result = await fetchAllPaginatedPersonalities(async (from, to) => {
    calls++;
    return { data: dataset.slice(from, to + 1), error: null };
  }, 500, 10);

  assert.equal(result.error, null);
  assert.equal(result.data?.length, 1350);
  assert.equal(calls, 3);
});

test('fetchAllPaginatedPersonalities surfaces backend errors instead of silently truncating', async () => {
  const dataset = makeSyntheticPeople(600);
  const result = await fetchAllPaginatedPersonalities(async (from, to) => {
    if (from > 0) {
      return { data: null, error: { message: 'PostgREST connection timeout' } };
    }
    return { data: dataset.slice(from, to + 1), error: null };
  }, 500, 10);

  assert.equal(result.data, null);
  assert.equal(result.error, 'PostgREST connection timeout');
});

test('buildTimelineItems preserves eraId, dynastyId, handles nullable event dates, and supports > 1,200 entities', () => {
  const people = makeSyntheticPeople(1250);
  const events: EventRow[] = [
    {
      id: 'e-known',
      slug: 'known-event',
      title: 'Edicts of Ashoka',
      year: -250,
      end_year: null,
      date_precision: 'year',
      date_display: 'c. 250 BCE',
      is_approximate: true,
      category: 'inscriptions',
      civilization_id: 'mauryan',
      era_id: 'era-mauryan',
      dynasty_id: 'maurya',
      confidence: 'verified',
      summary: 'Rock and pillar edicts.',
      reading_time_min: 5,
      location: 'Pataliputra',
      image_url: null,
      featured: true,
      status: 'published',
      editorial_note: null,
      article_body: null,
      ripple_stages: null,
      connected_entities: null,
      interesting_facts: null,
      event_type: null,
    },
    {
      id: 'e-unknown-date',
      slug: 'unknown-date-event',
      title: 'Undated Archaeological Horizon',
      year: null,
      end_year: null,
      date_precision: 'approximate',
      date_display: 'Date uncertain',
      is_approximate: true,
      category: 'archaeology',
      civilization_id: null,
      era_id: 'era-indus',
      dynasty_id: null,
      confidence: 'debated',
      summary: 'Unknown chronology horizon should not masquerade as 1 BCE.',
      reading_time_min: 3,
      location: 'Indus Basin',
      image_url: null,
      featured: false,
      status: 'published',
      editorial_note: null,
      article_body: null,
      ripple_stages: null,
      connected_entities: null,
      interesting_facts: null,
      event_type: null,
    },
  ];
  const dynasties: DynastyRow[] = [
    {
      id: 'gupta',
      slug: 'gupta-empire',
      name: 'Gupta Empire',
      period: '320 – 550 CE',
      start_year: 320,
      end_year: 550,
      date_precision: 'year',
      is_approximate: false,
      founder: 'Sri Gupta',
      capital: 'Pataliputra',
      region: 'Northern India',
      overview: null,
      notable_rulers: null,
      civilization_id: 'gupta',
      era_id: 'era-gupta',
      image_url: null,
      featured: true,
      status: 'published',
    },
  ];

  const items = buildTimelineItems({ events, people, dynasties });
  // 1250 people + 1 dated event + 1 dynasty (the null-year event stays safely omitted from numeric canvas)
  assert.equal(items.length, 1252);
  assert.equal(items.some((i) => i.entityId === 'e-unknown-date'), false);

  const firstPerson = items.find((i) => i.entityId === 'syn-1');
  assert.equal(firstPerson?.eraId, 'era-gupta');
  assert.equal(firstPerson?.dynastyId, 'gupta');

  // Filtering across categories, eras, and dynasties
  const guptaScientists = filterTimelineItems(items, {
    kinds: new Set(['personality']),
    categories: new Set(['science']),
    eraId: 'era-gupta',
    dynastyId: 'gupta',
    search: '',
    yearMin: null,
    yearMax: null,
  });
  assert.ok(guptaScientists.length > 0);
  assert.ok(guptaScientists.every((i) => i.eraId === 'era-gupta' && i.dynastyId === 'gupta'));

  // Cluster count conservation
  const bounds = computeDataDrivenBounds(items);
  const clusters = clusterTimelineLane(items, 'personality', {
    domainMinYear: bounds.minYear,
    domainMaxYear: bounds.maxYear,
    canvasWidth: 4200,
    thresholdPx: 30,
  });
  const clusteredSum = clusters.reduce((sum, c) => sum + c.items.length, 0);
  assert.equal(clusteredSum, 1250);
});

test('mapPersonalityCategoryToDomain maps occupational categories to event theme taxonomy cleanly', () => {
  assert.equal(mapPersonalityCategoryToDomain(['mathematician', 'astronomer']), 'science');
  assert.equal(mapPersonalityCategoryToDomain(['freedom_struggle'], ['freedom_fighter']), 'polity');
  assert.equal(mapPersonalityCategoryToDomain(['music', 'literature']), 'literature');
  assert.equal(mapPersonalityCategoryToDomain(['military']), 'military');
  assert.equal(mapPersonalityCategoryToDomain(['architecture']), 'architecture');
});

test('buildTimelineItems handles birth+death, active range, death-only, active-end-only, and undated personalities honestly', () => {
  const base: Omit<PersonalitySummaryRow, 'id' | 'slug' | 'name' | 'birth_year' | 'death_year' | 'active_start_year' | 'active_end_year'> = {
    alternate_names: null,
    title: 'Historical Figure',
    role: 'Historical Figure',
    era: 'Classical',
    era_id: 'era-post-mauryan',
    primary_dynasty_id: null,
    region: 'Punjab',
    is_historical: true,
    legacy: null,
    short_description: 'Documented individual.',
    famous_for: null,
    historical_period: 'Post-Mauryan',
    dynasty: null,
    occupation: ['scholar'],
    categories: ['philosophy'],
    birth_text: null,
    death_text: null,
    century: null,
    date_precision: 'year',
    verified: true,
    featured: false,
    image_url: null,
    thumbnail_url: null,
  };

  const people: PersonalitySummaryRow[] = [
    {
      ...base,
      id: 'case-birth-death',
      slug: 'case-birth-death',
      name: 'Birth Death Scholar',
      birth_year: 476,
      death_year: 550,
      active_start_year: null,
      active_end_year: null,
    },
    {
      ...base,
      id: 'case-active-range',
      slug: 'case-active-range',
      name: 'Active Period Figure',
      birth_year: null,
      death_year: null,
      active_start_year: 1010,
      active_end_year: 1044,
    },
    {
      ...base,
      id: 'case-death-only',
      slug: 'case-death-only',
      name: 'Mousikanos Death Only',
      birth_year: null,
      death_year: -325,
      active_start_year: null,
      active_end_year: null,
    },
    {
      ...base,
      id: 'case-active-end-only',
      slug: 'case-active-end-only',
      name: 'Active End Only',
      birth_year: null,
      death_year: null,
      active_start_year: null,
      active_end_year: 1510,
    },
    {
      ...base,
      id: 'case-undated',
      slug: 'case-undated',
      name: 'Fully Undated Figure',
      birth_year: null,
      death_year: null,
      active_start_year: null,
      active_end_year: null,
    },
  ];

  const items = buildTimelineItems({ events: [], people, dynasties: [] });
  assert.equal(items.length, 4, 'Four dated variants appear; fully undated stays off numeric timeline');

  const birthDeath = items.find((i) => i.entityId === 'case-birth-death');
  assert.equal(birthDeath?.startYear, 476);
  assert.equal(birthDeath?.endYear, 550);

  const activeRange = items.find((i) => i.entityId === 'case-active-range');
  assert.equal(activeRange?.startYear, 1010);
  assert.equal(activeRange?.endYear, 1044);
  assert.match(activeRange?.dateLabel ?? '', /^fl\./);

  const deathOnly = items.find((i) => i.entityId === 'case-death-only');
  assert.equal(deathOnly?.startYear, -325);
  assert.equal(deathOnly?.endYear, null, 'Death-only figure must render as single-date marker without invented lifespan');
  assert.equal(deathOnly?.dateLabel, 'd. 325 BCE');

  const activeEndOnly = items.find((i) => i.entityId === 'case-active-end-only');
  assert.equal(activeEndOnly?.startYear, 1510);
  assert.equal(activeEndOnly?.endYear, null);
  assert.equal(activeEndOnly?.dateLabel, 'fl. until c. 1510 CE');

  assert.equal(items.some((i) => i.entityId === 'case-undated'), false);
});
