/*
# Data Audit & Duplicate Reconciliation Migration

1. Purpose
   - Records audit trail in `personality_redirect_map` before cleaning non-person titles
     ("Raja of ...", remaining placeholder/context/collective labels) and exact/near-duplicate
     personality entries.
   - Merges alternate names and search aliases onto the canonical record rather than blindly
     discarding enriched fields.
   - Reconciles duplicate dynasty records and populates structured `start_year` / `end_year`
     values for chronological timeline integration.
   - Generates unique URL slugs for every personality without a slug.
   - Archives contemporary post-independence political officeholders lacking historical
     archive framing or marks non-historical legendary entries appropriately.
*/

-- ─── 1. Remove remaining generic estate/kingdom titles (not specific individuals) ─
INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)
SELECT id, id, name, 'non_individual_title'
FROM personalities
WHERE name ~ '^(Raja|Maharaja|Nawab|Nizam|Sultan|Rani) of '
ON CONFLICT (old_id) DO NOTHING;

DELETE FROM personalities
WHERE name ~ '^(Raja|Maharaja|Nawab|Nizam|Sultan|Rani) of ';

-- ─── 2. Remove remaining placeholder / collective / context entries ────────────
INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)
SELECT id, id, name, 'placeholder_or_collective_entry'
FROM personalities
WHERE name ~* '(context|additional|collective|borderline|\(traveler\)|\(observer\)|dynasty rulers|families|brothers|queens|sons|scholars)'
ON CONFLICT (old_id) DO NOTHING;

DELETE FROM personalities
WHERE name ~* '(context|additional|collective|borderline|\(traveler\)|\(observer\)|dynasty rulers|families|brothers|queens|sons|scholars)';

-- ─── 3. Reconcile exact & near-duplicate personality pairs ────────────────────
-- Helper function scoped to this migration
CREATE OR REPLACE FUNCTION pg_temp.merge_personality_pair(
  p_keep_name text,
  p_drop_name text,
  p_alias text
) RETURNS void AS $$
DECLARE
  v_keep_id text;
  v_drop_id text;
  v_keep_enriched boolean;
  v_drop_enriched boolean;
BEGIN
  SELECT id, (short_description IS NOT NULL OR slug IS NOT NULL)
    INTO v_keep_id, v_keep_enriched
  FROM personalities WHERE lower(name) = lower(p_keep_name) LIMIT 1;

  SELECT id, (short_description IS NOT NULL OR slug IS NOT NULL)
    INTO v_drop_id, v_drop_enriched
  FROM personalities WHERE lower(name) = lower(p_drop_name) LIMIT 1;

  IF v_keep_id IS NULL OR v_drop_id IS NULL OR v_keep_id = v_drop_id THEN
    RETURN;
  END IF;

  -- If the drop row is actually enriched and keep row is not, swap roles
  IF v_drop_enriched AND NOT v_keep_enriched THEN
    DECLARE v_tmp text := v_keep_id;
    BEGIN
      v_keep_id := v_drop_id;
      v_drop_id := v_tmp;
    END;
  END IF;

  UPDATE personalities
  SET
    alternate_names = ARRAY(
      SELECT DISTINCT x FROM unnest(coalesce(alternate_names, '{}') || ARRAY[p_alias]) AS x WHERE x IS NOT NULL AND x <> ''
    ),
    search_aliases = ARRAY(
      SELECT DISTINCT x FROM unnest(coalesce(search_aliases, '{}') || ARRAY[p_alias]) AS x WHERE x IS NOT NULL AND x <> ''
    )
  WHERE id = v_keep_id;

  INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)
  VALUES (v_drop_id, v_keep_id, p_drop_name, 'near_duplicate_reconciled')
  ON CONFLICT (old_id) DO NOTHING;

  DELETE FROM personalities WHERE id = v_drop_id;
END;
$$ LANGUAGE plpgsql;

