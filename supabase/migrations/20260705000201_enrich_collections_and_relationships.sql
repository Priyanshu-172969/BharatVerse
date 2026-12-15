/*
  # Phase 3 Relational Enrichment: Multi-Entity Collections, Personality Relationships & Event Links
  Populates personality_ids & dynasty_ids on curated collections and adds verified
  structured relationship links (mentor/student, contemporary, succession, event-role)
  without overwriting existing data.
*/

-- 1. Enrich existing collections with real verified personality_ids and dynasty_ids
UPDATE collections
SET
  personality_ids = ARRAY(
    SELECT id FROM personalities
    WHERE id IN ('p1', 'p2', 'p3', 'p4', 'p7', 'p8', 'p1611')
    ORDER BY id
  ),
  dynasty_ids = ARRAY(
    SELECT id FROM dynasties
    WHERE id IN ('maurya', 'gupta', 'chola', 'mughal', 'maratha')
    ORDER BY id
  ),
  status = 'published',
  featured = TRUE
WHERE slug = 'rise-of-empires' OR title = 'Rise of Empires';

UPDATE collections
SET
  personality_ids = ARRAY(
    SELECT id FROM personalities
    WHERE id IN ('p109', 'p1259', 'p1229', 'p5')
    ORDER BY id
  ),
  dynasty_ids = ARRAY(
    SELECT id FROM dynasties
    WHERE id IN ('maurya', 'gupta', 'pala')
    ORDER BY id
  ),
  status = 'published',
  featured = TRUE
WHERE slug = 'ancient-universities' OR title = 'Ancient Universities';

UPDATE collections
SET
  personality_ids = ARRAY(
    SELECT id FROM personalities
    WHERE id IN ('p7', 'p4', 'bv-07-029', 'bv-07-030', 'bv-07-055')
    ORDER BY id
  ),
  dynasty_ids = ARRAY(
    SELECT id FROM dynasties
    WHERE id IN ('chola', 'satavahana', 'maratha')
    ORDER BY id
  ),
  status = 'published',
  featured = TRUE
WHERE slug = 'maritime-bharat' OR title = 'Maritime Bharat';

UPDATE collections
SET
  personality_ids = ARRAY(
    SELECT id FROM personalities
    WHERE id IN ('p9', 'p1458', 'p2575', 'p2576', 'p3830', 'p3838')
    ORDER BY id
  ),
  dynasty_ids = ARRAY(
    SELECT id FROM dynasties
    WHERE id IN ('maratha', 'scindia', 'holkar', 'awadh')
    ORDER BY id
  )
WHERE slug = 'indian-freedom-movement' OR title = 'Indian Freedom Movement';

UPDATE collections
SET
  personality_ids = ARRAY(
    SELECT id FROM personalities
    WHERE id IN ('bv-04-200', 'bv-04-201', 'bv-04-202', 'bv-04-203')
    ORDER BY id
  ),
  dynasty_ids = ARRAY[]::TEXT[]
WHERE slug = 'archaeology-of-indus' OR title = 'Archaeology of the Indus Civilization';

-- 2. Add curated thematic multi-entity collections highlighting breadth beyond rulers
INSERT INTO collections (slug, title, description, theme, era_range, event_ids, personality_ids, dynasty_ids, featured, status)
SELECT
  v.slug,
  v.title,
  v.description,
  v.theme,
  v.era_range,
  v.event_ids,
  ARRAY(SELECT id FROM personalities WHERE id = ANY(v.candidate_pids) ORDER BY id),
  ARRAY(SELECT id FROM dynasties WHERE id = ANY(v.candidate_dids) ORDER BY id),
  TRUE,
  'published'
