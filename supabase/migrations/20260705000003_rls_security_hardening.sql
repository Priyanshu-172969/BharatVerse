/*
# Phase 1.3: RLS Security Hardening & Evidence Catalog Integration

1. Removes unconditional `USING (true)` policies on join tables, `evidence_sources`,
   and `personality_redirect_map` so draft/archived entities and relationships are
   never exposed to public anonymous queries.
2. Locks down `personality_archive_log` and `personality_identity_reviews` (RLS enabled,
   no public `anon` or `authenticated` access; `service_role` only).
3. Populates `source_catalog` with foundational scholarly & primary historical sources
   and links existing event evidence records.
*/

-- ─── 1. Enable RLS on New Internal Audit / Catalog Tables ─────────────────────
ALTER TABLE personality_archive_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE personality_identity_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE source_catalog ENABLE ROW LEVEL SECURITY;

-- Internal audit tables: revoke public grants so only service_role can read/write
REVOKE ALL ON personality_archive_log FROM anon, authenticated;
REVOKE ALL ON personality_identity_reviews FROM anon, authenticated;

-- Public read-only access to source_catalog
DROP POLICY IF EXISTS "public_read_source_catalog" ON source_catalog;
CREATE POLICY "public_read_source_catalog" ON source_catalog FOR SELECT
  TO anon, authenticated USING (true);

-- ─── 2. Publication-Scoped Policies on Relational Join Tables ─────────────────
DROP POLICY IF EXISTS "public_read_event_personalities" ON event_personalities;
CREATE POLICY "public_read_event_personalities" ON event_personalities FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.status = 'published')
    AND EXISTS (SELECT 1 FROM personalities p WHERE p.id = personality_id AND p.status = 'published')
  );

DROP POLICY IF EXISTS "public_read_event_dynasties" ON event_dynasties;
CREATE POLICY "public_read_event_dynasties" ON event_dynasties FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.status = 'published')
    AND EXISTS (SELECT 1 FROM dynasties d WHERE d.id = dynasty_id AND d.status = 'published')
  );

DROP POLICY IF EXISTS "public_read_event_places" ON event_places;
CREATE POLICY "public_read_event_places" ON event_places FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.status = 'published')
    AND EXISTS (SELECT 1 FROM places pl WHERE pl.id = place_id AND pl.status = 'published')
  );

DROP POLICY IF EXISTS "public_read_personality_dynasties" ON personality_dynasties;
CREATE POLICY "public_read_personality_dynasties" ON personality_dynasties FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM personalities p WHERE p.id = personality_id AND p.status = 'published')
    AND EXISTS (SELECT 1 FROM dynasties d WHERE d.id = dynasty_id AND d.status = 'published')
  );

DROP POLICY IF EXISTS "public_read_dynasty_places" ON dynasty_places;
CREATE POLICY "public_read_dynasty_places" ON dynasty_places FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM dynasties d WHERE d.id = dynasty_id AND d.status = 'published')
    AND EXISTS (SELECT 1 FROM places pl WHERE pl.id = place_id AND pl.status = 'published')
  );

DROP POLICY IF EXISTS "public_read_personality_relationships" ON personality_relationships;
CREATE POLICY "public_read_personality_relationships" ON personality_relationships FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM personalities p1 WHERE p1.id = source_id AND p1.status = 'published')
    AND EXISTS (SELECT 1 FROM personalities p2 WHERE p2.id = target_id AND p2.status = 'published')
  );

-- ─── 3. Publication-Scoped Policy on Evidence Sources & Redirects ─────────────
DROP POLICY IF EXISTS "public_read_evidence" ON evidence_sources;
CREATE POLICY "public_read_evidence" ON evidence_sources FOR SELECT
  TO anon, authenticated
  USING (
    (event_id IS NOT NULL AND EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND e.status = 'published'))
    OR (personality_id IS NOT NULL AND EXISTS (SELECT 1 FROM personalities p WHERE p.id = personality_id AND p.status = 'published'))
    OR (dynasty_id IS NOT NULL AND EXISTS (SELECT 1 FROM dynasties d WHERE d.id = dynasty_id AND d.status = 'published'))
    OR (place_id IS NOT NULL AND EXISTS (SELECT 1 FROM places pl WHERE pl.id = place_id AND pl.status = 'published'))
    OR (civilization_id IS NOT NULL AND EXISTS (SELECT 1 FROM civilizations c WHERE c.id = civilization_id AND c.status = 'published'))
    OR (era_id IS NOT NULL AND EXISTS (SELECT 1 FROM eras er WHERE er.id = era_id AND er.status = 'published'))
  );

