/*
# BharatVerse Relational Schema Restructuring & Security Hardening

1. Purpose
   - Establishes a normalized, history-only relational model around eras, civilizations,
     dynasties, personalities, events, historical places, evidence sources, and collections.
   - Replaces unvalidated text/array-only links with proper join tables while preserving
     existing IDs and data.
   - Adds structured date fields (signed integer years with no year 0, precision, approximation).
   - Tightens RLS policies: removes unrestricted anonymous write access to `collections`
     and scopes public reads to published records.
   - Adds PostgreSQL full-text search and lookup indexes for server-side pagination and search.
*/

-- ─── 1. Historical Eras / Periods ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS eras (
  id text PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  start_year integer NOT NULL CHECK (start_year <> 0),
  end_year integer NOT NULL CHECK (end_year <> 0),
  date_display text NOT NULL,
  is_approximate boolean NOT NULL DEFAULT true,
  summary text NOT NULL,
  overview text,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ─── 2. Civilizations enhancements ────────────────────────────────────────────
ALTER TABLE civilizations
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS start_year integer,
  ADD COLUMN IF NOT EXISTS end_year integer,
  ADD COLUMN IF NOT EXISTS date_precision text DEFAULT 'century',
  ADD COLUMN IF NOT EXISTS era_id text REFERENCES eras(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published';

UPDATE civilizations SET slug = id WHERE slug IS NULL;

-- ─── 3. Dynasties enhancements ────────────────────────────────────────────────
ALTER TABLE dynasties
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS start_year integer,
  ADD COLUMN IF NOT EXISTS end_year integer,
  ADD COLUMN IF NOT EXISTS date_precision text DEFAULT 'year',
  ADD COLUMN IF NOT EXISTS is_approximate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS overview text,
  ADD COLUMN IF NOT EXISTS notable_rulers text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS era_id text REFERENCES eras(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE dynasties SET slug = id WHERE slug IS NULL;

-- ─── 4. Historical Places (Sites, Capitals, Monuments, Universities, Battlefields) ─
CREATE TABLE IF NOT EXISTS places (
  id text PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  alternate_names text[] DEFAULT '{}',
  place_type text NOT NULL CHECK (place_type IN (
    'capital', 'archaeological_site', 'monument', 'university', 'battlefield', 'port', 'sacred_site'
  )),
  region text NOT NULL,
  present_state text,
  present_country text NOT NULL DEFAULT 'India',
  latitude double precision,
  longitude double precision,
  coordinates_verified boolean NOT NULL DEFAULT false,
  period text,
  start_year integer,
  end_year integer,
  description text NOT NULL,
  historical_significance text,
  era_id text REFERENCES eras(id) ON DELETE SET NULL,
  civilization_id text REFERENCES civilizations(id) ON DELETE SET NULL,
  image_url text,
  featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ─── 5. Events enhancements ───────────────────────────────────────────────────
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS end_year integer,
  ADD COLUMN IF NOT EXISTS date_precision text NOT NULL DEFAULT 'year',
  ADD COLUMN IF NOT EXISTS date_display text,
  ADD COLUMN IF NOT EXISTS is_approximate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS event_type text DEFAULT 'historical_milestone',
  ADD COLUMN IF NOT EXISTS era_id text REFERENCES eras(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dynasty_id text REFERENCES dynasties(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS editorial_note text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE events SET slug = id WHERE slug IS NULL;

-- Ensure no year 0 exists in events
UPDATE events SET year = -1 WHERE year = 0;

-- Remove non-historical 'society' category label if present by mapping to 'culture'
UPDATE events SET category = 'culture' WHERE category = 'society';
UPDATE events SET category = 'polity' WHERE category = 'political';

-- ─── 6. Personalities enhancements ────────────────────────────────────────────
ALTER TABLE personalities
  ADD COLUMN IF NOT EXISTS biography text,
  ADD COLUMN IF NOT EXISTS date_precision text DEFAULT 'approximate_year',
  ADD COLUMN IF NOT EXISTS birth_approximate boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS death_approximate boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS era_id text REFERENCES eras(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS primary_dynasty_id text REFERENCES dynasties(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_historical boolean NOT NULL DEFAULT true;

-- Ensure no year 0 in personality dates
UPDATE personalities SET birth_year = NULL WHERE birth_year = 0;
UPDATE personalities SET death_year = NULL WHERE death_year = 0;
UPDATE personalities SET active_start_year = NULL WHERE active_start_year = 0;
UPDATE personalities SET active_end_year = NULL WHERE active_end_year = 0;

-- ─── 7. Evidence Sources enhancements ─────────────────────────────────────────
ALTER TABLE evidence_sources
  ADD COLUMN IF NOT EXISTS author_or_institution text,
  ADD COLUMN IF NOT EXISTS publication_info text,
  ADD COLUMN IF NOT EXISTS url text,
  ADD COLUMN IF NOT EXISTS section_reference text,
  ADD COLUMN IF NOT EXISTS access_date date,
  ADD COLUMN IF NOT EXISTS editorial_note text,
  ADD COLUMN IF NOT EXISTS entity_type text DEFAULT 'event',
  ADD COLUMN IF NOT EXISTS entity_id text;

UPDATE evidence_sources
SET entity_type = 'event', entity_id = event_id
WHERE entity_id IS NULL AND event_id IS NOT NULL;

-- ─── 8. Collections enhancements ──────────────────────────────────────────────
ALTER TABLE collections
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS theme text,
  ADD COLUMN IF NOT EXISTS era_range text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS personality_ids text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS dynasty_ids text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published';

UPDATE collections
SET slug = lower(regexp_replace(trim(title), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE slug IS NULL;

-- ─── 9. Relational Join & Reconciliation Tables ───────────────────────────────
CREATE TABLE IF NOT EXISTS event_personalities (
  event_id text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  personality_id text NOT NULL REFERENCES personalities(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'key_figure',
  PRIMARY KEY (event_id, personality_id)
);

CREATE TABLE IF NOT EXISTS event_dynasties (
  event_id text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  dynasty_id text NOT NULL REFERENCES dynasties(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'ruling_house',
  PRIMARY KEY (event_id, dynasty_id)
);

CREATE TABLE IF NOT EXISTS event_places (
  event_id text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  place_id text NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'location',
  PRIMARY KEY (event_id, place_id)
);

CREATE TABLE IF NOT EXISTS personality_dynasties (
  personality_id text NOT NULL REFERENCES personalities(id) ON DELETE CASCADE,
  dynasty_id text NOT NULL REFERENCES dynasties(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  reign_start_year integer,
  reign_end_year integer,
  PRIMARY KEY (personality_id, dynasty_id)
);

CREATE TABLE IF NOT EXISTS dynasty_places (
  dynasty_id text NOT NULL REFERENCES dynasties(id) ON DELETE CASCADE,
  place_id text NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'center',
  PRIMARY KEY (dynasty_id, place_id)
);

CREATE TABLE IF NOT EXISTS personality_relationships (
  source_id text NOT NULL REFERENCES personalities(id) ON DELETE CASCADE,
  target_id text NOT NULL REFERENCES personalities(id) ON DELETE CASCADE,
  relationship_type text NOT NULL CHECK (relationship_type IN (
    'parent', 'child', 'spouse', 'teacher', 'student', 'predecessor', 'successor', 'contemporary'
  )),
  notes text,
  PRIMARY KEY (source_id, target_id, relationship_type)
);

CREATE TABLE IF NOT EXISTS personality_redirect_map (
  old_id text PRIMARY KEY,
  canonical_id text NOT NULL,
  old_name text,
  reason text NOT NULL,
  reconciled_at timestamptz NOT NULL DEFAULT now()
);

-- ─── 10. Indexes & Full-Text Search ───────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_eras_order ON eras(display_order);
CREATE INDEX IF NOT EXISTS idx_events_slug ON events(slug);
CREATE INDEX IF NOT EXISTS idx_events_era ON events(era_id);
CREATE INDEX IF NOT EXISTS idx_events_dynasty ON events(dynasty_id);
CREATE INDEX IF NOT EXISTS idx_events_featured ON events(featured) WHERE featured = true;
CREATE INDEX IF NOT EXISTS idx_events_fts ON events USING GIN (
  to_tsvector('english', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(location, ''))
);

CREATE INDEX IF NOT EXISTS idx_personalities_era ON personalities(era_id);
CREATE INDEX IF NOT EXISTS idx_personalities_featured ON personalities(featured) WHERE featured = true;
CREATE INDEX IF NOT EXISTS idx_personalities_status ON personalities(status);
CREATE INDEX IF NOT EXISTS idx_personalities_years ON personalities(birth_year, death_year, active_start_year);
CREATE INDEX IF NOT EXISTS idx_personalities_aliases ON personalities USING GIN (search_aliases);
CREATE INDEX IF NOT EXISTS idx_personalities_fts ON personalities USING GIN (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(role, '') || ' ' || coalesce(short_description, '') || ' ' || coalesce(legacy, '') || ' ' || coalesce(famous_for, ''))
);

CREATE INDEX IF NOT EXISTS idx_dynasties_slug ON dynasties(slug);
CREATE INDEX IF NOT EXISTS idx_dynasties_era ON dynasties(era_id);
CREATE INDEX IF NOT EXISTS idx_dynasties_years ON dynasties(start_year, end_year);
CREATE INDEX IF NOT EXISTS idx_dynasties_fts ON dynasties USING GIN (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(founder, '') || ' ' || coalesce(capital, '') || ' ' || coalesce(overview, ''))
);

CREATE INDEX IF NOT EXISTS idx_places_slug ON places(slug);
CREATE INDEX IF NOT EXISTS idx_places_type ON places(place_type);
CREATE INDEX IF NOT EXISTS idx_places_era ON places(era_id);
CREATE INDEX IF NOT EXISTS idx_places_fts ON places USING GIN (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(region, '') || ' ' || coalesce(description, ''))
);

CREATE INDEX IF NOT EXISTS idx_collections_slug ON collections(slug);
CREATE INDEX IF NOT EXISTS idx_evidence_entity ON evidence_sources(entity_type, entity_id);

-- ─── 11. Harden RLS Policies ──────────────────────────────────────────────────
ALTER TABLE eras ENABLE ROW LEVEL SECURITY;
ALTER TABLE places ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_personalities ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_dynasties ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE personality_dynasties ENABLE ROW LEVEL SECURITY;
ALTER TABLE dynasty_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE personality_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE personality_redirect_map ENABLE ROW LEVEL SECURITY;

-- Remove unrestricted anonymous write policies on collections!
DROP POLICY IF EXISTS "public_insert_collections" ON collections;
DROP POLICY IF EXISTS "public_update_collections" ON collections;
DROP POLICY IF EXISTS "public_delete_collections" ON collections;

-- Scope public SELECT policies to published content where status exists
DROP POLICY IF EXISTS "public_read_civilizations" ON civilizations;
CREATE POLICY "public_read_civilizations" ON civilizations FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "public_read_dynasties" ON dynasties;
CREATE POLICY "public_read_dynasties" ON dynasties FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "public_read_personalities" ON personalities;
CREATE POLICY "public_read_personalities" ON personalities FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "public_read_events" ON events;
CREATE POLICY "public_read_events" ON events FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "public_read_collections" ON collections;
CREATE POLICY "public_read_collections" ON collections FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "public_read_eras" ON eras;
CREATE POLICY "public_read_eras" ON eras FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "public_read_places" ON places;
CREATE POLICY "public_read_places" ON places FOR SELECT
  TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "public_read_event_personalities" ON event_personalities;
CREATE POLICY "public_read_event_personalities" ON event_personalities FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_event_dynasties" ON event_dynasties;
CREATE POLICY "public_read_event_dynasties" ON event_dynasties FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_event_places" ON event_places;
CREATE POLICY "public_read_event_places" ON event_places FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_personality_dynasties" ON personality_dynasties;
CREATE POLICY "public_read_personality_dynasties" ON personality_dynasties FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_dynasty_places" ON dynasty_places;
CREATE POLICY "public_read_dynasty_places" ON dynasty_places FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_personality_relationships" ON personality_relationships;
CREATE POLICY "public_read_personality_relationships" ON personality_relationships FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_personality_redirect_map" ON personality_redirect_map;
CREATE POLICY "public_read_personality_redirect_map" ON personality_redirect_map FOR SELECT
  TO anon, authenticated USING (true);
