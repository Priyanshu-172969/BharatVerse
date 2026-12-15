import { useCallback, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured, supabaseConfigError } from './supabase';
import { formatDateRange, parsePeriodRange } from './dates';
import type {
  ArchiveStats,
  CollectionRow,
  CivilizationRow,
  DynastyRow,
  EraRow,
  EventRow,
  EvidenceSourceRow,
  PersonalityRow,
  PersonalitySummaryRow,
  PlaceRow,
  TimelineItem,
} from '../types/database';

export interface QueryState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

function useSupabaseQuery<T>(
  fetcher: () => Promise<{ data: T | null; error: string | null }>,
  deps: readonly unknown[],
): QueryState<T> {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({
    data: null,
    loading: true,
    error: null,
  });
  const [reloadToken, setReloadToken] = useState(0);

  const refetch = useCallback(() => {
    setReloadToken((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!isSupabaseConfigured) {
      setState({
        data: null,
        loading: false,
        error: supabaseConfigError ?? 'Supabase configuration is missing.',
      });
      return;
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));

    fetcher()
      .then(({ data, error }) => {
        if (cancelled) return;
        setState({ data, loading: false, error });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          data: null,
          loading: false,
          error: err instanceof Error ? err.message : 'An unexpected error occurred.',
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadToken]);

  return { ...state, refetch };
}

// ─── Explicit Column Projections ──────────────────────────────────────────────

const EVENT_SUMMARY_COLS =
  'id,slug,title,year,end_year,date_precision,date_display,is_approximate,category,event_type,civilization_id,era_id,dynasty_id,confidence,summary,reading_time_min,location,image_url,featured,status';

const PERSONALITY_SUMMARY_COLS =
  'id,slug,name,alternate_names,title,role,era,legacy,short_description,famous_for,historical_period,dynasty,occupation,categories,birth_year,death_year,birth_text,death_text,active_start_year,active_end_year,verified,featured,image_url,thumbnail_url';

// ─── Eras ─────────────────────────────────────────────────────────────────────

export function useEras() {
  return useSupabaseQuery<EraRow[]>(async () => {
    const { data, error } = await supabase
      .from('eras')
      .select('id,slug,name,start_year,end_year,date_display,is_approximate,summary,overview,display_order,status')
      .order('display_order', { ascending: true });
    if (error) return { data: null, error: error.message };
    return { data: (data as EraRow[]) ?? [], error: null };
  }, []);
}

export function useEra(slugOrId: string | undefined) {
  return useSupabaseQuery<EraRow>(async () => {
    if (!slugOrId) return { data: null, error: null };
    const { data, error } = await supabase
      .from('eras')
      .select('id,slug,name,start_year,end_year,date_display,is_approximate,summary,overview,display_order,status')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();
    if (error) return { data: null, error: error.message };
    return { data: (data as EraRow | null) ?? null, error: null };
  }, [slugOrId]);
}

// ─── Events ───────────────────────────────────────────────────────────────────

export function useEvents(options?: { featured?: boolean; category?: string; eraId?: string; civilizationId?: string }) {
  const featured = options?.featured;
  const category = options?.category;
  const eraId = options?.eraId;
  const civilizationId = options?.civilizationId;

  return useSupabaseQuery<EventRow[]>(async () => {
    let query = supabase
      .from('events')
      .select(EVENT_SUMMARY_COLS)
      .order('year', { ascending: true });
    if (featured) query = query.eq('featured', true);
    if (category) query = query.eq('category', category);
    if (eraId) query = query.eq('era_id', eraId);
    if (civilizationId) query = query.eq('civilization_id', civilizationId);

    const { data, error } = await query;
    if (error) return { data: null, error: error.message };
    return { data: (data as EventRow[]) ?? [], error: null };
  }, [featured, category, eraId, civilizationId]);
}

export function useEvent(slugOrId: string | undefined) {
  return useSupabaseQuery<EventRow>(async () => {
    if (!slugOrId) return { data: null, error: null };
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();
    if (error) return { data: null, error: error.message };
    return { data: (data as EventRow | null) ?? null, error: null };
  }, [slugOrId]);
}

export function useEventEvidence(eventId: string | undefined) {
  return useSupabaseQuery<EvidenceSourceRow[]>(async () => {
    if (!eventId) return { data: null, error: null };
    const { data, error } = await supabase
      .from('evidence_sources')
      .select('id,event_id,entity_type,entity_id,evidence_type,description,source_title,author_or_institution,publication_info,url,section_reference,editorial_note,confidence')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true });
    if (error) return { data: null, error: error.message };
    return { data: (data as EvidenceSourceRow[]) ?? [], error: null };
  }, [eventId]);
}

