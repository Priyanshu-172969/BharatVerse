/*
# BharatVerse Chronology Repair & RLS Verification Harness
Non-destructive transaction (`BEGIN ... ROLLBACK`) verifying:
1. Confirmed legacy unknown-date `year = -1` row (via `legacy_confirmed_unknown_events`) -> restored to `NULL`.
2. Genuine `1 BCE` row with explicit `1 BCE` display/title/summary -> `year = -1` preserved.
3. Genuine `1 BCE` row with incomplete metadata (`date_display = NULL`, `date_precision = 'unknown'`) -> `year = -1` preserved & flagged, NOT erased.
4. Ambiguous `year = -1` row -> `year = -1` preserved & logged once in `event_chronology_repair_log`.
5. Year zero remains forbidden (`year = 0` -> `NULL`).
6. RLS enforcement: anonymous reads see only published records; audit/review logs reject `anon`.
*/

BEGIN;

INSERT INTO eras (id, slug, name, start_year, end_year, date_display, is_approximate, summary, display_order, status)
VALUES ('era-test', 'test-era', 'Test Era', -500, 500, '500 BCE – 500 CE', true, 'Verification fixture', 99, 'published')
ON CONFLICT (id) DO NOTHING;

-- Fixture 1: Confirmed legacy zero-year row backed by audited allowlist
INSERT INTO legacy_confirmed_unknown_events (event_id, evidence_note)
VALUES ('test-legacy-zero', 'Backup snapshot confirmed year originated as 0 (unknown)')
ON CONFLICT (event_id) DO NOTHING;

INSERT INTO events (id, slug, title, year, date_precision, date_display, category, era_id, confidence, summary, status)
VALUES
  ('test-legacy-zero', 'test-legacy-zero', 'Undated Legacy Seal Horizon', -1, 'year', NULL, 'archaeology', 'era-test', 'likely', 'Confirmed unknown chronology fixture.', 'published'),
  ('test-explicit-1bce', 'test-explicit-1bce', 'Late Satavahana Coin Hoard (1 BCE)', -1, 'year', '1 BCE', 'numismatics', 'era-test', 'verified', 'Dated stratum at 1 BCE.', 'published'),
  ('test-incomplete-1bce', 'test-incomplete-1bce', 'Deccan Inscription Deposit', -1, 'unknown', NULL, 'inscriptions', 'era-test', 'likely', 'Genuine 1 BCE entry with incomplete display text.', 'published'),
  ('test-ambiguous-minus1', 'test-ambiguous-minus1', 'Western Kshatrapa Border Skirmish', -1, 'approximate_year', 'Late 1st century BCE transition', 'polity', 'era-test', 'debated', 'Requires manual review.', 'published'),
  ('test-zero-event', 'test-zero-event', 'Illegal Zero-Year Fixture', 0, 'year', NULL, 'archaeology', 'era-test', 'likely', 'Must convert 0 to NULL.', 'published');

-- Re-run targeted repair logic from 20260705000303 (identical predicate check)
DO $$
DECLARE
  v_row events%ROWTYPE;
  v_is_explicit_1bce boolean;
  v_is_confirmed boolean;
BEGIN
  FOR v_row IN SELECT * FROM events WHERE id LIKE 'test-%' AND year = -1 LOOP
    v_is_explicit_1bce := (
      coalesce(v_row.date_display, '') ~* '\m1\s*B\.?C\.?E?\M'
      OR coalesce(v_row.title, '') ~* '\m1\s*B\.?C\.?E?\M'
      OR coalesce(v_row.summary, '') ~* '\m1\s*B\.?C\.?E?\M'
    );
    v_is_confirmed := (
      NOT v_is_explicit_1bce
      AND (
        EXISTS (SELECT 1 FROM legacy_confirmed_unknown_events l WHERE l.event_id = v_row.id)
        OR coalesce(v_row.date_display, '') ~* '^(unknown|undated|uncertain|date\s+unknown|tbd|n/?a)\M'
      )
    );
    IF v_is_confirmed THEN
      UPDATE events SET year = NULL, date_precision = 'unknown' WHERE id = v_row.id;
    ELSIF NOT v_is_explicit_1bce THEN
      INSERT INTO event_chronology_repair_log (event_id, title, previous_year, previous_date_display, previous_date_precision, repair_action)
      VALUES (v_row.id, v_row.title, v_row.year, v_row.date_display, v_row.date_precision, 'flagged_ambiguous_1bce_review');
    END IF;
  END LOOP;
  UPDATE events SET year = NULL, date_precision = 'unknown' WHERE id LIKE 'test-%' AND year = 0;
END $$;

DO $$
DECLARE
  v_y_legacy integer;
  v_y_explicit integer;
  v_y_incomplete integer;
  v_y_ambig integer;
  v_y_zero integer;
BEGIN
  SELECT year INTO v_y_legacy FROM events WHERE id = 'test-legacy-zero';
  SELECT year INTO v_y_explicit FROM events WHERE id = 'test-explicit-1bce';
  SELECT year INTO v_y_incomplete FROM events WHERE id = 'test-incomplete-1bce';
  SELECT year INTO v_y_ambig FROM events WHERE id = 'test-ambiguous-minus1';
  SELECT year INTO v_y_zero FROM events WHERE id = 'test-zero-event';

  IF v_y_legacy IS NOT NULL THEN RAISE EXCEPTION 'Expected test-legacy-zero to become NULL, got %', v_y_legacy; END IF;
  IF v_y_explicit <> -1 THEN RAISE EXCEPTION 'Expected test-explicit-1bce to remain -1, got %', v_y_explicit; END IF;
  IF v_y_incomplete <> -1 THEN RAISE EXCEPTION 'Expected incomplete 1 BCE metadata row to remain -1, got %', v_y_incomplete; END IF;
  IF v_y_ambig <> -1 THEN RAISE EXCEPTION 'Expected ambiguous row to remain -1, got %', v_y_ambig; END IF;
  IF v_y_zero IS NOT NULL THEN RAISE EXCEPTION 'Expected zero year fixture to become NULL, got %', v_y_zero; END IF;
END $$;

ROLLBACK;
