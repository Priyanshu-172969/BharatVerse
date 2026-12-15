-- =============================================================================
-- BharatVerse Live Database Audit Script
-- Covers all 14 baseline checks (Part 2.2) & Part 8 data-quality metrics.
-- Execute with psql / Supabase SQL Editor without modifying data.
-- =============================================================================

-- 1–3. Total personality rows by status and historical classification
SELECT
  count(*)                                                     AS total_personality_rows,
  count(*) FILTER (WHERE status = 'published')                 AS total_published_rows,
  count(*) FILTER (WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE)
                                                               AS published_historical_rows,
  count(*) FILTER (WHERE status = 'draft')                     AS total_draft_rows,
  count(*) FILTER (WHERE status = 'archived')                  AS total_archived_rows,
  count(*) FILTER (WHERE is_historical = FALSE)                AS non_historical_legendary_rows
FROM personalities;

-- 4. Exact duplicate display names (should be 0)
SELECT name, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities
GROUP BY name
HAVING count(*) > 1
ORDER BY occurrences DESC;

-- 5. Case-insensitive duplicate names (should be 0)
SELECT lower(trim(name)) AS lower_name, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities
GROUP BY lower(trim(name))
HAVING count(*) > 1
ORDER BY occurrences DESC;

-- 6. Normalized canonical-name duplicates (must be 0; guarded by unique index)
SELECT
  normalize_personality_name(name) AS computed_normalized_name,
  count(*) AS occurrences,
  array_agg(id || ':' || name ORDER BY id) AS records
FROM personalities
GROUP BY normalize_personality_name(name)
HAVING count(*) > 1
ORDER BY occurrences DESC;

SELECT count(DISTINCT normalized_name) AS unique_normalized_canonical_names
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE;

-- 7. Duplicate URL slugs (must be 0)
SELECT slug, count(*) AS occurrences, array_agg(id ORDER BY id) AS ids
FROM personalities
GROUP BY slug
HAVING count(*) > 1
ORDER BY occurrences DESC;

-- 8. Potential duplicate identities differing only by title/honorific prefixes or review queue
SELECT id, name, slug, normalized_name, needs_review, editorial_review_notes
FROM personalities
WHERE needs_review = TRUE
ORDER BY name;

SELECT * FROM personality_identity_reviews
WHERE resolution_status = 'pending'
ORDER BY created_at DESC;

-- 9–11. Missing biographical details, descriptions, citations, and chronology on published rows
SELECT
  count(*) FILTER (WHERE short_description IS NULL OR length(trim(short_description)) < 20)
                                                               AS missing_short_descriptions,
  count(*) FILTER (WHERE famous_for IS NULL OR length(trim(famous_for)) = 0)
                                                               AS missing_famous_for,
  count(*) FILTER (WHERE (legacy IS NULL OR length(trim(legacy)) = 0)
                     AND (short_description IS NULL OR length(trim(short_description)) < 20))
                                                               AS missing_biographies,
  count(*) FILTER (WHERE era_id IS NULL OR length(trim(era_id)) = 0)
                                                               AS missing_era_id,
  count(*) FILTER (WHERE historical_period IS NULL OR length(trim(historical_period)) = 0)
                                                               AS missing_historical_period,
  count(*) FILTER (WHERE birth_year IS NULL AND death_year IS NULL
                     AND active_start_year IS NULL AND century IS NULL)
                                                               AS missing_all_chronology,
  count(*) FILTER (WHERE birth_year = 0 OR death_year = 0 OR active_start_year = 0 OR active_end_year = 0)
                                                               AS invalid_year_zero_personalities,
  count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1 FROM evidence_sources es
    WHERE es.personality_id = personalities.id
       OR (es.entity_type = 'personality' AND es.entity_id = personalities.id)
  ))                                                           AS missing_citations
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE;

-- Check events year zero (must be 0; unknown dates must be NULL)
SELECT count(*) AS invalid_year_zero_events
FROM events
WHERE year = 0;

-- 12. Invalid or non-person entries remaining active (must be 0)
SELECT id, name, status, is_historical
FROM personalities
WHERE status = 'published'
  AND (
    name ~* '^(raja|maharaja|nawab|nizam|sultan|rani)\s+of\s+'
    OR name ~* '\b(additional|context|collective|borderline|dynasty rulers|families|lineages)\b'
    OR length(trim(name)) < 2
  );

-- 13. Orphaned relationship references & self-redirects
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

-- 14. Core seeded p1..p10 check + Coverage distributions (Part 8)
SELECT id, name, normalized_name, status, era_id, source_count
FROM personalities
WHERE id IN ('p1','p2','p3','p4','p5','p6','p7','p8','p9','p10')
ORDER BY id;

SELECT COALESCE(era_id, 'unspecified') AS era_id, count(*) AS published_count
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY era_id
ORDER BY published_count DESC;

SELECT COALESCE(region, 'unspecified') AS region, count(*) AS published_count
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY region
ORDER BY published_count DESC
LIMIT 30;

SELECT COALESCE(categories[1], 'Other') AS primary_category, count(*) AS published_count
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY primary_category
ORDER BY published_count DESC;

SELECT confidence, count(*) AS published_count
FROM personalities
WHERE status = 'published' AND is_historical IS DISTINCT FROM FALSE
GROUP BY confidence
ORDER BY published_count DESC;

-- Security / RLS quick verification
SELECT schemaname, tablename, policyname, cmd, roles, qual
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
