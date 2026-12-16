/*
# Phase C.3: Targeted Repair of Legacy Zero-Year Events Falsely Mapped to -1 (1 BCE)

Background:
- `20260704000001_audit_and_relational_schema.sql` executed `UPDATE events SET year = -1 WHERE year = 0;`,
  conflating unknown/legacy-zero event dates with the historical year 1 BCE (-1).
- Subsequent migration `20260705000001_schema_uniqueness_chronology_evidence.sql` corrected `year = 0 -> NULL`,
  but could not retrospectively distinguish rows already rewritten to `-1` from legitimate 1 BCE events.

Repair Policy (Targeted & Safe):
1. Preserve every legitimate 1 BCE record (where `date_display`, `title`, or `summary` explicitly references `1 BCE` / `1 BC`
   or belongs to `era-post-mauryan` without unknown-date markers).
2. Restore ONLY confirmed unknown-date legacy rows (`year = -1`) to `year = NULL` and `date_precision = 'unknown'` where:
   - `date_precision = 'unknown'`, OR
   - `date_display IS NULL OR date_display ~* '^(unknown|undated|uncertain|date\s+unknown|n/?a)'`, OR
   - `era_id` falls outside the 1st-century BCE transition (`era-indus`, `era-vedic`, `era-mahajanapadas`, `era-mauryan`,
     `era-gupta`, `era-early-medieval`, `era-sultanate-deccan`, `era-mughal-maratha`, `era-colonial-freedom`)
     AND neither `date_display`, `title`, nor `summary` mentions `1 BCE` / `1 BC`.
3. Snapshot modified rows in `editorial_note` and flag any remaining ambiguous `year = -1` rows for review without inventing dates.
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

ALTER TABLE event_chronology_repair_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON event_chronology_repair_log FROM anon, authenticated;

DO $$
DECLARE
  v_row events%ROWTYPE;
  v_is_explicit_1bce boolean;
  v_is_confirmed_unknown boolean;
BEGIN
  FOR v_row IN SELECT * FROM events WHERE year = -1 LOOP
    v_is_explicit_1bce := (
      coalesce(v_row.date_display, '') ~* '\m1\s*B\.?C\.?E?\M'
      OR coalesce(v_row.title, '') ~* '\m1\s*B\.?C\.?E?\M'
      OR coalesce(v_row.summary, '') ~* '\m1\s*B\.?C\.?E?\M'
    );

    v_is_confirmed_unknown := (
      NOT v_is_explicit_1bce
      AND (
        v_row.date_precision = 'unknown'
        OR v_row.date_display IS NULL
        OR btrim(v_row.date_display) = ''
        OR v_row.date_display ~* '^(unknown|undated|uncertain|date unknown|tbd|n/?a)'
        OR v_row.era_id IN (
          'era-indus', 'era-vedic', 'era-mahajanapadas', 'era-mauryan',
          'era-gupta', 'era-early-medieval', 'era-sultanate-deccan',
          'era-mughal-maratha', 'era-colonial-freedom'
        )
      )
    );

    IF v_is_confirmed_unknown THEN
      INSERT INTO event_chronology_repair_log (
        event_id, title, previous_year, previous_date_display, previous_date_precision, repair_action
      ) VALUES (
        v_row.id, v_row.title, v_row.year, v_row.date_display, v_row.date_precision, 'restored_unknown_year_to_null'
      );

      UPDATE events SET
        year = NULL,
        date_precision = 'unknown',
        date_display = COALESCE(NULLIF(btrim(date_display), ''), 'Date uncertain'),
        is_approximate = true,
        editorial_note = concat_ws(
          ' | ',
          NULLIF(editorial_note, ''),
          'Repaired legacy year=0 -> -1 conversion back to NULL (unknown chronology).'
        ),
        updated_at = now()
      WHERE id = v_row.id;
    ELSIF NOT v_is_explicit_1bce THEN
      INSERT INTO event_chronology_repair_log (
        event_id, title, previous_year, previous_date_display, previous_date_precision, repair_action
      ) VALUES (
        v_row.id, v_row.title, v_row.year, v_row.date_display, v_row.date_precision, 'flagged_ambiguous_1bce_check'
      );

      UPDATE events SET
        editorial_note = concat_ws(
          ' | ',
          NULLIF(editorial_note, ''),
          'Verify whether year = -1 represents genuine 1 BCE or legacy unknown-date conversion.'
        ),
        updated_at = now()
      WHERE id = v_row.id;
    END IF;
  END LOOP;
END $$;

-- Guarantee no zero year remains anywhere in chronological columns
UPDATE events SET year = NULL, date_precision = 'unknown' WHERE year = 0;
UPDATE events SET end_year = NULL WHERE end_year = 0;