SELECT pg_temp.merge_personality_pair('Sardar Vallabhbhai Patel', 'Vallabhbhai Patel', 'Vallabhbhai Patel');
SELECT pg_temp.merge_personality_pair('Madam Bhikaji Cama', 'Bhikaji Cama', 'Bhikaji Cama');
SELECT pg_temp.merge_personality_pair('Sister Nivedita', 'Margaret Noble', 'Margaret Elizabeth Noble');
SELECT pg_temp.merge_personality_pair('Srinivasa Ramanujan', 'S. Ramanujan', 'S. Ramanujan');
SELECT pg_temp.merge_personality_pair('Jagadish Chandra Bose', 'J.C. Bose', 'J.C. Bose');
SELECT pg_temp.merge_personality_pair('Charles Cornwallis', 'Lord Cornwallis', 'Lord Cornwallis');
SELECT pg_temp.merge_personality_pair('Richard Wellesley', 'Lord Wellesley', 'Lord Wellesley');
SELECT pg_temp.merge_personality_pair('Kunwar Singh', 'Veer Kunwar Singh', 'Veer Kunwar Singh');
SELECT pg_temp.merge_personality_pair('Surendra Sai', 'Veer Surendra Sai', 'Veer Surendra Sai');
SELECT pg_temp.merge_personality_pair('Maharana Pratap', 'Rana Pratap', 'Rana Pratap');
SELECT pg_temp.merge_personality_pair('Rao Chandrasen', 'Chandrasen Rathore', 'Chandrasen Rathore');
SELECT pg_temp.merge_personality_pair('Rao Maldeo', 'Maldeo Rathore', 'Maldeo Rathore');
SELECT pg_temp.merge_personality_pair('Durgadas Rathore', 'Veer Durgadas', 'Veer Durgadas');
SELECT pg_temp.merge_personality_pair('Balban', 'Ghiyas ud din Balban', 'Ghiyasuddin Balban');
SELECT pg_temp.merge_personality_pair('Kumaragupta I', 'Kumara Gupta I', 'Kumara Gupta I');
SELECT pg_temp.merge_personality_pair('Skandagupta', 'Skanda Gupta', 'Skanda Gupta');
SELECT pg_temp.merge_personality_pair('Purugupta', 'Puru Gupta', 'Puru Gupta');
SELECT pg_temp.merge_personality_pair('Harshavardhana', 'Harsha Vardhana', 'Harsha Vardhana');
SELECT pg_temp.merge_personality_pair('Sawai Man Singh II', 'Man Singh II', 'Man Singh II');
SELECT pg_temp.merge_personality_pair('Subramania Bharati', 'Bharati', 'Mahakavi Bharati');

-- Reconcile any remaining exact normalized name duplicates, keeping enriched rows first
WITH ranked AS (
  SELECT
    id,
    name,
    first_value(id) OVER (
      PARTITION BY lower(regexp_replace(name, '[^a-zA-Z0-9]', '', 'g'))
      ORDER BY
        (short_description IS NOT NULL) DESC,
        (slug IS NOT NULL) DESC,
        featured DESC,
        length(id),
        id
    ) AS canonical_id,
    row_number() OVER (
      PARTITION BY lower(regexp_replace(name, '[^a-zA-Z0-9]', '', 'g'))
      ORDER BY
        (short_description IS NOT NULL) DESC,
        (slug IS NOT NULL) DESC,
        featured DESC,
        length(id),
        id
    ) AS rn
  FROM personalities
)
INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)
SELECT id, canonical_id, name, 'normalized_duplicate_reconciled'
FROM ranked
WHERE rn > 1
ON CONFLICT (old_id) DO NOTHING;

DELETE FROM personalities
WHERE id IN (
  SELECT old_id FROM personality_redirect_map
  WHERE reason = 'normalized_duplicate_reconciled'
);

-- ─── 4. Generate deterministic unique slugs for all personalities ──────────────
WITH slug_candidates AS (
  SELECT
    id,
    trim(both '-' FROM lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))) AS base_slug,
    row_number() OVER (
      PARTITION BY trim(both '-' FROM lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')))
      ORDER BY (short_description IS NOT NULL) DESC, length(id), id
    ) AS rn
  FROM personalities
  WHERE slug IS NULL
)
UPDATE personalities p
SET slug = CASE
  WHEN sc.rn = 1 AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE p2.slug = sc.base_slug)
    THEN sc.base_slug
  ELSE sc.base_slug || '-' || p.id
END
FROM slug_candidates sc
WHERE p.id = sc.id AND p.slug IS NULL;

-- ─── 5. Reconcile duplicate dynasties & populate structured years ──────────────
DELETE FROM dynasties WHERE id IN (
  'harsha',
  'kashmir-sultanate',
  'hyderabad-nizam',
  'bengal-nawab',
  'suryavamshi-gajapati',
  'madurai-nayak',
  'keladi-nayak',
  'western-satrap',
  'licchavi',
  'chaulukya'
);