export interface EventRelations {
  personalities: PersonalitySummaryRow[];
  dynasties: DynastyRow[];
  places: PlaceRow[];
}

export function useEventRelations(eventId: string | undefined) {
  return useSupabaseQuery<EventRelations>(async () => {
    if (!eventId) return { data: { personalities: [], dynasties: [], places: [] }, error: null };
    const [epRes, edRes, eplRes] = await Promise.all([
      supabase.from('event_personalities').select('personality_id').eq('event_id', eventId),
      supabase.from('event_dynasties').select('dynasty_id').eq('event_id', eventId),
      supabase.from('event_places').select('place_id').eq('event_id', eventId),
    ]);

    const pIds = ((epRes.data as { personality_id: string }[] | null) ?? []).map((r) => r.personality_id);
    const dIds = ((edRes.data as { dynasty_id: string }[] | null) ?? []).map((r) => r.dynasty_id);
    const plIds = ((eplRes.data as { place_id: string }[] | null) ?? []).map((r) => r.place_id);

    const [pData, dData, plData] = await Promise.all([
      pIds.length > 0
        ? supabase.from('personalities').select(PERSONALITY_SUMMARY_COLS).in('id', pIds)
        : Promise.resolve({ data: [], error: null }),
      dIds.length > 0
        ? supabase.from('dynasties').select('id,slug,name,period,start_year,end_year,founder,capital,region,civilization_id,era_id,status').in('id', dIds)
        : Promise.resolve({ data: [], error: null }),
      plIds.length > 0
        ? supabase.from('places').select('id,slug,name,place_type,region,present_state,present_country,latitude,longitude,coordinates_verified,period,description,status').in('id', plIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    return {
      data: {
        personalities: (pData.data as PersonalitySummaryRow[]) ?? [],
        dynasties: (dData.data as DynastyRow[]) ?? [],
        places: (plData.data as PlaceRow[]) ?? [],
      },
      error: pData.error?.message ?? dData.error?.message ?? plData.error?.message ?? null,
    };
  }, [eventId]);
}

// ─── Civilizations ────────────────────────────────────────────────────────────

export function useCivilizations() {
  return useSupabaseQuery<CivilizationRow[]>(async () => {
    const { data, error } = await supabase
      .from('civilizations')
      .select('id,slug,name,period,start_year,end_year,date_precision,description,article_count,image_url,era_id,featured,status')
      .order('start_year', { ascending: true, nullsFirst: false });
    if (error) return { data: null, error: error.message };
    return { data: (data as CivilizationRow[]) ?? [], error: null };
  }, []);
}

// ─── Dynasties ────────────────────────────────────────────────────────────────

export function useDynasties(options?: { featured?: boolean; eraId?: string; civilizationId?: string }) {
  const featured = options?.featured;
  const eraId = options?.eraId;
  const civilizationId = options?.civilizationId;

  return useSupabaseQuery<DynastyRow[]>(async () => {
    let query = supabase
      .from('dynasties')
      .select('id,slug,name,period,start_year,end_year,date_precision,is_approximate,founder,capital,region,overview,notable_rulers,civilization_id,era_id,image_url,featured,status')
      .order('start_year', { ascending: true, nullsFirst: false })
      .order('name', { ascending: true });
    if (featured) query = query.eq('featured', true);
    if (eraId) query = query.eq('era_id', eraId);
    if (civilizationId) query = query.eq('civilization_id', civilizationId);

    const { data, error } = await query;
    if (error) return { data: null, error: error.message };
    return { data: (data as DynastyRow[]) ?? [], error: null };
  }, [featured, eraId, civilizationId]);
}

export function useDynasty(slugOrId: string | undefined) {
  return useSupabaseQuery<DynastyRow>(async () => {
    if (!slugOrId) return { data: null, error: null };
    const { data, error } = await supabase
      .from('dynasties')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();
    if (error) return { data: null, error: error.message };
    return { data: (data as DynastyRow | null) ?? null, error: null };
  }, [slugOrId]);
}

export function useDynastyRelations(dynasty: DynastyRow | null) {
  return useSupabaseQuery<{
    events: EventRow[];
    personalities: PersonalitySummaryRow[];
    places: PlaceRow[];
  }>(async () => {
    if (!dynasty) return { data: { events: [], personalities: [], places: [] }, error: null };

    const [evJoin, plJoin, directEvents, directPeople] = await Promise.all([
      supabase.from('event_dynasties').select('event_id').eq('dynasty_id', dynasty.id),
      supabase.from('dynasty_places').select('place_id').eq('dynasty_id', dynasty.id),
      supabase.from('events').select(EVENT_SUMMARY_COLS).eq('dynasty_id', dynasty.id).order('year', { ascending: true }),
      supabase
        .from('personalities')
        .select(PERSONALITY_SUMMARY_COLS)
        .or(`primary_dynasty_id.eq.${dynasty.id},dynasty.ilike.%${dynasty.name.replace(/ Dynasty| Empire| Kingdom/i, '')}%`)
        .order('birth_year', { ascending: true, nullsFirst: false })
        .limit(24),
    ]);

    const joinEventIds = ((evJoin.data as { event_id: string }[] | null) ?? []).map((r) => r.event_id);
    const plIds = ((plJoin.data as { place_id: string }[] | null) ?? []).map((r) => r.place_id);

    const [extraEventsRes, placesRes] = await Promise.all([
      joinEventIds.length > 0
        ? supabase.from('events').select(EVENT_SUMMARY_COLS).in('id', joinEventIds).order('year', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      plIds.length > 0
        ? supabase.from('places').select('*').in('id', plIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const mergedEventsMap = new Map<string, EventRow>();
    for (const ev of [...((directEvents.data as EventRow[]) ?? []), ...((extraEventsRes.data as EventRow[]) ?? [])]) {
      mergedEventsMap.set(ev.id, ev);
    }

    return {
      data: {
        events: [...mergedEventsMap.values()].sort((a, b) => a.year - b.year),
        personalities: (directPeople.data as PersonalitySummaryRow[]) ?? [],
        places: (placesRes.data as PlaceRow[]) ?? [],
      },
      error: directEvents.error?.message ?? directPeople.error?.message ?? null,
    };
  }, [dynasty?.id]);
}

// ─── Personalities (Server-Side Paginated Directory + Profile) ───────────────

export interface PersonalitiesDirectoryParams {
  page: number;
  pageSize: number;
  search?: string;
  period?: string;
  category?: string;
  dynasty?: string;
  sort?: 'featured' | 'name_asc' | 'chronological';
}

export interface PaginatedPersonalities {
  items: PersonalitySummaryRow[];
  total: number;
}

export function usePersonalitiesDirectory(params: PersonalitiesDirectoryParams) {
  const { page, pageSize, search, period, category, dynasty, sort = 'featured' } = params;

  return useSupabaseQuery<PaginatedPersonalities>(async () => {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from('personalities')
      .select(PERSONALITY_SUMMARY_COLS, { count: 'exact' })
      .or('short_description.not.is.null,legacy.not.is.null,famous_for.not.is.null,role.not.is.null');

    if (search && search.trim().length > 0) {
      const q = search.replace(/[%_\\,()]/g, ' ').trim();
      if (q.length > 0) {
        query = query.or(
          `name.ilike.%${q}%,short_description.ilike.%${q}%,famous_for.ilike.%${q}%,role.ilike.%${q}%,dynasty.ilike.%${q}%`,
        );
      }
    }

    if (period && period !== 'all') {
      query = query.ilike('historical_period', `%${period}%`);
    }

    if (category && category !== 'all') {
      query = query.contains('categories', [category]);
    }

    if (dynasty && dynasty !== 'all') {
      query = query.ilike('dynasty', `%${dynasty}%`);
    }

    if (sort === 'chronological') {
      query = query.order('birth_year', { ascending: true, nullsFirst: false }).order('name', { ascending: true });
    } else if (sort === 'name_asc') {
      query = query.order('name', { ascending: true });
    } else {
      query = query
        .order('featured', { ascending: false, nullsFirst: false })
        .order('short_description', { ascending: false, nullsFirst: false })
        .order('name', { ascending: true });
    }

    query = query.range(from, to);

    const { data, count, error } = await query;
    if (error) return { data: null, error: error.message };
    return {
      data: {
        items: (data as PersonalitySummaryRow[]) ?? [],
        total: count ?? 0,
      },
      error: null,
    };
  }, [page, pageSize, search, period, category, dynasty, sort]);
}

export function useFeaturedPersonalities(limit = 8) {
  return useSupabaseQuery<PersonalitySummaryRow[]>(async () => {
    const { data, error } = await supabase
      .from('personalities')
      .select(PERSONALITY_SUMMARY_COLS)
      .eq('featured', true)
      .not('short_description', 'is', null)
      .order('birth_year', { ascending: true, nullsFirst: false })
      .limit(limit);
    if (error) return { data: null, error: error.message };
    return { data: (data as PersonalitySummaryRow[]) ?? [], error: null };
  }, [limit]);
}

export function usePersonality(slugOrId: string | undefined) {
  return useSupabaseQuery<{
    personality: PersonalityRow | null;
    redirectedSlug?: string | null;
    relatedEvents: EventRow[];
    connectedPeople: PersonalitySummaryRow[];
  }>(async () => {
    if (!slugOrId) {
      return { data: { personality: null, relatedEvents: [], connectedPeople: [] }, error: null };
    }

    // Check direct slug or id match
    let { data: person, error } = await supabase
      .from('personalities')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();

    if (error) return { data: null, error: error.message };

    // If not found directly, check personality_redirect_map for reconciled old IDs
    let redirectedSlug: string | null = null;
    if (!person) {
      const { data: redir } = await supabase
        .from('personality_redirect_map')
        .select('canonical_id')
        .eq('old_id', slugOrId)
        .maybeSingle();

      const canonicalId = (redir as { canonical_id: string } | null)?.canonical_id;
      if (canonicalId && canonicalId !== slugOrId) {
        const res = await supabase.from('personalities').select('*').eq('id', canonicalId).maybeSingle();
        person = res.data;
        error = res.error;
        redirectedSlug = (person as PersonalityRow | null)?.slug ?? canonicalId;
      }
    }

    if (error) return { data: null, error: error.message };
    if (!person) {
      return { data: { personality: null, relatedEvents: [], connectedPeople: [] }, error: null };
    }

    const typedPerson = person as PersonalityRow;

    // Fetch related events via join table + related_events array
    const { data: epLinks } = await supabase
      .from('event_personalities')
      .select('event_id')
      .eq('personality_id', typedPerson.id);

    const eventIds = new Set<string>([
      ...(((epLinks as { event_id: string }[] | null) ?? []).map((r) => r.event_id)),
      ...(typedPerson.related_events ?? []),
    ]);

    const relatedNames = new Set<string>([
      ...(typedPerson.related_people ?? []),
      ...(typedPerson.teacher ?? []),
      ...(typedPerson.students ?? []),
      ...(typedPerson.contemporaries ?? []),
      ...(typedPerson.predecessor ? [typedPerson.predecessor] : []),
      ...(typedPerson.successor ? [typedPerson.successor] : []),
    ]);

    const [eventsRes, peopleRes] = await Promise.all([
      eventIds.size > 0
        ? supabase.from('events').select(EVENT_SUMMARY_COLS).in('id', [...eventIds]).order('year', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      relatedNames.size > 0
        ? supabase
            .from('personalities')
            .select(PERSONALITY_SUMMARY_COLS)
            .in('name', [...relatedNames].slice(0, 15))
        : Promise.resolve({ data: [], error: null }),
    ]);

    return {
      data: {
        personality: typedPerson,
        redirectedSlug,
        relatedEvents: (eventsRes.data as EventRow[]) ?? [],
        connectedPeople: (peopleRes.data as PersonalitySummaryRow[]) ?? [],
      },
      error: null,
    };
  }, [slugOrId]);
}

// ─── Historical Places ────────────────────────────────────────────────────────

export function usePlaces(options?: { placeType?: string; eraId?: string }) {
  const placeType = options?.placeType;
  const eraId = options?.eraId;

  return useSupabaseQuery<PlaceRow[]>(async () => {
    let query = supabase
      .from('places')
      .select('*')
      .order('start_year', { ascending: true, nullsFirst: false })
      .order('name', { ascending: true });
    if (placeType && placeType !== 'all') query = query.eq('place_type', placeType);
    if (eraId && eraId !== 'all') query = query.eq('era_id', eraId);
    const { data, error } = await query;
    if (error) return { data: null, error: error.message };
    return { data: (data as PlaceRow[]) ?? [], error: null };
  }, [placeType, eraId]);
}

// ─── Collections ──────────────────────────────────────────────────────────────

export function useCollections() {
  return useSupabaseQuery<CollectionRow[]>(async () => {
    const { data, error } = await supabase
      .from('collections')
      .select('*')
      .order('featured', { ascending: false })
      .order('created_at', { ascending: true });
    if (error) return { data: null, error: error.message };
    return { data: (data as CollectionRow[]) ?? [], error: null };
  }, []);
}

export function useCollection(slugOrId: string | undefined) {
  return useSupabaseQuery<{ collection: CollectionRow | null; events: EventRow[] }>(async () => {
    if (!slugOrId) return { data: { collection: null, events: [] }, error: null };
    const { data: col, error } = await supabase
      .from('collections')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();
    if (error) return { data: null, error: error.message };
    const typedCol = col as CollectionRow | null;
    if (!typedCol) return { data: { collection: null, events: [] }, error: null };

    const ids = typedCol.event_ids ?? [];
    if (ids.length === 0) return { data: { collection: typedCol, events: [] }, error: null };

    const { data: evData, error: evErr } = await supabase
      .from('events')
      .select(EVENT_SUMMARY_COLS)
      .in('id', ids);
    if (evErr) return { data: null, error: evErr.message };

    const byId = new Map<string, EventRow>(((evData as EventRow[]) ?? []).map((e) => [e.id, e]));
    const ordered = ids.map((id) => byId.get(id)).filter((e): e is EventRow => e !== undefined);
    return { data: { collection: typedCol, events: ordered }, error: null };
  }, [slugOrId]);
}

// ─── Timeline Unified Data Hook ───────────────────────────────────────────────

export function useTimelineEntities() {
  return useSupabaseQuery<{
    items: TimelineItem[];
    eras: EraRow[];
    dynasties: DynastyRow[];
    civilizations: CivilizationRow[];
  }>(async () => {
    const [eventsRes, peopleRes, dynastiesRes, erasRes, civsRes] = await Promise.all([
      supabase.from('events').select(EVENT_SUMMARY_COLS).order('year', { ascending: true }),
      supabase
        .from('personalities')
        .select(PERSONALITY_SUMMARY_COLS)
        .or('birth_year.not.is.null,active_start_year.not.is.null')
        .not('short_description', 'is', null)
        .order('birth_year', { ascending: true, nullsFirst: false })
        .limit(200),
      supabase
        .from('dynasties')
        .select('id,slug,name,period,start_year,end_year,is_approximate,founder,capital,region,civilization_id,era_id,featured,status')
        .order('start_year', { ascending: true, nullsFirst: false }),
      supabase.from('eras').select('*').order('display_order', { ascending: true }),
      supabase.from('civilizations').select('*').order('start_year', { ascending: true, nullsFirst: false }),
    ]);

    const firstErr =
      eventsRes.error ?? peopleRes.error ?? dynastiesRes.error ?? erasRes.error ?? civsRes.error;
    if (firstErr) return { data: null, error: firstErr.message };

    const events = (eventsRes.data as EventRow[]) ?? [];
    const people = (peopleRes.data as PersonalitySummaryRow[]) ?? [];
    const dynasties = (dynastiesRes.data as DynastyRow[]) ?? [];
    const eras = (erasRes.data as EraRow[]) ?? [];
    const civilizations = (civsRes.data as CivilizationRow[]) ?? [];

    const items: TimelineItem[] = [];

    for (const ev of events) {
      if (!ev.year || ev.year === 0) continue;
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

    for (const p of people) {
      const start = p.birth_year ?? p.active_start_year;
      if (!start || start === 0) continue;
      const end = p.death_year ?? p.active_end_year ?? null;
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
        dateLabel: formatDateRange(start, end, { approximate: true }),
        category: (p.categories?.[0] ?? 'personality').toLowerCase(),
        eraId: null,
        civilizationId: null,
        dynastyId: null,
        route: `/people/${p.slug ?? p.id}`,
      });
    }

    for (const d of dynasties) {
      const parsed = d.start_year ? { startYear: d.start_year, endYear: d.end_year, approximate: d.is_approximate ?? false } : parsePeriodRange(d.period);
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
        category: 'dynasty',
        eraId: d.era_id,
        civilizationId: d.civilization_id,
        dynastyId: d.id,
        route: `/dynasties/${d.slug ?? d.id}`,
      });
    }

    items.sort((a, b) => a.startYear - b.startYear);

    return {
      data: { items, eras, dynasties, civilizations },
      error: null,
    };
  }, []);
}

// ─── Real Archive Statistics ──────────────────────────────────────────────────

export function useStats() {
  return useSupabaseQuery<ArchiveStats>(async () => {
    const [eventsRes, persRes, dynRes, civRes, placesRes, erasRes] = await Promise.all([
      supabase.from('events').select('id', { count: 'exact', head: true }),
      supabase.from('personalities').select('id', { count: 'exact', head: true }),
      supabase.from('dynasties').select('id', { count: 'exact', head: true }),
      supabase.from('civilizations').select('id', { count: 'exact', head: true }),
      supabase.from('places').select('id', { count: 'exact', head: true }),
      supabase.from('eras').select('id', { count: 'exact', head: true }),
    ]);

    const firstError =
      eventsRes.error ??
      persRes.error ??
      dynRes.error ??
      civRes.error ??
      placesRes.error ??
      erasRes.error;

    if (firstError) {
      return { data: null, error: firstError.message };
    }

    return {
      data: {
        events: eventsRes.count ?? 0,
        personalities: persRes.count ?? 0,
        dynasties: dynRes.count ?? 0,
        civilizations: civRes.count ?? 0,
        places: placesRes.count ?? 0,
        eras: erasRes.count ?? 0,
      },
      error: null,
    };
  }, []);
}
