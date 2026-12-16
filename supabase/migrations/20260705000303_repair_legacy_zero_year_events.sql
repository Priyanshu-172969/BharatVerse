/*
# Phase C.3: Targeted Repair of Legacy Zero-Year Events Falsely Mapped to -1 (1 BCE)

Background:
- `20260704000001_audit_and_relational_schema.sql` executed `UPDATE events SET year = -1 WHERE year = 0;`,
  conflating unknown/legacy-zero event dates with the historical year 1 BCE (-1).
- Subsequent migration `20260705000001_schema_uniqueness_chronology_evidence.sql` converted remaining
  `year = 0` values to `NULL`, but could not retrospectively distinguish genuine 1 BCE rows from rows
  already rewritten to `-1`.

Strict Repair Policy (Zero Heuristic Guessing & Idempotent):
1. NEVER globally convert `year = -1` to `NULL`.
2. NEVER infer an unknown date merely because `date_display` is NULL/blank, `date_precision = 'unknown'`,
   or an event falls inside a broad historical era. A genuine 1 BCE event may carry incomplete metadata.
3. Preserve all genuine `1 BCE` rows (both explicit `1 BCE` rows and incomplete-metadata `1 BCE` rows).
4. Convert `year = -1` -> `NULL` ONLY when established by:
   a) An audited entry in `legacy_confirmed_unknown_events` (backed by migration/backup evidence), OR
   b) An explicit unknown-date marker in `date_display` (e.g. 'Unknown', 'Undated', 'Date unknown') without `1 BCE` text.
5. Leave every ambiguous `year = -1` row untouched and record it once in `event_chronology_repair_log`
   for human review, ensuring repeat execution is completely idempotent.
6. Preserve the strict no-year-zero invariant (`year = 0` / `end_year = 0` -> `NULL`).
*/

CREATE TABLE IF NOT EXISTS event_chronology_repair_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text NOT NULL,
  title text NOT NULL,
  previous_year integer,
  previous_date_display text,
  previous_date_precision text,
  repair_action text NOT NULL,
  repaired_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS legacy_confirmed_unknown_events (
  event_id text PRIMARY KEY,
  evidence_note text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE event_chronology_repair_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE legacy_confirmed_unknown_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON event_chronology_repair_log FROM anon, authenticated;
REVOKE ALL ON legacy_confirmed_unknown_events FROM anon, authenticated;

-- Re-usable transactional repair routine (can be re-invoked safely on verified allowlist updates)
CREATE OR REPLACE FUNCTION pg_temp.repair_confirmed_legacy_zero_events()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_row events%ROWTYPE;
  v_is_explicit_1bce boolean;
  v_is_in_verified_allowlist boolean;
  v_has_explicit_unknown_label boolean;
  v_note text;
BEGIN
  FOR v_row IN SELECT * FROM events WHERE year = -1 LOOP
    v_is_explicit_1bce := (
      coalesce(v_row.date_display, '') ~* '\m1\s*B\.?C\.?E?\M'
      OR coalesce(v_row.title, '') ~* '\m1\s*B\.?C\.?E?\M'
      OR coalesce(v_row.summary, '') ~* '\m1\s*B\.?C\.?E?\M'
    );

    SELECT EXISTS (
      SELECT 1 FROM legacy_confirmed_unknown_events l WHERE l.event_id = v_row.id
    ) INTO v_is_in_verified_allowlist;

    v_has_explicit_unknown_label := (
      NOT v_is_explicit_1bce
      AND coalesce(v_row.date_display, '') ~* '^(unknown|undated|uncertain|date\s+unknown|tbd|n/?a)\M'
    );

    IF NOT v_is_explicit_1bce AND (v_is_in_verified_allowlist OR v_has_explicit_unknown_label) THEN
      IF NOT EXISTS (
        SELECT 1 FROM event_chronology_repair_log l
        WHERE l.event_id = v_row.id AND l.repair_action = 'restored_confirmed_unknown_year_to_null'
      ) THEN
        INSERT INTO event_chronology_repair_log (
          event_id, title, previous_year, previous_date_display, previous_date_precision, repair_action
        ) VALUES (
          v_row.id, v_row.title, v_row.year, v_row.date_display, v_row.date_precision, 'restored_confirmed_unknown_year_to_null'
        );
      END IF;

      v_note := 'Repaired confirmed legacy zero-year conversion back to NULL (unknown chronology).';
      UPDATE events SET
        year = NULL,
        date_precision = 'unknown',
        date_display = COALESCE(NULLIF(btrim(date_display), ''), 'Date uncertain'),
        is_approximate = true,
        editorial_note = CASE
          WHEN strpos(coalesce(editorial_note, ''), v_note) > 0 THEN editorial_note
          ELSE concat_ws(' | ', NULLIF(editorial_note, ''), v_note)
        END,
        updated_at = now()
      WHERE id = v_row.id;

    ELSIF NOT v_is_explicit_1bce THEN
      -- Ambiguous row (including incomplete metadata / NULL date_display): do NOT coerce year = -1 -> NULL.
      IF NOT EXISTS (
        SELECT 1 FROM event_chronology_repair_log l
        WHERE l.event_id = v_row.id AND l.repair_action = 'flagged_ambiguous_1bce_review'
      ) THEN
        INSERT INTO event_chronology_repair_log (
          event_id, title, previous_year, previous_date_display, previous_date_precision, repair_action
        ) VALUES (
          v_row.id, v_row.title, v_row.year, v_row.date_display, v_row.date_precision, 'flagged_ambiguous_1bce_review'
        );
      END IF;

      v_note := 'Verify whether year = -1 represents genuine 1 BCE or legacy unknown-date conversion.';
      UPDATE events SET
        editorial_note = CASE
          WHEN strpos(coalesce(editorial_note, ''), v_note) > 0 THEN editorial_note
          ELSE concat_ws(' | ', NULLIF(editorial_note, ''), v_note)
        END,
        updated_at = now()
      WHERE id = v_row.id;
    END IF;
  END LOOP;
END;
$$;

SELECT pg_temp.repair_confirmed_legacy_zero_events();

-- Enforce no historical year zero in numeric chronology
UPDATE events SET year = NULL, date_precision = 'unknown' WHERE year = 0;
UPDATE events SET end_year = NULL WHERE end_year = 0;
