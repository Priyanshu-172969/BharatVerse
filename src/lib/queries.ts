import { useCallback, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured, supabaseConfigError } from './supabase';
import {
  buildTimelineItems,
  fetchAllPaginatedPersonalities,
  getPersonalitiesDirectoryDeps,
  orderByIdList,
  type ChronologyFilter,
  type PersonalitiesDirectoryParams,
} from './queryHelpers';

export { getPersonalitiesDirectoryDeps, type ChronologyFilter, type PersonalitiesDirectoryParams };
import { expandCategoryFilterValues } from './categoryTaxonomy';
import type {
  ArchiveStats,
  CollectionRow,
  CivilizationRow,
  DynastyRow,
  EraRow,
  EventRow,
  EvidenceSourceRow,
  PersonalityDynastyRow,
  PersonalityRelationshipRow,
  PersonalityRow,
  PersonalitySummaryRow,
  PlaceRow,
  TimelineItem,
} from '../types/database';

export { buildTimelineItems, fetchAllPaginatedPersonalities, orderByIdList };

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
  'id,slug,name,alternate_names,title,role,era,era_id,primary_dynasty_id,region,is_historical,legacy,short_description,famous_for,historical_period,dynasty,occupation,categories,birth_year,death_year,birth_text,death_text,century,date_precision,active_start_year,active_end_year,verified,featured,image_url,thumbnail_url';

const PERSONALITY_DETAIL_COLS =
  'id,slug,name,alternate_names,search_aliases,title,gender,role,era,era_id,primary_dynasty_id,civilization_id,civilization,historical_period,dynasty,kingdom,religion,occupation,categories,birth_year,death_year,birth_text,death_text,active_start_year,active_end_year,century,date_precision,birth_approximate,death_approximate,birthplace,death_place,region,present_state,present_country,short_description,famous_for,biography,achievements,notable_works,notable_titles,father,mother,spouse,children,teacher,students,predecessor,successor,contemporaries,related_people,related_events,related_places,related_books,related_monuments,related_dynasties,related_kingdoms,wikipedia_url,britannica_url,official_sources,references,citations,meta_description,verified,featured,is_historical,confidence,source_count,image_url,thumbnail_url,status';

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

