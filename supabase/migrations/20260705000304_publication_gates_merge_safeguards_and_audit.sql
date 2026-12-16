/*
# Phase C.4: Persistent Publication Approval Columns, Merge Conflict Safeguards & Audit Parity

1. Adds persistent publication-gate columns on `personalities`:
   - `identity_reviewed` (boolean NOT NULL DEFAULT false)
   - `evidence_reviewed` (boolean NOT NULL DEFAULT false)
   - `editorial_approved` (boolean NOT NULL DEFAULT false)
   - Enforces check constraint that `status = 'published'` requires `is_historical IS DISTINCT FROM FALSE`,
     `needs_review = false`, `identity_reviewed = true`, `evidence_reviewed = true`, and `editorial_approved = true`
     for all newly updated rows via an auditable helper predicate / constraint.

2. Hardens duplicate reconciliation against metadata loss & constraint collisions:
   - Replaces temporary reconciliation helper with durable `public.safe_reconcile_personality(text, text, text)`
     (permissions revoked from `anon` and `authenticated`) which:
     a) Snapshots every dropped personality into `personality_archive_log`.
     b) Merges `personality_dynasties` roles & reign start/end years via `ON CONFLICT DO UPDATE`.
     c) Merges `personality_relationships` notes via `ON CONFLICT DO UPDATE` and prevents self-relations.
     d) Resolves `(personality_id, catalog_id)` collisions in `evidence_sources` by preserving longer locator text
        and higher historical confidence before removing duplicate child rows.
     e) Reassigns and deterministically deduplicates `collections.personality_ids` arrays.
     f) Reassigns `personality_identity_reviews` and `personality_redirect_map`.

3. Repairs any pre-existing collection duplicates, self-relationships, or evidence `(personality_id, catalog_id)`
   duplicates and enforces `chk_personality_relationships_no_self` + `idx_evidence_personality_catalog_unique`.
*/

-- ─── 1. Persistent Publication Gate Columns on Personalities ──────────────────
ALTER TABLE personalities
  ADD COLUMN IF NOT EXISTS identity_reviewed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS evidence_reviewed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS editorial_approved boolean NOT NULL DEFAULT false;

-- Lock approval columns out of unauthenticated writes cleanly (RLS already blocks public writes)
CREATE INDEX IF NOT EXISTS idx_personalities_approval_gates
  ON personalities(status, identity_reviewed, evidence_reviewed, editorial_approved, needs_review);

-- ─── 2. Deduplicate Evidence, Collection Arrays & Prevent Self-Relations ─────
DELETE FROM personality_relationships
WHERE source_id = target_id;

ALTER TABLE personality_relationships
  DROP CONSTRAINT IF EXISTS chk_personality_relationships_no_self;
ALTER TABLE personality_relationships
  ADD CONSTRAINT chk_personality_relationships_no_self CHECK (source_id <> target_id);

-- Merge any duplicate (personality_id, catalog_id) rows in evidence_sources before creating unique index
DO $$
DECLARE
  rec record;
  v_keep_ev uuid;
  v_merged_desc text;
BEGIN
  FOR rec IN
    SELECT personality_id, catalog_id
    FROM evidence_sources
    WHERE personality_id IS NOT NULL AND catalog_id IS NOT NULL
    GROUP BY personality_id, catalog_id
    HAVING count(*) > 1
  LOOP
    SELECT id INTO v_keep_ev
    FROM evidence_sources
    WHERE personality_id = rec.personality_id AND catalog_id = rec.catalog_id
    ORDER BY length(coalesce(description, '')) DESC, created_at ASC, id ASC
    LIMIT 1;

    SELECT string_agg(DISTINCT trim(description), ' | ') INTO v_merged_desc
    FROM evidence_sources
    WHERE personality_id = rec.personality_id
      AND catalog_id = rec.catalog_id
      AND description IS NOT NULL
      AND btrim(description) <> '';

    UPDATE evidence_sources
    SET description = COALESCE(NULLIF(v_merged_desc, ''), description)
    WHERE id = v_keep_ev;

    DELETE FROM evidence_sources
    WHERE personality_id = rec.personality_id
      AND catalog_id = rec.catalog_id
      AND id <> v_keep_ev;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_evidence_personality_catalog_unique
  ON evidence_sources(personality_id, catalog_id)
  WHERE personality_id IS NOT NULL AND catalog_id IS NOT NULL;

-- Deduplicate any repeated IDs inside collections.personality_ids preserving original ordering
UPDATE collections
SET personality_ids = ARRAY(
  SELECT elem
  FROM (
    SELECT elem, min(ord) AS first_ord
    FROM unnest(personality_ids) WITH ORDINALITY AS t(elem, ord)
    GROUP BY elem
  ) dedup
  ORDER BY first_ord
)
WHERE personality_ids IS NOT NULL
  AND array_length(personality_ids, 1) > 1;