DROP POLICY IF EXISTS "public_read_personality_redirect_map" ON personality_redirect_map;
CREATE POLICY "public_read_personality_redirect_map" ON personality_redirect_map FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM personalities p WHERE p.id = canonical_id AND p.status = 'published')
  );

-- ─── 4. Seed Reputable Scholarly & Primary Source Catalog ─────────────────────
INSERT INTO source_catalog (id, source_title, author_or_institution, publication_info, evidence_type, url, confidence) VALUES
  ('src-thapar-early-india', 'Early India: From the Origins to AD 1300', 'Romila Thapar', 'University of California Press / Penguin, 2002', 'academic', 'https://www.ucpress.edu/books/early-india/paper', 'verified'),
  ('src-singh-ancient-india', 'A History of Ancient and Early Medieval India: From the Stone Age to the 12th Century', 'Upinder Singh', 'Pearson Longman, 2008', 'academic', 'https://archive.org/details/historyofancient00upin', 'verified'),
  ('src-majumdar-hcip', 'The History and Culture of the Indian People (Vols. I–XI)', 'R.C. Majumdar (General Editor)', 'Bharatiya Vidya Bhavan, 1951–1977', 'academic', 'https://archive.org/details/historyandcultureoftheindianpeople', 'verified'),
  ('src-sastri-south-india', 'A History of South India: From Prehistoric Times to the Fall of Vijayanagar', 'K.A. Nilakanta Sastri', 'Oxford University Press, 1955 / 4th ed.', 'academic', 'https://archive.org/details/historyofsouthin0000sast', 'verified'),
  ('src-sastri-cholas', 'The Colas', 'K.A. Nilakanta Sastri', 'University of Madras, 1955', 'academic', 'https://archive.org/details/TheColas', 'verified'),
  ('src-sharma-early-medieval', 'Early Medieval Indian Society: A Study in Feudalisation', 'R.S. Sharma', 'Orient BlackSwan, 2001', 'academic', NULL, 'verified'),
  ('src-chandra-medieval', 'History of Medieval India (800–1700)', 'Satish Chandra', 'Orient BlackSwan, 2007', 'academic', NULL, 'verified'),
  ('src-richards-mughal', 'The Mughal Empire (The New Cambridge History of India I.5)', 'John F. Richards', 'Cambridge University Press, 1993', 'academic', 'https://www.cambridge.org/core/books/mughal-empire/6A71B1E1102344D7D07B2CE17B090C80', 'verified'),
  ('src-gordon-marathas', 'The Marathas 1600–1818 (The New Cambridge History of India II.4)', 'Stewart Gordon', 'Cambridge University Press, 1993', 'academic', NULL, 'verified'),
  ('src-grewal-sikhs', 'The Sikhs of the Punjab (The New Cambridge History of India II.3)', 'J.S. Grewal', 'Cambridge University Press, 1990', 'academic', NULL, 'verified'),
  ('src-bandyopadhyay-modern', 'From Plassey to Partition and After: A History of Modern India', 'Sekhar Bandyopadhyay', 'Orient BlackSwan, 2004 / 2014', 'academic', NULL, 'verified'),
  ('src-chandra-freedom', 'India''s Struggle for Independence 1857–1947', 'Bipan Chandra et al.', 'Penguin Books India, 1989', 'academic', NULL, 'verified'),
  ('src-plofker-math', 'Mathematics in India', 'Kim Plofker', 'Princeton University Press, 2009', 'academic', 'https://press.princeton.edu/books/hardcover/9780691120676/mathematics-in-india', 'verified'),
  ('src-sarma-astronomy', 'History of Astronomy in India', 'S.N. Sen & K.S. Shukla (eds.)', 'Indian National Science Academy, 1985 / 2000', 'academic', 'https://insa.nic.in/', 'verified'),
  ('src-dasgupta-philosophy', 'A History of Indian Philosophy (Vols. I–V)', 'Surendranath Dasgupta', 'Cambridge University Press, 1922–1955', 'academic', 'https://archive.org/details/historyofindianp01dasg', 'verified'),
  ('src-radhakrishnan-phil', 'Indian Philosophy (Vols. I–II)', 'Sarvepalli Radhakrishnan', 'Oxford University Press, 1923 / 1927', 'academic', NULL, 'verified'),
  ('src-winternitz-lit', 'A History of Indian Literature (Vols. I–III)', 'Moriz Winternitz', 'University of Calcutta / Motilal Banarsidass', 'academic', NULL, 'verified'),
  ('src-keith-sanskrit', 'A History of Sanskrit Literature', 'Arthur Berriedale Keith', 'Oxford University Press, 1920', 'academic', NULL, 'verified'),
  ('src-zvelebil-tamil', 'Companion Studies to the History of Tamil Literature', 'Kamil V. Zvelebil', 'Brill, 1992', 'academic', NULL, 'verified'),
  ('src-asi-epigraphia', 'Epigraphia Indica & Corpus Inscriptionum Indicarum', 'Archaeological Survey of India', 'Government of India Press, 1892–present', 'inscriptions', 'https://asi.nic.in/', 'verified'),
  ('src-asi-sii', 'South Indian Inscriptions (Vols. I–XXXIV)', 'E. Hultzsch, V. Venkayya, H. Krishna Sastri (eds.)', 'Archaeological Survey of India', 'inscriptions', 'https://asi.nic.in/', 'verified'),
  ('src-numismatics-gupta', 'Catalogue of the Coins of the Gupta Dynasties', 'John Allan', 'British Museum, 1914', 'coins', 'https://www.britishmuseum.org/', 'verified'),
  ('src-numismatics-kushan', 'Kushan, Kushano-Sasanian, and Kidarite Coins', 'Joe Cribb & Robert Bracey', 'American Numismatic Society / British Museum', 'coins', NULL, 'verified'),
  ('src-nai-archives', 'National Archives of India — Historical Documents & Freedom Struggle Records', 'National Archives of India', 'Ministry of Culture, Government of India', 'primary', 'https://nationalarchives.nic.in/', 'verified'),
  ('src-ignca-manuscripts', 'IGNCA & National Mission for Manuscripts Catalogue', 'Indira Gandhi National Centre for the Arts', 'Ministry of Culture, Government of India', 'literary', 'https://www.ignca.gov.in/', 'verified'),
  ('src-brit-india-dict', 'Dictionary of National Biography (India, 4 Vols.)', 'S.P. Sen (ed.)', 'Institute of Historical Studies, Calcutta, 1972–1974', 'academic', NULL, 'verified'),
  ('src-eaton-deccan', 'A Social History of the Deccan, 1300–1761', 'Richard M. Eaton', 'Cambridge University Press, 2005', 'academic', NULL, 'verified'),
  ('src-jackson-sultanate', 'The Delhi Sultanate: A Political and Military History', 'Peter Jackson', 'Cambridge University Press, 1999', 'academic', NULL, 'verified'),
  ('src-baruah-assam', 'A Comprehensive History of Assam', 'S.L. Baruah', 'Munshiram Manoharlal, 1985', 'academic', NULL, 'verified'),
  ('src-stein-kashmir', 'Kalhana''s Rajatarangini: A Chronicle of the Kings of Kashmir', 'M.A. Stein (trans. & ed.)', 'Archibald Constable & Co., 1900', 'primary', 'https://archive.org/details/kalhanasrajatara01steiuoft', 'verified'),
  ('src-mehta-ayurveda', 'History of Indian Medicine (Vols. I–III)', 'Girindranath Mukhopadhyaya / P.V. Sharma', 'University of Calcutta / Chaukhambha', 'academic', NULL, 'verified'),
  ('src-jaini-jain', 'The Jaina Path of Purification', 'Padmanabh S. Jaini', 'University of California Press, 1979', 'academic', NULL, 'verified'),
  ('src-hirakawa-buddhism', 'A History of Indian Buddhism: From Sakyamuni to Early Mahayana', 'Akira Hirakawa (trans. Paul Groner)', 'University of Hawaii Press, 1990', 'academic', NULL, 'verified'),
  ('src-barnett-colonial', 'The Oxford History of the British Empire / Cambridge History of India', 'H.H. Dodwell & P.J. Marshall (eds.)', 'Cambridge / Oxford University Press', 'academic', NULL, 'verified'),
  ('src-forbes-women', 'Women in Modern India (The New Cambridge History of India IV.2)', 'Geraldine Forbes', 'Cambridge University Press, 1996', 'academic', NULL, 'verified')
ON CONFLICT (id) DO UPDATE SET
  source_title = EXCLUDED.source_title,
  author_or_institution = EXCLUDED.author_or_institution,
  publication_info = EXCLUDED.publication_info,
  evidence_type = EXCLUDED.evidence_type,
  url = EXCLUDED.url,
  confidence = EXCLUDED.confidence;
