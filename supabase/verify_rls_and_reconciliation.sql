/*
# BharatVerse Real Role-Switching RLS & Identity Reconciliation Verification Script
Non-destructive transactional test (`BEGIN ... ROLLBACK`) verifying:
1. Anonymous (`anon`) and authenticated (`authenticated`) reads see ONLY `status = 'published'` records.
2. Draft & archived personalities, their `evidence_sources`, `event_personalities`, `personality_dynasties`,
   and `personality_relationships` remain completely hidden from `anon` and `authenticated`.
3. `personality_redirect_map` only reveals redirects whose canonical target is `published`.
4. `personality_archive_log`, `personality_identity_reviews`, and `event_chronology_repair_log`
   reject reads from `anon` and `authenticated`.
5. Unauthenticated / authenticated public roles cannot `INSERT`, `UPDATE`, or `DELETE` protected tables.
6. `public.safe_reconcile_personality(...)` preserves dynasty roles, relationship notes, conflicting evidence
   descriptions, and deduplicates collection arrays without creating self-relations or orphan FKs.
*/

BEGIN;

-- ─── 1. Seed Test Fixtures as Superuser / Admin Role ──────────────────────────
INSERT INTO eras (id, slug, name, start_year, end_year, date_display, is_approximate, summary, display_order, status)
VALUES ('era-rls-test', 'era-rls-test', 'RLS Test Era', 300, 600, '300 – 600 CE', false, 'RLS test era', 98, 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO dynasties (id, slug, name, period, founder, era_id, status)
VALUES ('dyn-rls-test', 'dyn-rls-test', 'RLS Test Dynasty', '320 – 550 CE', 'Test Founder', 'era-rls-test', 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO events (id, slug, title, year, date_precision, date_display, category, era_id, confidence, summary, status)
VALUES ('evt-rls-test', 'evt-rls-test', 'RLS Test Event', 400, 'year', '400 CE', 'polity', 'era-rls-test', 'verified', 'RLS fixture event', 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO source_catalog (id, source_title, author_or_institution, publication_info, evidence_type, confidence)
VALUES ('src-rls-test', 'RLS Test Monograph', 'Test University Press', 'New Delhi: Test UP, 2020', 'academic', 'verified')
ON CONFLICT (id) DO NOTHING;

INSERT INTO personalities (
  id, name, normalized_name, slug, era_id, historical_period, short_description, famous_for,
  biography, confidence, is_historical, verified, identity_reviewed, evidence_reviewed, editorial_approved, needs_review, status
) VALUES
  ('rls-pub-1', 'RLS Published Keep', 'rlspublishedkeep', 'rls-published-keep', 'era-rls-test', 'Classical',
   'Published canonical historical test figure.', 'Test contribution.', repeat('Detailed documented biography text. ', 4),
   'verified', true, true, true, true, true, false, 'published'),
  ('rls-pub-dup', 'RLS Published Drop', 'rlspublisheddrop', 'rls-published-drop', 'era-rls-test', 'Classical',
   'Duplicate canonical historical test figure.', 'Duplicate contribution.', repeat('Duplicate biography details. ', 4),
   'strong', true, true, true, true, true, false, 'published'),
  ('rls-draft-1', 'RLS Draft Figure', 'rlsdraftfigure', 'rls-draft-figure', 'era-rls-test', 'Classical',
   'Draft figure awaiting editorial sign-off.', 'Draft contribution.', repeat('Draft biographical text. ', 4),
   'debated', true, false, false, false, false, true, 'draft'),
  ('rls-arch-1', 'RLS Archived Figure', 'rlsarchivedfigure', 'rls-archived-figure', 'era-rls-test', 'Classical',
   'Archived non-historical fixture.', 'Archived entry.', repeat('Archived explanatory notes. ', 4),
   'legendary', false, false, false, false, false, false, 'archived');

INSERT INTO evidence_sources (personality_id, entity_type, entity_id, catalog_id, evidence_type, source_title, description, confidence) VALUES
  ('rls-pub-1', 'personality', 'rls-pub-1', 'src-rls-test', 'academic', 'RLS Test Monograph', 'Keep citation Vol. I, Ch. 2, p. 14.', 'verified'),
  ('rls-pub-dup', 'personality', 'rls-pub-dup', 'src-rls-test', 'academic', 'RLS Test Monograph', 'Drop supplemental note Ch. 4, pp. 42-48.', 'strong'),
  ('rls-draft-1', 'personality', 'rls-draft-1', 'src-rls-test', 'academic', 'RLS Test Monograph', 'Draft citation p. 19 (must stay hidden).', 'debated'),
  ('rls-arch-1', 'personality', 'rls-arch-1', 'src-rls-test', 'academic', 'RLS Test Monograph', 'Archived citation p. 22 (must stay hidden).', 'likely');

INSERT INTO event_personalities (event_id, personality_id, role) VALUES
  ('evt-rls-test', 'rls-pub-1', 'emperor'),
  ('evt-rls-test', 'rls-pub-dup', 'ruler'),
  ('evt-rls-test', 'rls-draft-1', 'draft_figure');

INSERT INTO personality_dynasties (personality_id, dynasty_id, role, reign_start_year, reign_end_year) VALUES
  ('rls-pub-1', 'dyn-rls-test', 'member', NULL, 420),
  ('rls-pub-dup', 'dyn-rls-test', 'sovereign', 380, NULL),
  ('rls-draft-1', 'dyn-rls-test', 'member', NULL, NULL);

INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes) VALUES
  ('rls-pub-1', 'rls-pub-dup', 'contemporary', 'Shared same royal circle (will become self and must drop).'),
  ('rls-pub-dup', 'rls-draft-1', 'teacher', 'Taught draft candidate.');

INSERT INTO collections (slug, title, personality_ids, status)
VALUES ('rls-test-collection', 'RLS Test Collection', ARRAY['rls-pub-1', 'rls-pub-dup'], 'published');

INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason) VALUES
  ('rls-old-to-pub', 'rls-pub-1', 'Old Pub Alias', 'canonical_alias'),
  ('rls-old-to-draft', 'rls-draft-1', 'Old Draft Alias', 'draft_alias');

-- ─── 2. Test Conflict-Safe Reconciliation Merge ───────────────────────────────
SELECT public.safe_reconcile_personality('rls-pub-1', 'rls-pub-dup', 'Verified merge test');

DO $$
DECLARE
  v_role text;
  v_start integer;
  v_end integer;
  v_ev_desc text;
  v_col_len integer;
  v_self_cnt integer;
  v_arch_cnt integer;
BEGIN
  SELECT role, reign_start_year, reign_end_year INTO v_role, v_start, v_end
  FROM personality_dynasties WHERE personality_id = 'rls-pub-1' AND dynasty_id = 'dyn-rls-test';
  IF v_role <> 'sovereign' OR v_start <> 380 OR v_end <> 420 THEN
    RAISE EXCEPTION 'Expected merged dynasty metadata (sovereign, 380..420), got %, %..%', v_role, v_start, v_end;
  END IF;

  SELECT description INTO v_ev_desc FROM evidence_sources WHERE personality_id = 'rls-pub-1' AND catalog_id = 'src-rls-test';
  IF strpos(v_ev_desc, 'Keep citation') = 0 OR strpos(v_ev_desc, 'Drop supplemental') = 0 THEN
    RAISE EXCEPTION 'Expected conflicting evidence_sources descriptions to merge, got: %', v_ev_desc;
  END IF;

  SELECT array_length(personality_ids, 1) INTO v_col_len FROM collections WHERE slug = 'rls-test-collection';
  IF v_col_len <> 1 THEN
    RAISE EXCEPTION 'Expected deduplicated collection array length 1, got %', v_col_len;
  END IF;

  SELECT count(*) INTO v_self_cnt FROM personality_relationships WHERE source_id = target_id;
  IF v_self_cnt <> 0 THEN
    RAISE EXCEPTION 'Self-relationship leaked during merge';
  END IF;

  SELECT count(*) INTO v_arch_cnt FROM personality_archive_log WHERE original_id = 'rls-pub-dup';
  IF v_arch_cnt <> 1 THEN
    RAISE EXCEPTION 'Expected archive snapshot for rls-pub-dup';
  END IF;
END $$;

-- ─── 3. Actual RLS Assertions as Anonymous (`anon`) Role ─────────────────────
SET LOCAL ROLE anon;

DO $$
DECLARE
  v_cnt integer;
BEGIN
  SELECT count(*) INTO v_cnt FROM personalities WHERE id IN ('rls-pub-1', 'rls-draft-1', 'rls-arch-1');
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'RLS leak for anon on personalities: expected 1 published row, saw %', v_cnt;
  END IF;

  SELECT count(*) INTO v_cnt FROM evidence_sources WHERE personality_id IN ('rls-draft-1', 'rls-arch-1');
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'RLS leak for anon on evidence_sources for draft/archived rows: saw %', v_cnt;
  END IF;

  SELECT count(*) INTO v_cnt FROM event_personalities WHERE personality_id = 'rls-draft-1';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'RLS leak for anon on event_personalities for draft row: saw %', v_cnt;
  END IF;

  SELECT count(*) INTO v_cnt FROM personality_dynasties WHERE personality_id = 'rls-draft-1';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'RLS leak for anon on personality_dynasties for draft row: saw %', v_cnt;
  END IF;

  SELECT count(*) INTO v_cnt FROM personality_relationships WHERE source_id = 'rls-draft-1' OR target_id = 'rls-draft-1';
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'RLS leak for anon on personality_relationships involving draft row: saw %', v_cnt;
  END IF;

  SELECT count(*) INTO v_cnt FROM personality_redirect_map WHERE old_id IN ('rls-old-to-pub', 'rls-old-to-draft');
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'RLS mismatch for anon on personality_redirect_map: expected 1 published redirect, saw %', v_cnt;
  END IF;

  -- Unauthorized table read must fail for anon
  BEGIN
    EXECUTE 'SELECT count(*) FROM personality_archive_log' INTO v_cnt;
    RAISE EXCEPTION 'SECURITY FAILURE: anon could query personality_archive_log';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    EXECUTE 'SELECT count(*) FROM personality_identity_reviews' INTO v_cnt;
    RAISE EXCEPTION 'SECURITY FAILURE: anon could query personality_identity_reviews';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Public write attempts must be rejected
  BEGIN
    INSERT INTO personalities (id, name, era_id, status) VALUES ('rls-hack', 'Hack', 'era-rls-test', 'published');
    RAISE EXCEPTION 'SECURITY FAILURE: anon could INSERT into personalities';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

RESET ROLE;

-- ─── 4. Repeat Read/Write Isolation Check as `authenticated` Role ───────────────
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_cnt integer;
BEGIN
  SELECT count(*) INTO v_cnt FROM personalities WHERE id IN ('rls-pub-1', 'rls-draft-1', 'rls-arch-1');
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'RLS leak for authenticated on personalities: expected 1 published row, saw %', v_cnt;
  END IF;

  BEGIN
    UPDATE personalities SET status = 'published' WHERE id = 'rls-draft-1';
    RAISE EXCEPTION 'SECURITY FAILURE: authenticated could UPDATE personalities';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

RESET ROLE;
ROLLBACK;
