-- =============================================================================
-- BharatVerse Live Database Audit Script (Read-Only)
-- Aligns directly with the shared application publication eligibility gates:
--   status = 'published' AND is_historical IS DISTINCT FROM FALSE
--   AND needs_review = FALSE AND identity_reviewed = TRUE
--   AND evidence_reviewed = TRUE AND editorial_approved = TRUE
--   AND meaningful biography AND traceable pinpoint locator citation
-- Execute via psql / Supabase SQL Editor without modifying data.
-- =============================================================================

-- 1. Personality inventory & progression counts
SELECT
  count(*)                                                                     AS total_raw_personality_rows,
  count(*) FILTER (WHERE status = 'draft')                                     AS total_draft_rows,
  count(*) FILTER (WHERE status = 'archived')                                  AS total_archived_rows,
  count(*) FILTER (WHERE status = 'published')                                 AS total_published_rows,
  count(*) FILTER (WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE)
                                                                               AS published_historical_rows,
  count(*) FILTER (WHERE identity_reviewed = TRUE)                             AS total_identity_reviewed,
  count(*) FILTER (WHERE evidence_reviewed = TRUE)                             AS total_evidence_reviewed,
  count(*) FILTER (WHERE editorial_approved = TRUE)                            AS total_editorial_approved,
  count(*) FILTER (
    WHERE status = 'published'
      AND is_historical IS DISTINCT FROM FALSE
      AND confidence IS DISTINCT FROM 'legendary'
      AND needs_review = FALSE
      AND identity_reviewed = TRUE
      AND evidence_reviewed = TRUE
      AND editorial_approved = TRUE
      AND biography IS NOT NULL AND length(trim(biography)) >= 80
      AND trim(lower(biography)) <> coalesce(trim(lower(short_description)), '')
      AND short_description IS NOT NULL AND length(trim(short_description)) >= 25
      AND famous_for IS NOT NULL AND length(trim(famous_for)) >= 5
      AND EXISTS (
        SELECT 1 FROM evidence_sources es
        LEFT JOIN source_catalog sc ON sc.id = es.catalog_id
        WHERE (es.personality_id = personalities.id OR (es.entity_type = 'personality' AND es.entity_id = personalities.id))
          AND es.description IS NOT NULL
          AND length(trim(es.description)) >= 28
          AND es.description !~* '^(Biographical and historical record of|Documented in .+ reference corpus|Documented in historical scholarship\.?|Documented in Epigraphia Indica corpus|See\s+standard\b)'
          AND es.description !~* '(\m(p|pp|ch|chap|vol|vols|pt|sec|no|folio|ms)\.\s*(\?+|tbd|n/?a|0+(?:\s*[–\-]\s*0+)?\M|xx\?|placeholder)|\?\?\?)'
          AND (
            es.description ~* '(?:pp?|ch|chap|vol|vols|pt|sec|no|art|para|fol|folio|ms|plate)\.\s*(?:[IVXLCDM]+\M|\d+)'
            OR es.description ~* '\m(?:chapter|volume|part|section|book|canto|kanda|mandala|parva|adhyaya|sutra|verse|edict|pillar|rock|copper[- ]?plate|inscription|grant|charter|sanad|farman|folio|catalogue|gazetteer|file|series|box|dossier|bundle)\s+(?:No\.?\s*)?(?:[IVXLCDM]+\M|[A-Za-z0-9./-]*\d+)'
            OR es.description ~* '\m(?:EI|CII|SII|ASIR|EC|HCIP)\s+(?:Vol\.?\s*)?(?:[IVXLCDM]+|\d+)\M'
            OR es.description ~* '\m(?:Major|Minor)\s+(?:Rock|Pillar)\s+Edict\s+[IVXLCDM\d]+\M'
            OR es.description ~* 'entry/topic on\s+[^:]{2,}:'
            OR es.description ~* '\m\d+\s+vols?\.'
            OR es.description ~ '[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Inscription|Prashasti|Prasasti|Copper[- ]?Plate)'
          )
          AND (
            (sc.url IS NOT NULL AND sc.url ~* '^https?://')
            OR (sc.publication_info IS NOT NULL AND length(trim(sc.publication_info)) >= 20 AND sc.author_or_institution IS NOT NULL)
            OR (es.url IS NOT NULL AND es.url ~* '^https?://')
          )
      )
  )                                                                            AS published_evidence_qualified_rows,
  count(*) FILTER (WHERE is_historical = FALSE)                                AS non_historical_legendary_rows
