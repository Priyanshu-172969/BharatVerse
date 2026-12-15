import { supabase, isSupabaseConfigured } from './supabase';
import { formatDateRange, formatYear } from './dates';
import {
  dedupeSearchResults,
  escapeIlike,
  scoreMatch,
  type SearchResultType,
  type UnifiedSearchResult,
} from './searchHelpers';
import type {
  CivilizationRow,
  DynastyRow,
  EraRow,
  EventRow,
  PersonalitySummaryRow,
  PlaceRow,
} from '../types/database';

export { dedupeSearchResults, escapeIlike, scoreMatch, type SearchResultType, type UnifiedSearchResult };

export async function searchHistoricalArchive(
  rawQuery: string,
): Promise<{ results: UnifiedSearchResult[]; error: string | null }> {
  const sanitized = escapeIlike(rawQuery);
  if (sanitized.length < 2) {
    return { results: [], error: null };
  }
  if (!isSupabaseConfigured) {
    return { results: [], error: 'Archive database is not configured.' };
  }

  const qLower = sanitized.toLowerCase();
  const pattern = `%${sanitized}%`;
  const aliasLiteral = `"${sanitized.replace(/"/g, '')}"`;

  try {
    const [eventsRes, persRes, dynRes, civRes, erasRes, placesRes] = await Promise.all([
      supabase
        .from('events')
        .select('id,slug,title,year,end_year,date_display,is_approximate,category,summary')
        .or(`title.ilike.${pattern},summary.ilike.${pattern},location.ilike.${pattern}`)
        .limit(8),
      supabase
        .from('personalities')
        .select('id,slug,name,alternate_names,search_aliases,title,role,era,historical_period,short_description,legacy,famous_for,birth_year,death_year,birth_text,death_text,is_historical')
        .eq('is_historical', true)
        .or(`name.ilike.${pattern},short_description.ilike.${pattern},legacy.ilike.${pattern},famous_for.ilike.${pattern},dynasty.ilike.${pattern},search_aliases.cs.{${aliasLiteral}},alternate_names.cs.{${aliasLiteral}}`)
        .limit(12),
      supabase
        .from('dynasties')
        .select('id,slug,name,period,founder,capital,region')
        .or(`name.ilike.${pattern},founder.ilike.${pattern},capital.ilike.${pattern}`)
        .limit(6),
      supabase
        .from('civilizations')
        .select('id,slug,name,period,description')
        .or(`name.ilike.${pattern},description.ilike.${pattern}`)
        .limit(5),
      supabase
        .from('eras')
        .select('id,slug,name,date_display,summary')
        .or(`name.ilike.${pattern},summary.ilike.${pattern}`)
        .limit(4),
      supabase
        .from('places')
        .select('id,slug,name,place_type,region,period,description')
        .or(`name.ilike.${pattern},region.ilike.${pattern},description.ilike.${pattern}`)
        .limit(6),
    ]);

    const firstError =
      eventsRes.error ??
      persRes.error ??
      dynRes.error ??
      civRes.error ??
      erasRes.error ??
      placesRes.error;

    if (firstError) {
      return { results: [], error: firstError.message };
    }

    const mapped: UnifiedSearchResult[] = [
      ...((eventsRes.data as Partial<EventRow>[]) ?? []).map((e) => ({
        id: e.id ?? '',
        slug: e.slug ?? e.id ?? '',
        title: e.title ?? '',
        subtitle: e.category ?? 'Historical Event',
        dateLabel: formatDateRange(e.year, e.end_year, {
          approximate: e.is_approximate ?? false,
          displayOverride: e.date_display,
        }),
        preview: e.summary ?? '',
        type: 'event' as const,
        route: `/events/${e.slug ?? e.id}`,
        score: scoreMatch(e.title ?? '', qLower),
      })),
      ...((persRes.data as Partial<PersonalitySummaryRow & { search_aliases?: string[] | null }>[]) ?? []).map((p) => {
        const aliases = [...(p.alternate_names ?? []), ...(p.search_aliases ?? [])];
        const dateLabel =
          p.birth_year || p.death_year
            ? formatDateRange(p.birth_year, p.death_year, { approximate: true })
            : p.era ?? p.historical_period ?? '';
        return {
          id: p.id ?? '',
          slug: p.slug ?? p.id ?? '',
          title: p.name ?? '',
          subtitle: p.title ?? p.role ?? p.historical_period ?? 'Historical Figure',
          dateLabel,
          preview: p.short_description ?? p.legacy ?? p.famous_for ?? '',
          type: 'personality' as const,
          route: `/people/${p.slug ?? p.id}`,
          score: scoreMatch(p.name ?? '', qLower, aliases),
        };
      }),
      ...((dynRes.data as Partial<DynastyRow>[]) ?? []).map((d) => ({
        id: d.id ?? '',
        slug: d.slug ?? d.id ?? '',
        title: d.name ?? '',
        subtitle: d.founder ? `Founder: ${d.founder}` : 'Dynasty / Kingdom',
        dateLabel: d.period ?? '',
        preview: d.capital ? `Capital: ${d.capital}` : d.region ?? '',
        type: 'dynasty' as const,
        route: `/dynasties/${d.slug ?? d.id}`,
        score: scoreMatch(d.name ?? '', qLower),
      })),
      ...((civRes.data as Partial<CivilizationRow>[]) ?? []).map((c) => ({
        id: c.id ?? '',
        slug: c.slug ?? c.id ?? '',
        title: c.name ?? '',
        subtitle: 'Civilization',
        dateLabel: c.period ?? '',
        preview: c.description ?? '',
        type: 'civilization' as const,
        route: `/explore?civilization=${c.id}`,
        score: scoreMatch(c.name ?? '', qLower),
      })),
      ...((erasRes.data as Partial<EraRow>[]) ?? []).map((era) => ({
        id: era.id ?? '',
        slug: era.slug ?? era.id ?? '',
        title: era.name ?? '',
        subtitle: 'Historical Era',
        dateLabel: era.date_display ?? '',
        preview: era.summary ?? '',
        type: 'era' as const,
        route: `/eras/${era.slug ?? era.id}`,
        score: scoreMatch(era.name ?? '', qLower),
      })),
      ...((placesRes.data as Partial<PlaceRow>[]) ?? []).map((pl) => ({
        id: pl.id ?? '',
        slug: pl.slug ?? pl.id ?? '',
        title: pl.name ?? '',
        subtitle: pl.region ?? 'Historical Place',
        dateLabel: pl.period ?? (pl.start_year ? formatYear(pl.start_year) : ''),
        preview: pl.description ?? '',
        type: 'place' as const,
        route: `/places?selected=${pl.slug ?? pl.id}`,
        score: scoreMatch(pl.name ?? '', qLower),
      })),
    ];

    return { results: dedupeSearchResults(mapped), error: null };
  } catch (err) {
    return {
      results: [],
      error: err instanceof Error ? err.message : 'Search request failed.',
    };
  }
}
