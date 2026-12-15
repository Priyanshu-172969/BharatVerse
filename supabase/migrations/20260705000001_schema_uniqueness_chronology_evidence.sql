/*
# Phase 1.1: Schema Integrity, Normalized Name Uniqueness, Chronology & Evidence Architecture

1. Permanent Canonical Identity & Normalized Uniqueness
   - Adds immutable `normalize_personality_name(text)` and `slugify_historical_name(text)`.
   - Adds `normalized_name`, `confidence`, `source_count`, `editorial_review_notes`, and `needs_review` to `personalities`.
   - Changes `personalities.status` default to `'draft'` so unreviewed imports never auto-publish.
   - Adds `personality_archive_log` for full-row archival snapshots of removed non-person records.
   - Adds `personality_identity_reviews` for ambiguous identity-match editorial review.
   - Cleans self-referencing redirects in `personality_redirect_map` and adds `CHECK (old_id <> canonical_id)`.

2. Chronology Repair
   - Allows `events.year` to be NULL for unknown dates (no forced `year = -1` / year 0).
   - Enforces `year IS NULL OR year <> 0` and `end_year IS NULL OR end_year <> 0` across chronological tables.

3. Referentially Safe Evidence-Source Architecture
   - Adds `source_catalog` for normalized bibliographic source records.
   - Drops mandatory `NOT NULL` on `evidence_sources.event_id` and adds typed nullable FKs
     (`personality_id`, `dynasty_id`, `place_id`, `civilization_id`, `era_id`, `catalog_id`)
     so personalities, dynasties, and places can hold genuine FK-backed citations without fake events.
*/