FROM personalities;

-- 2. Gate failure diagnostics across published rows (must all equal 0)
SELECT
  count(*) FILTER (WHERE identity_reviewed = FALSE)                            AS published_failing_identity_approval,
  count(*) FILTER (WHERE evidence_reviewed = FALSE)                            AS published_failing_evidence_approval,
  count(*) FILTER (WHERE editorial_approved = FALSE)                           AS published_failing_editorial_approval,
  count(*) FILTER (WHERE needs_review = TRUE)                                  AS published_failing_needs_review,
  count(*) FILTER (WHERE biography IS NULL OR length(trim(biography)) < 80
                      OR trim(lower(biography)) = coalesce(trim(lower(short_description)), ''))
                                                                               AS published_failing_biography,
  count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1 FROM evidence_sources es
    WHERE (es.personality_id = personalities.id OR (es.entity_type = 'personality' AND es.entity_id = personalities.id))
      AND es.description IS NOT NULL AND length(trim(es.description)) >= 28
      AND es.description !~* '^(Biographical and historical record of|Documented in .+ reference corpus|Documented in historical scholarship\.?|Documented in Epigraphia Indica corpus|See\s+standard\b)'
      AND es.description !~* '(\m(p|pp|ch|chap|vol|vols|pt|sec|no|folio|ms)\.\s*(\?+|tbd|n/?a|0+(?:\s*[–\-]\s*0+)?\M|xx\?|placeholder)|\?\?\?)'
      AND (
        es.description ~* '(?:pp?|ch|chap|vol|vols|pt|sec|no|art|para|fol|folio|ms|plate)\.\s*(?:[IVXLCDM]+\M|\d+)'
        OR es.description ~* '\m(?:chapter|volume|part|section|book|canto|kanda|mandala|parva|adhyaya|sutra|verse|edict|pillar|rock|copper[- ]?plate|inscription|grant|charter|sanad|farman|folio|catalogue|gazetteer|file|series|box|dossier|bundle)\s+(?:No\.?\s*)?(?:[IVXLCDM]+\M|[A-Za-z0-9./-]*\d+)'
        OR es.description ~* '\m(?:EI|CII|SII|ASIR|EC|HCIP)\s+(?:Vol\.?\s*)?(?:[IVXLCDM]+|\d+)\M'
        OR es.description ~* '\m(?:Major|Minor)\s+(?:Rock|Pillar)\s+Edict\s+[IVXLCDM\d]+\M'
        OR es.description ~* 'entry/topic on\s+[^:]{2,}:'
        OR es.description ~* '\m\d+\s+vols?\.'
        OR es.description ~ '[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Inscription|Prashasti|Prasasti|Copper[- ]?Plate)'
      )
  ))                                                                           AS published_failing_locator,
  count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1 FROM evidence_sources es
    LEFT JOIN source_catalog sc ON sc.id = es.catalog_id
    WHERE (es.personality_id = personalities.id OR (es.entity_type = 'personality' AND es.entity_id = personalities.id))
      AND ((sc.url IS NOT NULL AND sc.url ~* '^https?://') OR (sc.publication_info IS NOT NULL AND length(trim(sc.publication_info)) >= 20 AND sc.author_or_institution IS NOT NULL))
  ))                                                                           AS published_failing_bibliography
FROM personalities
WHERE status = 'published';

-- 3. Uniqueness audits (canonical name, case-insensitive, normalized, slug)
SELECT name, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities GROUP BY name HAVING count(*) > 1 ORDER BY occurrences DESC;

SELECT lower(trim(name)) AS lower_name, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities GROUP BY lower(trim(name)) HAVING count(*) > 1 ORDER BY occurrences DESC;

