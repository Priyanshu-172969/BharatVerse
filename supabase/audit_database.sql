-- =============================================================================
-- BharatVerse Live Database Audit Script (Read-Only)
-- Distinguishes raw, draft, archived, published, and evidence-qualified counts.
-- Execute with psql / Supabase SQL Editor without modifying data.
-- =============================================================================

-- 1. Personality inventory & progression counts (raw vs draft vs archived vs published vs evidence-qualified)
SELECT
  count(*)                                                                     AS total_raw_personality_rows,
  count(*) FILTER (WHERE status = 'draft')                                     AS total_draft_rows,
  count(*) FILTER (WHERE status = 'archived')                                  AS total_archived_rows,
  count(*) FILTER (WHERE status = 'published')                                 AS total_published_rows,
  count(*) FILTER (WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE)
                                                                               AS published_historical_rows,
  count(*) FILTER (
    WHERE status = 'published'
      AND is_historical IS DISTINCT FROM FALSE
      AND needs_review = FALSE
      AND biography IS NOT NULL AND length(trim(biography)) >= 80
      AND trim(lower(biography)) <> coalesce(trim(lower(short_description)), '')
      AND short_description IS NOT NULL AND length(trim(short_description)) >= 25
      AND EXISTS (
        SELECT 1 FROM evidence_sources es
        LEFT JOIN source_catalog sc ON sc.id = es.catalog_id
        WHERE (es.personality_id = personalities.id OR (es.entity_type = 'personality' AND es.entity_id = personalities.id))
          AND es.description IS NOT NULL
          AND length(trim(es.description)) >= 28
          AND es.description !~* '^(Biographical and historical record of|Documented in .+ reference corpus)'
          AND (
            (sc.url IS NOT NULL AND sc.url ~* '^https?://')
            OR (sc.publication_info IS NOT NULL AND length(trim(sc.publication_info)) >= 20 AND sc.author_or_institution IS NOT NULL)
            OR (es.url IS NOT NULL AND es.url ~* '^https?://')
          )
      )
  )                                                                            AS published_evidence_qualified_rows,
  count(*) FILTER (WHERE is_historical = FALSE)                                AS non_historical_legendary_rows
FROM personalities;

-- 2. Uniqueness audits (canonical name, case-insensitive, normalized, slug)
SELECT name, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities
GROUP BY name
HAVING count(*) > 1
ORDER BY occurrences DESC;

SELECT lower(trim(name)) AS lower_name, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities
GROUP BY lower(trim(name))
HAVING count(*) > 1
ORDER BY occurrences DESC;

SELECT
  normalize_personality_name(name) AS computed_normalized_name,
  count(*) AS occurrences,
  array_agg(id || ':' || name ORDER BY id) AS records
FROM personalities
GROUP BY normalize_personality_name(name)
HAVING count(*) > 1
ORDER BY occurrences DESC;

SELECT slug, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities
GROUP BY slug
HAVING count(*) > 1
ORDER BY occurrences DESC;

-- 3. Cross-record alias collisions & identity review queue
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

-- 4. True Biography, Short Description, Works, Achievements & Editorial Quality Checks
SELECT
  count(*) FILTER (WHERE biography IS NULL OR length(trim(biography)) < 80)
                                                                               AS missing_or_short_biographies,
  count(*) FILTER (WHERE biography IS NOT NULL AND trim(lower(biography)) = coalesce(trim(lower(short_description)), ''))
                                                                               AS biography_equals_short_description,
  count(*) FILTER (WHERE short_description IS NULL OR length(trim(short_description)) < 25)
                                                                               AS missing_or_short_descriptions,
  count(*) FILTER (WHERE short_description ~* 'was a (documented|central|prominent|classical|ruler|sovereign|physician|king|pioneer) .*(figure|scholar|monarch)')
                                                                               AS generic_template_descriptions,
  count(*) FILTER (WHERE famous_for IS NULL OR length(trim(famous_for)) < 15)
                                                                               AS missing_famous_for,
  count(*) FILTER (WHERE achievements IS NULL OR array_length(achievements, 1) IS NULL OR array_length(achievements, 1) = 0)
                                                                               AS missing_achievements,
  count(*) FILTER (WHERE notable_works IS NULL OR array_length(notable_works, 1) IS NULL OR array_length(notable_works, 1) = 0)
                                                                               AS empty_notable_works_total,
  count(*) FILTER (WHERE status = 'published' AND needs_review = TRUE)
                                                                               AS published_rows_needing_review,
  count(*) FILTER (WHERE status = 'published' AND confidence = 'verified' AND verified = FALSE)
                                                                               AS confidence_verified_mismatch
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE;