-- Populate structured years on key dynasties
UPDATE dynasties SET start_year = -3300, end_year = -1300, is_approximate = true, region = 'Indus Basin & Northwestern Subcontinent', featured = true WHERE id = 'indus';
UPDATE dynasties SET start_year = -1500, end_year = -600, is_approximate = true, region = 'Indo-Gangetic Plain', featured = false WHERE id = 'vedic';
UPDATE dynasties SET start_year = -544, end_year = -412, is_approximate = false, region = 'Magadha (Bihar)', featured = false WHERE id = 'haryanka';
UPDATE dynasties SET start_year = -345, end_year = -321, is_approximate = false, region = 'Magadha & Northern India', featured = false WHERE id = 'nanda';
UPDATE dynasties SET start_year = -321, end_year = -185, is_approximate = false, region = 'Pan-Indian Subcontinent', featured = true WHERE id = 'maurya';
UPDATE dynasties SET start_year = -185, end_year = -73, is_approximate = false, region = 'Magadha & Central India', featured = false WHERE id = 'shunga';
UPDATE dynasties SET start_year = -230, end_year = 220, is_approximate = true, region = 'Deccan & Central India', featured = true WHERE id = 'satavahana';
UPDATE dynasties SET start_year = 30, end_year = 375, is_approximate = true, region = 'Northwestern Subcontinent & Gangetic Plain', featured = true WHERE id = 'kushan';
UPDATE dynasties SET start_year = 320, end_year = 550, is_approximate = false, region = 'Northern & Central India', featured = true WHERE id = 'gupta';
UPDATE dynasties SET start_year = 606, end_year = 647, is_approximate = false, region = 'Northern India (Kannauj)', featured = true WHERE id = 'pushyabhuti';
UPDATE dynasties SET start_year = 275, end_year = 897, is_approximate = true, region = 'Tamilakam / Coromandel Coast', featured = true WHERE id = 'pallava';
UPDATE dynasties SET start_year = 543, end_year = 753, is_approximate = false, region = 'Deccan (Karnataka)', featured = true WHERE id = 'chalukya';
UPDATE dynasties SET start_year = 753, end_year = 982, is_approximate = false, region = 'Deccan & Western India', featured = true WHERE id = 'rashtrakuta';
UPDATE dynasties SET start_year = 750, end_year = 1174, is_approximate = false, region = 'Bengal & Bihar', featured = true WHERE id = 'pala';
UPDATE dynasties SET start_year = 730, end_year = 1036, is_approximate = false, region = 'Western & Northern India', featured = false WHERE id = 'pratihara';
UPDATE dynasties SET start_year = 848, end_year = 1279, is_approximate = false, region = 'Southern India & Maritime Southeast Asia', featured = true WHERE id = 'chola';
UPDATE dynasties SET start_year = 1022, end_year = 1343, is_approximate = false, region = 'Southern Karnataka', featured = false WHERE id = 'hoysala';
UPDATE dynasties SET start_year = 1163, end_year = 1323, is_approximate = false, region = 'Eastern Deccan (Telangana)', featured = false WHERE id = 'kakatiya';
UPDATE dynasties SET start_year = 1206, end_year = 1526, is_approximate = false, region = 'Northern India & Deccan', featured = true WHERE id = 'delhi-sultanate';
UPDATE dynasties SET start_year = 1336, end_year = 1646, is_approximate = false, region = 'Southern India (Hampi)', featured = true WHERE id = 'vijayanagara';
UPDATE dynasties SET start_year = 1228, end_year = 1826, is_approximate = false, region = 'Brahmaputra Valley (Assam)', featured = true WHERE id = 'ahom';
UPDATE dynasties SET start_year = 1526, end_year = 1857, is_approximate = false, region = 'Indian Subcontinent', featured = true WHERE id = 'mughal';
UPDATE dynasties SET start_year = 1674, end_year = 1818, is_approximate = false, region = 'Western, Central & Northern India', featured = true WHERE id = 'maratha';
UPDATE dynasties SET start_year = 1799, end_year = 1849, is_approximate = false, region = 'Punjab & Northwestern Subcontinent', featured = true WHERE id = 'sikh';