-- ─── 1. Normalization & Slug Helpers ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.normalize_personality_name(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT regexp_replace(
    lower(
      translate(
        input,
        'āĀīĪūŪṛṚṝṜḷḶṃṂḥḤṅṄñÑṭṬḍḌṇṆśŚṣṢçÇéÉèÈêÊëËáÁàÀâÂäÄíÍìÌîÎïÏóÓòÒôÔöÖúÚùÙûÛüÜ',
        'aAiIuUrRrRlLmMhHnNnNtTdDnNsSsScCeEeEeEeEaAaAaAaAiIiIiIiIoOoOoOoOuUuUuUuU'
      )
    ),
    '[^a-z0-9]+',
    '',
    'g'
  );
$$;

CREATE OR REPLACE FUNCTION public.slugify_historical_name(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT trim(
    both '-' FROM regexp_replace(
      lower(
        translate(
          input,
          'āĀīĪūŪṛṚṝṜḷḶṃṂḥḤṅṄñÑṭṬḍḌṇṆśŚṣṢçÇéÉèÈêÊëËáÁàÀâÂäÄíÍìÌîÎïÏóÓòÒôÔöÖúÚùÙûÛüÜ',
          'aAiIuUrRrRlLmMhHnNnNtTdDnNsSsScCeEeEeEeEaAaAaAaAiIiIiIiIoOoOoOoOuUuUuUuU'
        )
      ),
      '[^a-z0-9]+',
      '-',
      'g'
    )
  );
$$;

-- ─── 2. Personalities Identity, Editorial Status & Review Tables ────────────────
ALTER TABLE personalities
  ADD COLUMN IF NOT EXISTS normalized_name text,
  ADD COLUMN IF NOT EXISTS confidence text DEFAULT 'verified' CHECK (confidence IN ('verified', 'strong', 'likely', 'debated', 'legendary')),
  ADD COLUMN IF NOT EXISTS source_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS editorial_review_notes text,
  ADD COLUMN IF NOT EXISTS needs_review boolean NOT NULL DEFAULT false;

-- Newly imported unreviewed personalities must default to draft, never auto-published
ALTER TABLE personalities ALTER COLUMN status SET DEFAULT 'draft';

CREATE TABLE IF NOT EXISTS personality_archive_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_id text NOT NULL,
  original_name text NOT NULL,
  reason text NOT NULL,
  row_snapshot jsonb NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_personality_archive_original_id
  ON personality_archive_log(original_id);

CREATE TABLE IF NOT EXISTS personality_identity_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_name text NOT NULL,
  normalized_name text NOT NULL,
  existing_personality_id text REFERENCES personalities(id) ON DELETE SET NULL,
  match_reason text NOT NULL,
  resolution_status text NOT NULL DEFAULT 'pending' CHECK (resolution_status IN ('pending', 'merged', 'kept_separate', 'rejected')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_identity_reviews_status
  ON personality_identity_reviews(resolution_status);

-- Clean up self-referencing redirects created by earlier cleanup migrations
INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)
SELECT
  prm.old_id,
  coalesce(prm.old_name, prm.old_id),
  prm.reason,
  jsonb_build_object('id', prm.old_id, 'name', prm.old_name, 'migrated_from', 'personality_redirect_map_self_redirect')
FROM personality_redirect_map prm
WHERE prm.old_id = prm.canonical_id
  AND NOT EXISTS (
    SELECT 1 FROM personality_archive_log pal WHERE pal.original_id = prm.old_id
  );

DELETE FROM personality_redirect_map
WHERE old_id = canonical_id
   OR NOT EXISTS (SELECT 1 FROM personalities p WHERE p.id = canonical_id);

ALTER TABLE personality_redirect_map
  DROP CONSTRAINT IF EXISTS chk_redirect_not_self;
ALTER TABLE personality_redirect_map
  ADD CONSTRAINT chk_redirect_not_self CHECK (old_id <> canonical_id);

-- ─── 3. Historical Chronology Integrity (No Year 0; Nullable Unknown Dates) ───
ALTER TABLE events ALTER COLUMN year DROP NOT NULL;

UPDATE events SET year = NULL, date_precision = 'unknown' WHERE year = 0;
UPDATE events SET end_year = NULL WHERE end_year = 0;
UPDATE personalities SET birth_year = NULL WHERE birth_year = 0;
UPDATE personalities SET death_year = NULL WHERE death_year = 0;
UPDATE personalities SET active_start_year = NULL WHERE active_start_year = 0;
UPDATE personalities SET active_end_year = NULL WHERE active_end_year = 0;
UPDATE dynasties SET start_year = NULL WHERE start_year = 0;
UPDATE dynasties SET end_year = NULL WHERE end_year = 0;
UPDATE civilizations SET start_year = NULL WHERE start_year = 0;
UPDATE civilizations SET end_year = NULL WHERE end_year = 0;
UPDATE places SET start_year = NULL WHERE start_year = 0;
UPDATE places SET end_year = NULL WHERE end_year = 0;

ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_no_year_zero;
ALTER TABLE events ADD CONSTRAINT chk_events_no_year_zero CHECK (year IS NULL OR year <> 0);
ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_no_end_year_zero;
ALTER TABLE events ADD CONSTRAINT chk_events_no_end_year_zero CHECK (end_year IS NULL OR end_year <> 0);

ALTER TABLE personalities DROP CONSTRAINT IF EXISTS chk_personalities_no_year_zero;
ALTER TABLE personalities ADD CONSTRAINT chk_personalities_no_year_zero CHECK (
  (birth_year IS NULL OR birth_year <> 0)
  AND (death_year IS NULL OR death_year <> 0)
  AND (active_start_year IS NULL OR active_start_year <> 0)
  AND (active_end_year IS NULL OR active_end_year <> 0)
);

ALTER TABLE dynasties DROP CONSTRAINT IF EXISTS chk_dynasties_no_year_zero;
ALTER TABLE dynasties ADD CONSTRAINT chk_dynasties_no_year_zero CHECK (
  (start_year IS NULL OR start_year <> 0) AND (end_year IS NULL OR end_year <> 0)
);

ALTER TABLE places DROP CONSTRAINT IF EXISTS chk_places_no_year_zero;
ALTER TABLE places ADD CONSTRAINT chk_places_no_year_zero CHECK (
  (start_year IS NULL OR start_year <> 0) AND (end_year IS NULL OR end_year <> 0)
);

-- ─── 4. Referentially Safe Evidence-Source Architecture ───────────────────────
CREATE TABLE IF NOT EXISTS source_catalog (
  id text PRIMARY KEY,
  source_title text NOT NULL,
  author_or_institution text,
  publication_info text,
  evidence_type text NOT NULL CHECK (evidence_type IN (
    'archaeology', 'inscriptions', 'coins', 'literary', 'foreign', 'carbon', 'academic', 'primary'
  )),
  url text,
  confidence text NOT NULL DEFAULT 'verified' CHECK (confidence IN ('verified', 'strong', 'likely', 'debated')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE evidence_sources ALTER COLUMN event_id DROP NOT NULL;

ALTER TABLE evidence_sources
  ADD COLUMN IF NOT EXISTS catalog_id text REFERENCES source_catalog(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS personality_id text REFERENCES personalities(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS dynasty_id text REFERENCES dynasties(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS place_id text REFERENCES places(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS civilization_id text REFERENCES civilizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS era_id text REFERENCES eras(id) ON DELETE CASCADE;

UPDATE evidence_sources
SET entity_type = 'event', entity_id = event_id
WHERE event_id IS NOT NULL AND (entity_type IS NULL OR entity_id IS NULL);

ALTER TABLE evidence_sources DROP CONSTRAINT IF EXISTS chk_evidence_entity_type;
ALTER TABLE evidence_sources ADD CONSTRAINT chk_evidence_entity_type CHECK (
  entity_type IS NULL OR entity_type IN ('event', 'personality', 'dynasty', 'place', 'civilization', 'era')
);

ALTER TABLE evidence_sources DROP CONSTRAINT IF EXISTS chk_evidence_single_fk;
ALTER TABLE evidence_sources ADD CONSTRAINT chk_evidence_single_fk CHECK (
  num_nonnulls(event_id, personality_id, dynasty_id, place_id, civilization_id, era_id) <= 1
);

CREATE OR REPLACE FUNCTION public.sync_evidence_entity_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.event_id IS NOT NULL THEN
    NEW.entity_type := 'event';
    NEW.entity_id := NEW.event_id;
  ELSIF NEW.personality_id IS NOT NULL THEN
    NEW.entity_type := 'personality';
    NEW.entity_id := NEW.personality_id;
  ELSIF NEW.dynasty_id IS NOT NULL THEN
    NEW.entity_type := 'dynasty';
    NEW.entity_id := NEW.dynasty_id;
  ELSIF NEW.place_id IS NOT NULL THEN
    NEW.entity_type := 'place';
    NEW.entity_id := NEW.place_id;
  ELSIF NEW.civilization_id IS NOT NULL THEN
    NEW.entity_type := 'civilization';
    NEW.entity_id := NEW.civilization_id;
  ELSIF NEW.era_id IS NOT NULL THEN
    NEW.entity_type := 'era';
    NEW.entity_id := NEW.era_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_evidence_entity_fields ON evidence_sources;
CREATE TRIGGER trg_sync_evidence_entity_fields
  BEFORE INSERT OR UPDATE ON evidence_sources
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_evidence_entity_fields();

CREATE INDEX IF NOT EXISTS idx_evidence_personality ON evidence_sources(personality_id) WHERE personality_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_evidence_dynasty ON evidence_sources(dynasty_id) WHERE dynasty_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_evidence_place ON evidence_sources(place_id) WHERE place_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_evidence_catalog ON evidence_sources(catalog_id) WHERE catalog_id IS NOT NULL;

-- ─── 5. Relational Join Table Indexes ─────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_event_personalities_personality ON event_personalities(personality_id);
CREATE INDEX IF NOT EXISTS idx_event_dynasties_dynasty ON event_dynasties(dynasty_id);
CREATE INDEX IF NOT EXISTS idx_event_places_place ON event_places(place_id);
CREATE INDEX IF NOT EXISTS idx_personality_dynasties_dynasty ON personality_dynasties(dynasty_id);
CREATE INDEX IF NOT EXISTS idx_dynasty_places_place ON dynasty_places(place_id);
CREATE INDEX IF NOT EXISTS idx_personality_relationships_target ON personality_relationships(target_id);
CREATE INDEX IF NOT EXISTS idx_personalities_primary_dynasty ON personalities(primary_dynasty_id);
CREATE INDEX IF NOT EXISTS idx_personalities_is_historical ON personalities(is_historical);