export function useEraPersonalities(eraId: string | undefined, limit = 18) {
  return useSupabaseQuery<PersonalitySummaryRow[]>(async () => {
    if (!eraId) return { data: [], error: null };
    const { data, error } = await supabase
      .from('personalities')
      .select(PERSONALITY_SUMMARY_COLS)
      .eq('era_id', eraId)
      .eq('is_historical', true)
      .order('featured', { ascending: false, nullsFirst: false })
      .order('birth_year', { ascending: true, nullsFirst: false })
      .order('name', { ascending: true })
      .limit(limit);
    if (error) return { data: null, error: error.message };
    return { data: (data as PersonalitySummaryRow[]) ?? [], error: null };
  }, [eraId, limit]);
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
      .order('year', { ascending: true, nullsFirst: false });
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

    const joinError = epRes.error ?? edRes.error ?? eplRes.error;
    if (joinError) {
      return { data: null, error: joinError.message };
    }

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

    const entityErr = pData.error ?? dData.error ?? plData.error;
    if (entityErr) {
      return { data: null, error: entityErr.message };
    }

    return {
      data: {
        personalities: (pData.data as PersonalitySummaryRow[]) ?? [],
        dynasties: (dData.data as DynastyRow[]) ?? [],
        places: (plData.data as PlaceRow[]) ?? [],
      },
      error: null,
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

    const strippedDynName = dynasty.name.replace(/ Dynasty| Empire| Kingdom/i, '').replace(/[%_\\,()]/g, ' ').trim();

    const [evJoin, plJoin, pdJoin, directEvents, directPeople] = await Promise.all([
      supabase.from('event_dynasties').select('event_id').eq('dynasty_id', dynasty.id),
      supabase.from('dynasty_places').select('place_id').eq('dynasty_id', dynasty.id),
      supabase.from('personality_dynasties').select('personality_id').eq('dynasty_id', dynasty.id),
      supabase.from('events').select(EVENT_SUMMARY_COLS).eq('dynasty_id', dynasty.id).order('year', { ascending: true, nullsFirst: false }),
      supabase
        .from('personalities')
        .select(PERSONALITY_SUMMARY_COLS)
        .eq('is_historical', true)
        .or(`primary_dynasty_id.eq.${dynasty.id}${strippedDynName ? `,dynasty.ilike.%${strippedDynName}%` : ''}`)
        .order('birth_year', { ascending: true, nullsFirst: false })
        .limit(100),
    ]);

    const firstJoinErr =
      evJoin.error ?? plJoin.error ?? pdJoin.error ?? directEvents.error ?? directPeople.error;
    if (firstJoinErr) {
      return { data: null, error: firstJoinErr.message };
    }

    const joinEventIds = ((evJoin.data as { event_id: string }[] | null) ?? []).map((r) => r.event_id);
    const plIds = ((plJoin.data as { place_id: string }[] | null) ?? []).map((r) => r.place_id);
    const pdIds = ((pdJoin.data as { personality_id: string }[] | null) ?? []).map((r) => r.personality_id);

    const [extraEventsRes, joinPeopleRes, placesRes] = await Promise.all([
      joinEventIds.length > 0
        ? supabase.from('events').select(EVENT_SUMMARY_COLS).in('id', joinEventIds).order('year', { ascending: true, nullsFirst: false })
        : Promise.resolve({ data: [], error: null }),
      pdIds.length > 0
        ? supabase
            .from('personalities')
            .select(PERSONALITY_SUMMARY_COLS)
            .in('id', pdIds)
            .order('birth_year', { ascending: true, nullsFirst: false })
        : Promise.resolve({ data: [], error: null }),
      plIds.length > 0
        ? supabase.from('places').select('*').in('id', plIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const secondErr = extraEventsRes.error ?? joinPeopleRes.error ?? placesRes.error;
    if (secondErr) {
      return { data: null, error: secondErr.message };
    }

    const mergedEventsMap = new Map<string, EventRow>();
    for (const ev of [...((directEvents.data as EventRow[]) ?? []), ...((extraEventsRes.data as EventRow[]) ?? [])]) {
      mergedEventsMap.set(ev.id, ev);
    }

    const mergedPeopleMap = new Map<string, PersonalitySummaryRow>();
    for (const p of [...((joinPeopleRes.data as PersonalitySummaryRow[]) ?? []), ...((directPeople.data as PersonalitySummaryRow[]) ?? [])]) {
      mergedPeopleMap.set(p.id, p);
    }

    return {
      data: {
        events: [...mergedEventsMap.values()].sort((a, b) => (a.year ?? 99999) - (b.year ?? 99999)),
        personalities: [...mergedPeopleMap.values()].sort(
          (a, b) => (a.birth_year ?? a.active_start_year ?? 99999) - (b.birth_year ?? b.active_start_year ?? 99999),
        ),
        places: (placesRes.data as PlaceRow[]) ?? [],
      },
      error: null,
    };
  }, [dynasty?.id]);
}

// ─── Personalities (Server-Side Paginated Directory + Profile) ───────────────

export interface PaginatedPersonalities {
  items: PersonalitySummaryRow[];
  total: number;
}

export function usePersonalitiesDirectory(params: PersonalitiesDirectoryParams) {
  const {
    page,
    pageSize,
    search,
    period,
    eraId,
    category,
    dynasty,
    chronology = 'all',
    sort = 'featured',
  } = params;

  return useSupabaseQuery<PaginatedPersonalities>(async () => {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from('personalities')
      .select(PERSONALITY_SUMMARY_COLS, { count: 'exact' })
      .eq('is_historical', true);

    if (search && search.trim().length > 0) {
      const q = search.replace(/[%_\\,()]/g, ' ').trim();
      if (q.length > 0) {
        const aliasLiteral = `"${q.replace(/"/g, '')}"`;
        query = query.or(
          `name.ilike.%${q}%,short_description.ilike.%${q}%,famous_for.ilike.%${q}%,role.ilike.%${q}%,dynasty.ilike.%${q}%,search_aliases.cs.{${aliasLiteral}},alternate_names.cs.{${aliasLiteral}}`,
        );
      }
    }

    if (eraId && eraId !== 'all') {
      query = query.eq('era_id', eraId);
    }

    if (period && period !== 'all') {
      query = query.ilike('historical_period', `%${period}%`);
    }

    if (category && category !== 'all') {
      const expandedCategories = expandCategoryFilterValues(category);
      if (expandedCategories.length > 0) {
        query = query.overlaps('categories', expandedCategories);
      }
    }

    if (dynasty && dynasty !== 'all') {
      query = query.ilike('dynasty', `%${dynasty}%`);
    }

    if (chronology === 'undated') {
      query = query
        .is('birth_year', null)
        .is('death_year', null)
        .is('active_start_year', null)
        .is('active_end_year', null);
    } else if (chronology === 'dated') {
      query = query.or(
        'birth_year.not.is.null,death_year.not.is.null,active_start_year.not.is.null,active_end_year.not.is.null',
      );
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
  }, getPersonalitiesDirectoryDeps(params));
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

export interface PersonalityProfileData {
  personality: PersonalityRow | null;
  redirectedSlug?: string | null;
  relatedEvents: EventRow[];
  connectedPeople: PersonalitySummaryRow[];
  linkedDynasties: Array<DynastyRow & { relationRole?: string | null }>;
  structuredRelationships: Array<{
    relationshipType: PersonalityRelationshipRow['relationship_type'];
    notes: string | null;
    direction: 'outgoing' | 'incoming';
    person: PersonalitySummaryRow;
  }>;
  evidenceSources: EvidenceSourceRow[];
}

export function usePersonality(slugOrId: string | undefined) {
  return useSupabaseQuery<PersonalityProfileData>(async () => {
    const empty: PersonalityProfileData = {
      personality: null,
      relatedEvents: [],
      connectedPeople: [],
      linkedDynasties: [],
      structuredRelationships: [],
      evidenceSources: [],
    };
    if (!slugOrId) {
      return { data: empty, error: null };
    }

    // Check direct slug or id match
    let { data: person, error } = await supabase
      .from('personalities')
      .select(PERSONALITY_DETAIL_COLS)
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();

    if (error) return { data: null, error: error.message };

    // If not found directly, check personality_redirect_map for reconciled old IDs
    let redirectedSlug: string | null = null;
    if (!person) {
      const { data: redir, error: redirError } = await supabase
        .from('personality_redirect_map')
        .select('canonical_id')
        .eq('old_id', slugOrId)
        .maybeSingle();

      if (redirError) return { data: null, error: redirError.message };

      const canonicalId = (redir as { canonical_id: string } | null)?.canonical_id;
      if (canonicalId && canonicalId !== slugOrId) {
        const res = await supabase.from('personalities').select(PERSONALITY_DETAIL_COLS).eq('id', canonicalId).maybeSingle();
        person = res.data;
        error = res.error;
        redirectedSlug = (person as PersonalityRow | null)?.slug ?? canonicalId;
      }
    }

    if (error) return { data: null, error: error.message };
    if (!person) {
      return { data: empty, error: null };
    }

    const typedPerson = person as PersonalityRow;

    const [epLinksRes, pdLinksRes, relLinksRes, evidRes] = await Promise.all([
      supabase.from('event_personalities').select('event_id').eq('personality_id', typedPerson.id),
      supabase.from('personality_dynasties').select('personality_id,dynasty_id,role').eq('personality_id', typedPerson.id),
      supabase
        .from('personality_relationships')
        .select('source_id,target_id,relationship_type,notes')
        .or(`source_id.eq.${typedPerson.id},target_id.eq.${typedPerson.id}`),
      supabase
        .from('evidence_sources')
        .select('id,event_id,entity_type,entity_id,evidence_type,description,source_title,author_or_institution,publication_info,url,section_reference,editorial_note,confidence')
        .or(`personality_id.eq.${typedPerson.id},and(entity_type.eq.personality,entity_id.eq.${typedPerson.id})`)
        .order('created_at', { ascending: true }),
    ]);

    const relJoinError = epLinksRes.error ?? pdLinksRes.error ?? relLinksRes.error ?? evidRes.error;
    if (relJoinError) {
      return { data: null, error: relJoinError.message };
    }

    const eventIds = new Set<string>([
      ...(((epLinksRes.data as { event_id: string }[] | null) ?? []).map((r) => r.event_id)),
      ...(typedPerson.related_events ?? []),
    ]);

    const pdLinks = (pdLinksRes.data as PersonalityDynastyRow[] | null) ?? [];
    const dynastyRoleMap = new Map<string, string | null>(pdLinks.map((d) => [d.dynasty_id, d.role]));
    if (typedPerson.primary_dynasty_id && !dynastyRoleMap.has(typedPerson.primary_dynasty_id)) {
      dynastyRoleMap.set(typedPerson.primary_dynasty_id, 'ruler');
    }
    const dynastyIds = [...dynastyRoleMap.keys()];

    const rawRelLinks = (relLinksRes.data as PersonalityRelationshipRow[] | null) ?? [];
    const structuredPersonIds = new Set<string>();
    for (const r of rawRelLinks) {
      if (r.source_id !== typedPerson.id) structuredPersonIds.add(r.source_id);
      if (r.target_id !== typedPerson.id) structuredPersonIds.add(r.target_id);
    }

    const relatedNames = new Set<string>([
      ...(typedPerson.related_people ?? []),
      ...(typedPerson.teacher ?? []),
      ...(typedPerson.students ?? []),
      ...(typedPerson.contemporaries ?? []),
      ...(typedPerson.predecessor ? [typedPerson.predecessor] : []),
      ...(typedPerson.successor ? [typedPerson.successor] : []),
    ]);
    relatedNames.delete(typedPerson.name);

    const [eventsRes, dynastiesRes, relPeopleByIdRes, relPeopleByNameRes] = await Promise.all([
      eventIds.size > 0
        ? supabase.from('events').select(EVENT_SUMMARY_COLS).in('id', [...eventIds]).order('year', { ascending: true, nullsFirst: false })
        : Promise.resolve({ data: [], error: null }),
      dynastyIds.length > 0
        ? supabase.from('dynasties').select('id,slug,name,period,start_year,end_year,date_precision,is_approximate,founder,capital,region,overview,notable_rulers,civilization_id,era_id,image_url,featured,status').in('id', dynastyIds)
        : Promise.resolve({ data: [], error: null }),
      structuredPersonIds.size > 0
        ? supabase.from('personalities').select(PERSONALITY_SUMMARY_COLS).in('id', [...structuredPersonIds])
        : Promise.resolve({ data: [], error: null }),
      relatedNames.size > 0
        ? supabase
            .from('personalities')
            .select(PERSONALITY_SUMMARY_COLS)
            .in('name', [...relatedNames].slice(0, 20))
        : Promise.resolve({ data: [], error: null }),
    ]);

    const entityFetchError =
      eventsRes.error ?? dynastiesRes.error ?? relPeopleByIdRes.error ?? relPeopleByNameRes.error;
    if (entityFetchError) {
      return { data: null, error: entityFetchError.message };
    }

    const byPersonId = new Map<string, PersonalitySummaryRow>();
    for (const p of [
      ...((relPeopleByIdRes.data as PersonalitySummaryRow[]) ?? []),
      ...((relPeopleByNameRes.data as PersonalitySummaryRow[]) ?? []),
    ]) {
      if (p.id !== typedPerson.id) {
        byPersonId.set(p.id, p);
      }
    }

    const structuredRelationships: PersonalityProfileData['structuredRelationships'] = [];
    for (const rel of rawRelLinks) {
      const outgoing = rel.source_id === typedPerson.id;
      const peerId = outgoing ? rel.target_id : rel.source_id;
      const peer = byPersonId.get(peerId);
      if (peer) {
        structuredRelationships.push({
          relationshipType: rel.relationship_type,
          notes: rel.notes,
          direction: outgoing ? 'outgoing' : 'incoming',
          person: peer,
        });
      }
    }

    const linkedDynasties = ((dynastiesRes.data as DynastyRow[]) ?? []).map((d) => ({
      ...d,
      relationRole: dynastyRoleMap.get(d.id) ?? null,
    }));

    return {
      data: {
        personality: typedPerson,
        redirectedSlug,
        relatedEvents: (eventsRes.data as EventRow[]) ?? [],
        connectedPeople: [...byPersonId.values()],
        linkedDynasties,
        structuredRelationships,
        evidenceSources: (evidRes.data as EvidenceSourceRow[]) ?? [],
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

export interface CollectionDetailData {
  collection: CollectionRow | null;
  events: EventRow[];
  personalities: PersonalitySummaryRow[];
  dynasties: DynastyRow[];
}

export function useCollection(slugOrId: string | undefined) {
  return useSupabaseQuery<CollectionDetailData>(async () => {
    const empty: CollectionDetailData = { collection: null, events: [], personalities: [], dynasties: [] };
    if (!slugOrId) return { data: empty, error: null };

    const { data: col, error } = await supabase
      .from('collections')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();
    if (error) return { data: null, error: error.message };
    const typedCol = col as CollectionRow | null;
    if (!typedCol) return { data: empty, error: null };

    const evIds = typedCol.event_ids ?? [];
    const persIds = typedCol.personality_ids ?? [];
    const dynIds = typedCol.dynasty_ids ?? [];

    const [evRes, persRes, dynRes] = await Promise.all([
      evIds.length > 0
        ? supabase.from('events').select(EVENT_SUMMARY_COLS).in('id', evIds)
        : Promise.resolve({ data: [], error: null }),
      persIds.length > 0
        ? supabase.from('personalities').select(PERSONALITY_SUMMARY_COLS).in('id', persIds)
        : Promise.resolve({ data: [], error: null }),
      dynIds.length > 0
        ? supabase.from('dynasties').select('id,slug,name,period,start_year,end_year,date_precision,is_approximate,founder,capital,region,overview,notable_rulers,civilization_id,era_id,image_url,featured,status').in('id', dynIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const entityErr = evRes.error ?? persRes.error ?? dynRes.error;
    if (entityErr) return { data: null, error: entityErr.message };

    return {
      data: {
        collection: typedCol,
        events: orderByIdList(evIds, (evRes.data as EventRow[]) ?? []),
        personalities: orderByIdList(persIds, (persRes.data as PersonalitySummaryRow[]) ?? []),
        dynasties: orderByIdList(dynIds, (dynRes.data as DynastyRow[]) ?? []),
      },
      error: null,
    };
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
    const [eventsRes, peoplePaginated, dynastiesRes, erasRes, civsRes] = await Promise.all([
      supabase.from('events').select(EVENT_SUMMARY_COLS).order('year', { ascending: true, nullsFirst: false }),
      fetchAllPaginatedPersonalities(async (from, to) => {
        const res = await supabase
          .from('personalities')
          .select(PERSONALITY_SUMMARY_COLS)
          .eq('is_historical', true)
          .or('birth_year.not.is.null,death_year.not.is.null,active_start_year.not.is.null,active_end_year.not.is.null')
          .order('birth_year', { ascending: true, nullsFirst: false })
          .order('id', { ascending: true })
          .range(from, to);
        return { data: res.data as PersonalitySummaryRow[] | null, error: res.error };
      }),
      supabase
        .from('dynasties')
        .select('id,slug,name,period,start_year,end_year,is_approximate,founder,capital,region,civilization_id,era_id,featured,status')
        .order('start_year', { ascending: true, nullsFirst: false }),
      supabase.from('eras').select('*').order('display_order', { ascending: true }),
      supabase.from('civilizations').select('*').order('start_year', { ascending: true, nullsFirst: false }),
    ]);

    const firstErr =
      eventsRes.error?.message ??
      peoplePaginated.error ??
      dynastiesRes.error?.message ??
      erasRes.error?.message ??
      civsRes.error?.message ??
      null;
    if (firstErr) return { data: null, error: firstErr };

    const events = (eventsRes.data as EventRow[]) ?? [];
    const people = peoplePaginated.data ?? [];
    const dynasties = (dynastiesRes.data as DynastyRow[]) ?? [];
    const eras = (erasRes.data as EraRow[]) ?? [];
    const civilizations = (civsRes.data as CivilizationRow[]) ?? [];

    const items = buildTimelineItems({ events, people, dynasties });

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
      supabase.from('personalities').select('id', { count: 'exact', head: true }).eq('is_historical', true),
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