-- 5. Citation, Pinpoint Quality & Source Catalog Bibliographic Checks
SELECT
  count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1 FROM evidence_sources es
    WHERE es.personality_id = personalities.id
       OR (es.entity_type = 'personality' AND es.entity_id = personalities.id)
  ))                                                                           AS missing_citations,
  count(*) FILTER (WHERE EXISTS (
    SELECT 1 FROM evidence_sources es
    WHERE (es.personality_id = personalities.id OR (es.entity_type = 'personality' AND es.entity_id = personalities.id))
      AND (es.description IS NULL OR length(trim(es.description)) < 28
           OR es.description ~* '^(Biographical and historical record of|Documented in .+ reference corpus)')
  ))                                                                           AS generic_or_insufficient_citations,
  count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1 FROM evidence_sources es
    LEFT JOIN source_catalog sc ON sc.id = es.catalog_id
    WHERE (es.personality_id = personalities.id OR (es.entity_type = 'personality' AND es.entity_id = personalities.id))
      AND (
        (sc.url IS NOT NULL AND sc.url ~* '^https?://')
        OR (sc.publication_info IS NOT NULL AND length(trim(sc.publication_info)) >= 20 AND sc.author_or_institution IS NOT NULL)
        OR (es.url IS NOT NULL AND es.url ~* '^https?://')
      )
  ))                                                                           AS insufficient_bibliographic_sources
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE;

-- 6. Chronology & Year-Zero / Legacy Year -1 Audits
SELECT
  count(*) FILTER (WHERE birth_year IS NULL AND death_year IS NULL AND active_start_year IS NULL AND active_end_year IS NULL)
                                                                               AS undated_numeric_personalities,
  count(*) FILTER (WHERE birth_year IS NULL AND death_year IS NULL AND active_start_year IS NULL AND century IS NULL AND birth_text IS NULL)
                                                                               AS missing_all_chronology,
  count(*) FILTER (WHERE birth_year = 0 OR death_year = 0 OR active_start_year = 0 OR active_end_year = 0)
                                                                               AS invalid_year_zero_personalities
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE;

SELECT
  count(*) FILTER (WHERE year = 0 OR end_year = 0)                             AS invalid_year_zero_events,
  count(*) FILTER (WHERE year = -1 AND (date_precision = 'unknown' OR date_display IS NULL))
                                                                               AS unverified_legacy_minus_one_events,
  count(*) FILTER (WHERE year IS NULL AND date_precision = 'unknown')          AS honest_unknown_date_events
FROM events;

-- 7. Orphaned relationship references & redirects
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

SELECT count(*) AS self_or_unresolved_redirects
FROM personality_redirect_map r
LEFT JOIN personalities p ON p.id = r.canonical_id
WHERE r.old_id = r.canonical_id OR p.id IS NULL;

-- 8. Coverage matrix distributions (Part 8)
SELECT COALESCE(era_id, 'unspecified') AS era_id, count(*) AS published_count
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY era_id
ORDER BY published_count DESC;

SELECT confidence, count(*) AS published_count
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY confidence
ORDER BY published_count DESC;

-- 9. RLS policy verification (ensure audit tables locked & public tables enforce status = 'published')
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

SELECT schemaname, tablename, policyname, cmd, roles, qual
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
