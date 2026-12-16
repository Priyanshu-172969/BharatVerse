import { formatDateRange, formatYear, parsePeriodRange } from './dates';
import { mapPersonalityCategoryToDomain } from './timelineEngine';
import type { DynastyRow, EventRow, PersonalitySummaryRow, TimelineItem } from '../types/database';

export type ChronologyFilter = 'all' | 'dated' | 'undated';

export interface PersonalitiesDirectoryParams {
  page: number;
  pageSize: number;
  search?: string;
  period?: string;
  eraId?: string;
  category?: string;
  dynasty?: string;
  chronology?: ChronologyFilter;
  sort?: 'featured' | 'name_asc' | 'chronological';
}

export function getPersonalitiesDirectoryDeps(params: PersonalitiesDirectoryParams): readonly unknown[] {
  return [
    params.page,
    params.pageSize,
    params.search ?? '',
    params.period ?? 'all',
    params.eraId ?? 'all',
    params.category ?? 'all',
    params.dynasty ?? 'all',
    params.chronology ?? 'all',
    params.sort ?? 'featured',
  ];
}

export function orderByIdList<T extends { id: string }>(ids: string[], rows: T[]): T[] {
  const byId = new Map<string, T>(rows.map((r) => [r.id, r]));
  const ordered: T[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    const match = byId.get(id);
    if (match) {
      ordered.push(match);
      seen.add(id);
    }
  }
  return ordered;
}

export async function fetchAllPaginatedPersonalities(
  fetchPage: (
    from: number,
    to: number,
  ) => Promise<{ data: PersonalitySummaryRow[] | null; error: { message: string } | null }>,
  pageSize = 1000,
  maxPages = 50,
): Promise<{ data: PersonalitySummaryRow[] | null; error: string | null }> {
  const allRows: PersonalitySummaryRow[] = [];
  let reachedEnd = false;

  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const res = await fetchPage(from, to);
    if (res.error) {
      return { data: null, error: res.error.message };
    }
    const chunk = res.data ?? [];
    allRows.push(...chunk);
    if (chunk.length < pageSize) {
      reachedEnd = true;
      break;
    }
  }

  if (!reachedEnd) {
    return {
      data: null,
      error: `Timeline personality dataset exceeded pagination safety limit (${maxPages * pageSize} records); partial truncation prevented.`,
    };
  }

  return { data: allRows, error: null };
}

export function buildTimelineItems(params: {
  events: EventRow[];
  people: PersonalitySummaryRow[];
  dynasties: DynastyRow[];
}): TimelineItem[] {
  const items: TimelineItem[] = [];

  for (const ev of params.events) {
    if (ev.year === null || ev.year === undefined || ev.year === 0) continue;
    items.push({
      id: `event:${ev.id}`,
      entityId: ev.id,
      slug: ev.slug ?? ev.id,
      kind: 'event',
      title: ev.title,
      subtitle: ev.location ?? ev.category,
      summary: ev.summary,
      startYear: ev.year,
      endYear: ev.end_year,
      isApproximate: ev.is_approximate ?? false,
      dateLabel: formatDateRange(ev.year, ev.end_year, {
        approximate: ev.is_approximate ?? false,
        displayOverride: ev.date_display,
      }),
      category: ev.category,
      eraId: ev.era_id,
      civilizationId: ev.civilization_id,
      dynastyId: ev.dynasty_id,
      confidence: ev.confidence,
      route: `/events/${ev.slug ?? ev.id}`,
    });
  }

  for (const p of params.people) {
    const birth = p.birth_year && p.birth_year !== 0 ? p.birth_year : null;
    const death = p.death_year && p.death_year !== 0 ? p.death_year : null;
    const activeStart = p.active_start_year && p.active_start_year !== 0 ? p.active_start_year : null;
    const activeEnd = p.active_end_year && p.active_end_year !== 0 ? p.active_end_year : null;

    let start: number | null = birth ?? activeStart;
    let end: number | null = death ?? activeEnd;
    let dateLabel: string;

    if (start !== null) {
      if (birth !== null) {
        dateLabel = formatDateRange(start, end, { approximate: true });
      } else {
        const rangeText = formatDateRange(start, end, { approximate: true });
        dateLabel = `fl. ${rangeText}`;
      }
    } else if (death !== null) {
      // Death-only historical figure: represent honestly as a single-date point marker (never fabricate birth_year).
      start = death;
      end = null;
      dateLabel = p.death_text?.trim()
        ? p.death_text.trim()
        : `d. ${formatYear(death, { approximate: p.date_precision !== 'year' && p.date_precision !== 'exact_day' })}`;
    } else if (activeEnd !== null) {
      // Active-end-only figure: single-date point marker without invented lifespan.
      start = activeEnd;
      end = null;
      dateLabel = `fl. until ${formatYear(activeEnd, { approximate: true })}`;
    } else {
      continue;
    }

    const mappedDomain = mapPersonalityCategoryToDomain(p.categories, p.occupation, p.role);
    const rawTags = [...(p.categories ?? []), ...(p.occupation ?? [])].map((t) => t.toLowerCase());
    items.push({
      id: `personality:${p.id}`,
      entityId: p.id,
      slug: p.slug ?? p.id,
      kind: 'personality',
      title: p.name,
      subtitle: p.title ?? p.role ?? p.historical_period ?? 'Historical Figure',
      summary: p.short_description ?? p.famous_for ?? p.legacy ?? '',
      startYear: start,
      endYear: end,
      activeStartYear: p.active_start_year,
      activeEndYear: p.active_end_year,
      isApproximate: true,
      dateLabel,
      category: mappedDomain,
      tags: rawTags,
      eraId: p.era_id ?? null,
      civilizationId: null,
      dynastyId: p.primary_dynasty_id ?? null,
      route: `/people/${p.slug ?? p.id}`,
    });
  }

  for (const d of params.dynasties) {
    const parsed = d.start_year
      ? { startYear: d.start_year, endYear: d.end_year, approximate: d.is_approximate ?? false }
      : parsePeriodRange(d.period);
    if (!parsed.startYear || parsed.startYear === 0) continue;
    items.push({
      id: `dynasty:${d.id}`,
      entityId: d.id,
      slug: d.slug ?? d.id,
      kind: 'dynasty',
      title: d.name,
      subtitle: d.founder ? `Founder: ${d.founder}` : d.region ?? 'Ruling Dynasty',
      summary: [d.capital ? `Capital: ${d.capital}` : null, d.region].filter(Boolean).join(' · ') || d.period,
      startYear: parsed.startYear,
      endYear: parsed.endYear,
      isApproximate: parsed.approximate,
      dateLabel: d.period,
      category: 'polity',
      tags: ['dynasty', 'polity'],
      eraId: d.era_id,
      civilizationId: d.civilization_id,
      dynastyId: d.id,
      route: `/dynasties/${d.slug ?? d.id}`,
    });
  }

  items.sort((a, b) => a.startYear - b.startYear);
  return items;
}