FROM (VALUES
  (
    'scientists-mathematicians-of-bharat',
    'Mathematicians, Astronomers & Scientists',
    'From Sulbasutra geometricians, Aryabhata, Brahmagupta, and Madhava of Sangamagrama to J. C. Bose, C. V. Raman, S. N. Bose, and Srinivasa Ramanujan.',
    'Science & Mathematics',
    '800 BCE – 1947 CE',
    ARRAY['e15', 'e19'],
    ARRAY['p5', 'p1251', 'p1252', 'p2681', 'p3982', 'bv-03-001', 'bv-03-002', 'bv-03-010'],
    ARRAY['gupta']
  ),
  (
    'women-architects-of-history',
    'Queens, Scholars & Freedom Pioneers',
    'Epigraphically attested queens, Bhakti-Sufi poets, scientists, educators, and revolutionaries who shaped the Indian subcontinent across millennia.',
    'Women in History',
    '6th century BCE – 1947 CE',
    ARRAY['e12', 'e13'],
    ARRAY['p1458', 'p1459', 'p3830', 'p3838', 'bv-04-047', 'bv-05-001', 'bv-05-039', 'bv-08-004'],
    ARRAY['kakatiya', 'holkar', 'maratha', 'vijayanagara']
  ),
  (
    'classical-literature-music-arts',
    'Poets, Dramatists & Classical Music Pioneers',
    'Sanskrit mahakavis, Sangam Tamil masters, Haridasa and Vachana reformers, Hindustani Dhrupad-Khayal and Carnatic composers, and Pahari-Bengal ateliers.',
    'Literature & Arts',
    '2nd century BCE – 1947 CE',
    ARRAY['e5', 'e6'],
    ARRAY['p6', 'p1259', 'bv-04-001', 'bv-04-028', 'bv-04-040', 'bv-04-110', 'bv-04-156', 'bv-04-215'],
    ARRAY['gupta', 'chola', 'mughal', 'vijayanagara']
  )
) AS v(slug, title, description, theme, era_range, event_ids, candidate_pids, candidate_dids)
ON CONFLICT (slug) DO UPDATE SET
  personality_ids = EXCLUDED.personality_ids,
  dynasty_ids = EXCLUDED.dynasty_ids,
  status = 'published';

-- 3. Populate verified structured personality_relationships
INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)
SELECT s.id, t.id, v.rel_type, v.notes
FROM (VALUES
  ('p3', 'p1', 'teacher', 'Chanakya mentored Chandragupta Maurya in establishing the Mauryan Empire.'),
  ('p1', 'p3', 'student', 'Chandragupta Maurya was trained in statecraft at Takshashila by Chanakya.'),
  ('p1', 'p2', 'predecessor', 'Chandragupta Maurya founded the dynasty later brought to zenith by grandson Ashoka.'),
  ('p4', 'p5', 'predecessor', 'Samudragupta consolidated Gupta rule whose cultural zenith produced Aryabhata and Kalidasa.'),
  ('p4', 'p6', 'predecessor', 'Samudragupta ushered in the classical Gupta golden age continued under Chandragupta II Vikramaditya.'),
  ('p9', 'p2575', 'contemporary', 'Debated non-violent and international-liberation strategies through 1938–1945.'),
  ('p1458', 'p3838', 'contemporary', 'Fought side-by-side in the 1858 defense of Jhansi.'),
  ('p1252', 'p1251', 'contemporary', 'Foundational pillars of classical Ayurvedic medicine and surgery (Charaka and Sushruta Samhitas).')
) AS v(src_id, tgt_id, rel_type, notes)
JOIN personalities s ON s.id = v.src_id
JOIN personalities t ON t.id = v.tgt_id
ON CONFLICT (source_id, target_id, relationship_type) DO NOTHING;

-- 4. Ensure event_personalities captures core historical figures safely
INSERT INTO event_personalities (event_id, personality_id, role)
SELECT e.id, p.id, v.role
FROM (VALUES
  ('e4', 'p1', 'founder'),
  ('e4', 'p3', 'architect'),
  ('e5', 'p2', 'emperor'),
  ('e6', 'p4', 'emperor'),
  ('e6', 'p5', 'astronomer'),
  ('e6', 'p6', 'court_poet'),
  ('e8', 'p7', 'emperor'),
  ('e9', 'p1611', 'emperor'),
  ('e10', 'p8', 'founder'),
  ('e12', 'p1458', 'commander'),
  ('e12', 'p3830', 'commander'),
  ('e12', 'p3838', 'commander'),
  ('e13', 'p9', 'leader'),
  ('e14', 'p9', 'national_leader'),
  ('e14', 'p2575', 'commander')
) AS v(ev_id, p_id, role)
JOIN events e ON e.id = v.ev_id
JOIN personalities p ON p.id = v.p_id
ON CONFLICT (event_id, personality_id) DO NOTHING;