SELECT normalize_personality_name(name) AS computed_normalized_name, count(*) AS occurrences, array_agg(id || ':' || name ORDER BY id) AS records
FROM personalities GROUP BY normalize_personality_name(name) HAVING count(*) > 1 ORDER BY occurrences DESC;

SELECT slug, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities GROUP BY slug HAVING count(*) > 1 ORDER BY occurrences DESC;

-- 4. Cross-record alias collisions & unresolved review queue
SELECT
  p.id AS alias_holder_id,
  p.name AS alias_holder_name,
  a.alias_val AS colliding_alias,
  t.id AS canonical_target_id,
  t.name AS canonical_target_name
FROM personalities p
CROSS JOIN LATERAL unnest(coalesce(p.alternate_names, '{}') || coalesce(p.search_aliases, '{}')) AS a(alias_val)
JOIN personalities t
  ON t.normalized_name = normalize_personality_name(a.alias_val)
 AND t.id <> p.id
ORDER BY p.id;

SELECT id, candidate_name, existing_personality_id, match_reason, resolution_status, notes
FROM personality_identity_reviews
WHERE resolution_status = 'pending'
ORDER BY created_at DESC;

-- 5. Chronology & legacy year-zero checks
SELECT
  count(*) FILTER (WHERE birth_year IS NULL AND death_year IS NULL AND active_start_year IS NULL AND active_end_year IS NULL)
                                                                               AS undated_numeric_personalities,
  count(*) FILTER (WHERE birth_year IS NULL AND death_year IS NULL AND active_start_year IS NULL AND active_end_year IS NULL AND century IS NULL AND birth_text IS NULL AND death_text IS NULL)
                                                                               AS missing_all_chronology,
  count(*) FILTER (WHERE birth_year = 0 OR death_year = 0 OR active_start_year = 0 OR active_end_year = 0)
                                                                               AS invalid_year_zero_personalities
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE;

SELECT
  count(*) FILTER (WHERE year = 0 OR end_year = 0)                             AS invalid_year_zero_events,
  count(*) FILTER (WHERE year = -1)                                            AS year_minus_one_events,
  count(*) FILTER (WHERE year IS NULL AND date_precision = 'unknown')          AS honest_unknown_date_events
FROM events;

-- 6. Relational, merge-conflict & collection integrity audits
SELECT count(*) AS orphaned_event_personalities
FROM event_personalities ep
LEFT JOIN events e ON e.id = ep.event_id
LEFT JOIN personalities p ON p.id = ep.personality_id
WHERE e.id IS NULL OR p.id IS NULL;

SELECT count(*) AS orphaned_personality_dynasties
FROM personality_dynasties pd
LEFT JOIN personalities p ON p.id = pd.personality_id
LEFT JOIN dynasties d ON d.id = pd.dynasty_id
WHERE p.id IS NULL OR d.id IS NULL;

SELECT count(*) AS orphaned_personality_relationships
FROM personality_relationships pr
LEFT JOIN personalities s ON s.id = pr.source_id
LEFT JOIN personalities t ON t.id = pr.target_id
WHERE s.id IS NULL OR t.id IS NULL;

SELECT count(*) AS self_referential_relationships
FROM personality_relationships
WHERE source_id = target_id;

SELECT count(*) AS duplicate_collection_personality_refs
FROM (
  SELECT id, elem
  FROM collections, LATERAL unnest(coalesce(personality_ids, '{}')) AS elem
  GROUP BY id, elem
  HAVING count(*) > 1
) dup;

SELECT count(*) AS self_or_unresolved_redirects
FROM personality_redirect_map r
LEFT JOIN personalities p ON p.id = r.canonical_id
WHERE r.old_id = r.canonical_id OR p.id IS NULL;

-- 7. Coverage distributions
SELECT COALESCE(era_id, 'unspecified') AS era_id, count(*) AS published_count
FROM personalities WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY era_id ORDER BY published_count DESC;

SELECT confidence, count(*) AS published_count
FROM personalities WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY confidence ORDER BY published_count DESC;

-- 8. RLS inspection
SELECT schemaname, tablename, rowsecurity
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;

SELECT schemaname, tablename, policyname, cmd, roles, qual
FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname;