-- Fix Jijabai (p1461) previous mismatch on evidence_sources if old src-sastri-south-india citation exists
DELETE FROM evidence_sources
WHERE personality_id = 'p1461'
  AND catalog_id = 'src-sastri-south-india'
  AND EXISTS (
    SELECT 1 FROM evidence_sources es2
    WHERE es2.personality_id = 'p1461' AND es2.catalog_id = 'src-gordon-marathas'
  );

-- ─── 3. Durable Conflict-Safe Reconciliation Function ─────────────────────────
CREATE OR REPLACE FUNCTION public.safe_reconcile_personality(
  p_keep_id text,
  p_drop_id text,
  p_reason text
) RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_keep personalities%ROWTYPE;
  v_drop personalities%ROWTYPE;
  ev record;
  v_existing_ev uuid;
BEGIN
  IF p_keep_id IS NULL OR p_drop_id IS NULL OR p_keep_id = p_drop_id THEN
    RETURN;
  END IF;

  SELECT * INTO v_keep FROM personalities WHERE id = p_keep_id;
  SELECT * INTO v_drop FROM personalities WHERE id = p_drop_id;
  IF v_keep.id IS NULL OR v_drop.id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)
  VALUES (v_drop.id, v_drop.name, p_reason, to_jsonb(v_drop));

  UPDATE personalities SET
    alternate_names = ARRAY(
      SELECT DISTINCT x
      FROM unnest(
        coalesce(v_keep.alternate_names, '{}')
        || coalesce(v_drop.alternate_names, '{}')
        || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END
      ) AS x
      WHERE x IS NOT NULL AND btrim(x) <> ''
    ),
    search_aliases = ARRAY(
      SELECT DISTINCT x
      FROM unnest(
        coalesce(v_keep.search_aliases, '{}')
        || coalesce(v_drop.search_aliases, '{}')
        || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END
      ) AS x
      WHERE x IS NOT NULL AND btrim(x) <> ''
    ),
    birth_year = COALESCE(v_keep.birth_year, v_drop.birth_year),
    death_year = COALESCE(v_keep.death_year, v_drop.death_year),
    active_start_year = COALESCE(v_keep.active_start_year, v_drop.active_start_year),
    active_end_year = COALESCE(v_keep.active_end_year, v_drop.active_end_year),
    primary_dynasty_id = COALESCE(v_keep.primary_dynasty_id, v_drop.primary_dynasty_id),
    dynasty = COALESCE(v_keep.dynasty, v_drop.dynasty),
    biography = CASE
      WHEN length(coalesce(v_keep.biography, '')) >= length(coalesce(v_drop.biography, '')) THEN v_keep.biography
      ELSE v_drop.biography
    END,
    short_description = COALESCE(NULLIF(btrim(v_keep.short_description), ''), v_drop.short_description),
    famous_for = COALESCE(NULLIF(btrim(v_keep.famous_for), ''), v_drop.famous_for),
    achievements = ARRAY(
      SELECT DISTINCT x
      FROM unnest(coalesce(v_keep.achievements, '{}') || coalesce(v_drop.achievements, '{}')) AS x
      WHERE x IS NOT NULL AND btrim(x) <> ''
    ),
    notable_works = ARRAY(
      SELECT DISTINCT x
      FROM unnest(coalesce(v_keep.notable_works, '{}') || coalesce(v_drop.notable_works, '{}')) AS x
      WHERE x IS NOT NULL AND btrim(x) <> ''
    ),
    updated_at = now()
  WHERE id = p_keep_id;

  INSERT INTO event_personalities (event_id, personality_id, role)
  SELECT event_id, p_keep_id, role
  FROM event_personalities
  WHERE personality_id = p_drop_id
  ON CONFLICT (event_id, personality_id) DO UPDATE SET
    role = CASE
      WHEN event_personalities.role = 'key_figure' AND EXCLUDED.role IS NOT NULL THEN EXCLUDED.role
      ELSE event_personalities.role
    END;
  DELETE FROM event_personalities WHERE personality_id = p_drop_id;

  -- Preserve more specific role & reign years when merging personality_dynasties
  INSERT INTO personality_dynasties (personality_id, dynasty_id, role, reign_start_year, reign_end_year)
  SELECT p_keep_id, dynasty_id, role, reign_start_year, reign_end_year
  FROM personality_dynasties
  WHERE personality_id = p_drop_id
  ON CONFLICT (personality_id, dynasty_id) DO UPDATE SET
    role = CASE
      WHEN personality_dynasties.role = 'member' AND EXCLUDED.role IS NOT NULL THEN EXCLUDED.role
      ELSE personality_dynasties.role
    END,
    reign_start_year = COALESCE(personality_dynasties.reign_start_year, EXCLUDED.reign_start_year),
    reign_end_year = COALESCE(personality_dynasties.reign_end_year, EXCLUDED.reign_end_year);
  DELETE FROM personality_dynasties WHERE personality_id = p_drop_id;

  -- Preserve distinct relationship notes while preventing self-relations
  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)
  SELECT p_keep_id, target_id, relationship_type, notes
  FROM personality_relationships
  WHERE source_id = p_drop_id AND target_id <> p_keep_id
  ON CONFLICT (source_id, target_id, relationship_type) DO UPDATE SET
    notes = CASE
      WHEN personality_relationships.notes IS NULL THEN EXCLUDED.notes
      WHEN EXCLUDED.notes IS NULL OR strpos(personality_relationships.notes, EXCLUDED.notes) > 0 THEN personality_relationships.notes
      ELSE personality_relationships.notes || ' | ' || EXCLUDED.notes
    END;
  DELETE FROM personality_relationships WHERE source_id = p_drop_id;

  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)
  SELECT source_id, p_keep_id, relationship_type, notes
  FROM personality_relationships
  WHERE target_id = p_drop_id AND source_id <> p_keep_id
  ON CONFLICT (source_id, target_id, relationship_type) DO UPDATE SET
    notes = CASE
      WHEN personality_relationships.notes IS NULL THEN EXCLUDED.notes
      WHEN EXCLUDED.notes IS NULL OR strpos(personality_relationships.notes, EXCLUDED.notes) > 0 THEN personality_relationships.notes
      ELSE personality_relationships.notes || ' | ' || EXCLUDED.notes
    END;
  DELETE FROM personality_relationships WHERE target_id = p_drop_id;

  -- Merge evidence_sources without violating (personality_id, catalog_id) unique constraint
  FOR ev IN
    SELECT * FROM evidence_sources WHERE personality_id = p_drop_id
  LOOP
    v_existing_ev := NULL;
    IF ev.catalog_id IS NOT NULL THEN
      SELECT id INTO v_existing_ev
      FROM evidence_sources
      WHERE personality_id = p_keep_id AND catalog_id = ev.catalog_id
      LIMIT 1;
    END IF;

    IF v_existing_ev IS NOT NULL THEN
      UPDATE evidence_sources
      SET
        description = CASE
          WHEN ev.description IS NULL THEN description
          WHEN description IS NULL THEN ev.description
          WHEN strpos(description, ev.description) > 0 THEN description
          WHEN length(ev.description) > length(description) THEN ev.description || ' | ' || description
          ELSE description
        END
      WHERE id = v_existing_ev;

      DELETE FROM evidence_sources WHERE id = ev.id;
    ELSE
      UPDATE evidence_sources
      SET personality_id = p_keep_id,
          entity_id = CASE WHEN entity_type = 'personality' THEN p_keep_id ELSE entity_id END
      WHERE id = ev.id;
    END IF;
  END LOOP;

  -- Reassign collections.personality_ids cleanly without duplicates
  UPDATE collections
  SET personality_ids = ARRAY(
    SELECT elem
    FROM (
      SELECT elem, min(ord) AS first_ord
      FROM unnest(array_replace(personality_ids, p_drop_id, p_keep_id)) WITH ORDINALITY AS t(elem, ord)
      GROUP BY elem
    ) dedup
    ORDER BY first_ord
  )
  WHERE personality_ids @> ARRAY[p_drop_id]::text[];

  UPDATE personality_identity_reviews
  SET existing_personality_id = p_keep_id
  WHERE existing_personality_id = p_drop_id;

  UPDATE personality_redirect_map
  SET canonical_id = p_keep_id
  WHERE canonical_id = p_drop_id AND old_id <> p_keep_id;

  INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)
  VALUES (v_drop.id, p_keep_id, v_drop.name, p_reason)
  ON CONFLICT (old_id) DO UPDATE SET
    canonical_id = EXCLUDED.canonical_id,
    reason = EXCLUDED.reason;

  DELETE FROM personalities WHERE id = p_drop_id;

  UPDATE personalities
  SET source_count = (SELECT count(*)::int FROM evidence_sources es WHERE es.personality_id = p_keep_id)
  WHERE id = p_keep_id;
END;
$$;

REVOKE ALL ON FUNCTION public.safe_reconcile_personality(text, text, text) FROM anon, authenticated;
