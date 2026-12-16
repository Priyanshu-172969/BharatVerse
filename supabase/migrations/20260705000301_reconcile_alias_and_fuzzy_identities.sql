/*
# Phase C.1: Additive Identity Reconciliation & Ambiguous Homonym Review Migration
Safely reconciles confirmed duplicate historical personalities without modifying already-applied migrations:
- Snapshots every removed record in personality_archive_log
- Merges non-conflicting metadata, aliases, and redirects cleanly
- Reassigns event_personalities, personality_dynasties, personality_relationships, evidence_sources, and collections
- Archives non-person toponym p796 and flags 4 unresolved homonym pairs in personality_identity_reviews
*/

CREATE OR REPLACE FUNCTION pg_temp.safe_reconcile_personality(
  p_keep_id text,
  p_drop_id text,
  p_reason text
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_keep personalities%ROWTYPE;
  v_drop personalities%ROWTYPE;
BEGIN
  IF p_keep_id IS NULL OR p_drop_id IS NULL OR p_keep_id = p_drop_id THEN RETURN; END IF;
  SELECT * INTO v_keep FROM personalities WHERE id = p_keep_id;
  SELECT * INTO v_drop FROM personalities WHERE id = p_drop_id;
  IF v_keep.id IS NULL OR v_drop.id IS NULL THEN RETURN; END IF;

  INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)
  VALUES (v_drop.id, v_drop.name, p_reason, to_jsonb(v_drop));

  UPDATE personalities SET
    alternate_names = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.alternate_names, '{}') || coalesce(v_drop.alternate_names, '{}') || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    search_aliases = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.search_aliases, '{}') || coalesce(v_drop.search_aliases, '{}') || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    birth_year = COALESCE(v_keep.birth_year, v_drop.birth_year),
    death_year = COALESCE(v_keep.death_year, v_drop.death_year),
    active_start_year = COALESCE(v_keep.active_start_year, v_drop.active_start_year),
    active_end_year = COALESCE(v_keep.active_end_year, v_drop.active_end_year),
    primary_dynasty_id = COALESCE(v_keep.primary_dynasty_id, v_drop.primary_dynasty_id),
    dynasty = COALESCE(v_keep.dynasty, v_drop.dynasty),
    biography = COALESCE(v_keep.biography, v_drop.biography),
    short_description = COALESCE(v_keep.short_description, v_drop.short_description),
    famous_for = COALESCE(v_keep.famous_for, v_drop.famous_for),
    updated_at = now()
  WHERE id = p_keep_id;

  INSERT INTO event_personalities (event_id, personality_id, role)
  SELECT event_id, p_keep_id, role FROM event_personalities WHERE personality_id = p_drop_id
  ON CONFLICT (event_id, personality_id) DO NOTHING;
  DELETE FROM event_personalities WHERE personality_id = p_drop_id;

  INSERT INTO personality_dynasties (personality_id, dynasty_id, role, reign_start_year, reign_end_year)
  SELECT p_keep_id, dynasty_id, role, reign_start_year, reign_end_year FROM personality_dynasties WHERE personality_id = p_drop_id
  ON CONFLICT (personality_id, dynasty_id) DO NOTHING;
  DELETE FROM personality_dynasties WHERE personality_id = p_drop_id;

  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)
  SELECT p_keep_id, target_id, relationship_type, notes FROM personality_relationships WHERE source_id = p_drop_id AND target_id <> p_keep_id
  ON CONFLICT (source_id, target_id, relationship_type) DO NOTHING;
  DELETE FROM personality_relationships WHERE source_id = p_drop_id;

  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)
  SELECT source_id, p_keep_id, relationship_type, notes FROM personality_relationships WHERE target_id = p_drop_id AND source_id <> p_keep_id
  ON CONFLICT (source_id, target_id, relationship_type) DO NOTHING;
  DELETE FROM personality_relationships WHERE target_id = p_drop_id;

  UPDATE evidence_sources SET personality_id = p_keep_id, entity_id = CASE WHEN entity_type = 'personality' THEN p_keep_id ELSE entity_id END WHERE personality_id = p_drop_id;
  UPDATE collections SET personality_ids = array_replace(personality_ids, p_drop_id, p_keep_id) WHERE personality_ids @> ARRAY[p_drop_id]::text[];
  UPDATE personality_redirect_map SET canonical_id = p_keep_id WHERE canonical_id = p_drop_id AND old_id <> p_keep_id;

  INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)
  VALUES (v_drop.id, p_keep_id, v_drop.name, p_reason)
  ON CONFLICT (old_id) DO UPDATE SET canonical_id = EXCLUDED.canonical_id, reason = EXCLUDED.reason;

  DELETE FROM personalities WHERE id = p_drop_id;
END;
$$;

SELECT pg_temp.safe_reconcile_personality('bv-08-192', 'bv-01-073', 'Both document 4th-5th CE Purva Mimamsa commentator Shabarasvamin (Shabarabhashya on Jaimini).');
SELECT pg_temp.safe_reconcile_personality('bv-08-193', 'bv-01-079', 'Both document 7th CE Purva Mimamsa founder Prabhakara Mishra (Brihati / Guru-mata).');
SELECT pg_temp.safe_reconcile_personality('bv-01-087', 'bv-08-195', 'Both document 10th-11th CE Mithila Nyaya-Vaisheshika philosopher Udayanacharya (Nyayakusumanjali, Atmatattvaviveka); distinct from King Udayana of Vatsa (p1013).');
SELECT pg_temp.safe_reconcile_personality('bv-05-002', 'bv-02-154', 'Both cite Nerur/Kochre copper plates of Badami Chalukya regent queen Vijayabhattarika and her traditional identification with Sanskrit poetess Vijjika (scholarly debate noted in biography).');
SELECT pg_temp.safe_reconcile_personality('bv-02-199', 'bv-04-256', 'Both document 1670-1750 Banaras Paninian grammarian Nagesha Bhatta / Nagoji Bhatta (Paribhashendushekhara, Uddyota).');
SELECT pg_temp.safe_reconcile_personality('bv-04-465', 'bv-03-168', 'Both document 1776-1803 epigraphist Cavelly Venkata Boriah, collaborator to Colin Mackenzie.');
SELECT pg_temp.safe_reconcile_personality('bv-04-252', 'bv-03-205', 'Both document 1904-1966 Indologist and art historian Vasudeva Sharan Agrawala (India as Known to Panini).');
SELECT pg_temp.safe_reconcile_personality('bv-05-146', 'bv-03-252', 'Both document 1857-1934 jurist and 1897 Congress President Sir C. Sankaran Nair.');
SELECT pg_temp.safe_reconcile_personality('bv-04-003', 'p106', 'p106 is a literary stub for Kamasutra author Vatsyayana Mallanaga (Nyayabhashya philosopher Pakshilasvamin Vatsyayana already exists separately as bv-01-076).');
SELECT pg_temp.safe_reconcile_personality('bv-04-006', 'p102', 'p102 is a generic baseline stub for Dandin matching Pallava-court rhetorician Dandin of Kanchipuram (Kavyadarsha, Dashakumaracharita).');
SELECT pg_temp.safe_reconcile_personality('bv-04-007', 'p1244', 'p1244 is a generic baseline stub for Shishupalavadha poet Magha of Bhinmal.');
SELECT pg_temp.safe_reconcile_personality('bv-04-008', 'p1245', 'p1245 is a generic baseline stub for Bhattikavya poet Bhatti of Valabhi.');
SELECT pg_temp.safe_reconcile_personality('bv-04-012', 'p1235', 'p1235 is a generic baseline stub for Pratihara court poet-dramatist Rajashekhara of Kannauj.');
SELECT pg_temp.safe_reconcile_personality('bv-01-163', 'bv-04-021', 'Both document Vakataka king Pravarasena II, son of Prabhavatigupta, credited with the Prakrit mahakavya Setubandha.');
SELECT pg_temp.safe_reconcile_personality('bv-04-024', 'p1216', 'Both are tagged Sangam/Post-Mauryan Tamil poet Kapilar (distinct from Samkhya sage Kapila p161).');
SELECT pg_temp.safe_reconcile_personality('bv-04-025', 'p1215', 'p1215 is a generic Sangam stub for Chithalai Chathanar (Sattanar), author of Manimekalai.');
SELECT pg_temp.safe_reconcile_personality('bv-04-027', 'p1221', 'p1221 is a generic Alvar Bhakti stub for Andal (Kodai), composer of Tiruppavai.');
SELECT pg_temp.safe_reconcile_personality('bv-04-030', 'p1224', 'p1224 is a generic Nayanar stub for 7th CE Tamil Shaiva composer Tirugnana Sambandar.');
SELECT pg_temp.safe_reconcile_personality('bv-04-040', 'p742', 'p742 is a generic Jain stub for 10th CE Western Ganga minister/author Chavundaraya (Shravanabelagola Gommateshwara patron).');
SELECT pg_temp.safe_reconcile_personality('bv-04-110', 'p287', 'p287 (Rahim) duplicates 1556-1627 Mughal courtier and poet Abd-ur-Rahim Khan-i-Khanan.');
SELECT pg_temp.safe_reconcile_personality('bv-04-110', 'p1869', 'p1869 (Abdul Rahim Khan-i-Khana) duplicates bv-04-110 Abd-ur-Rahim Khan-i-Khanan.');
SELECT pg_temp.safe_reconcile_personality('bv-04-328', 'p921', 'p921 (R.D. Banerji) duplicates 1885-1930 ASI archaeologist Rakhaldas Bandyopadhyay.');
SELECT pg_temp.safe_reconcile_personality('bv-04-332', 'p945', 'p945 (R.C. Majumdar) duplicates 1888-1980 historian Ramesh Chandra Majumdar.');
SELECT pg_temp.safe_reconcile_personality('bv-04-333', 'p946', 'p946 (H.C. Raychaudhuri) duplicates 1892-1957 historian Hemchandra Raychaudhuri.');
SELECT pg_temp.safe_reconcile_personality('bv-04-338', 'p1649', 'p1649 (Swathi Thirunal) duplicates 1813-1846 Travancore ruler-composer Rama Varma Swathi Thirunal.');
SELECT pg_temp.safe_reconcile_personality('bv-04-392', 'p293', 'p293 (Jonaraja) was a mis-tagged stub for 1389-1459 Kashmir chronicler Jonnaraaja (Dvitiya Rajatarangini).');
SELECT pg_temp.safe_reconcile_personality('bv-04-393', 'p690', 'p690 (Merutunga) was a mis-tagged stub for 14th CE Wadhwan Jain chronicler Merutunga Acharya (Prabandhachintamani).');
SELECT pg_temp.safe_reconcile_personality('bv-04-470', 'bv-03-158', 'Both document 1871-1950 Mysore philosopher M. Hiriyanna (Outlines of Indian Philosophy).');
SELECT pg_temp.safe_reconcile_personality('bv-02-144', 'bv-05-005', 'Both document Hoysala Queen Shantala Devi / Santaladevi (d. 1131 CE), consort of Vishnuvardhana.');
SELECT pg_temp.safe_reconcile_personality('bv-05-084', 'p1456', 'p1456 (Onake Obavva) duplicates 1779 Chitradurga defender Obavva.');
SELECT pg_temp.safe_reconcile_personality('bv-05-171', 'bv-01-201', 'Both document 3rd CE Andhra Ikshvaku Buddhist lay donor Upasika Bodhisiri at Nagarjunakonda.');
SELECT pg_temp.safe_reconcile_personality('bv-05-190', 'p3954', 'p3954 (Thiru. Vi. Ka) duplicates 1883-1953 Tamil scholar/labour pioneer V. Kalyanasundaram.');
SELECT pg_temp.safe_reconcile_personality('bv-06-061', 'p1201', 'p1201 (Narasimhadeva I) duplicates 13th CE Eastern Ganga sovereign Langula Narasingha Deva I.');
SELECT pg_temp.safe_reconcile_personality('bv-06-061', 'p50', 'p50 (Narasimhadeva I Eastern Ganga) is a third duplicate of Langula Narasingha Deva I.');
SELECT pg_temp.safe_reconcile_personality('bv-06-068', 'p3844', 'p3844 (Surendra Sai) duplicates 1809-1884 Sambalpur anti-colonial leader Veer Surendra Sai.');
SELECT pg_temp.safe_reconcile_personality('bv-06-184', 'p188', 'p188 (Harisena Vakataka) duplicates c. 475-500 CE Vakataka emperor Harishena, patron of Ajanta.');
SELECT pg_temp.safe_reconcile_personality('bv-06-189', 'bv-01-185', 'Both document 12th CE Chandela/Mahoba general Alha Banaphar (Alha-Khand tradition).');
SELECT pg_temp.safe_reconcile_personality('bv-06-190', 'bv-01-186', 'Both document 12th CE Chandela/Mahoba general Udal Banaphar (d. 1182).');
SELECT pg_temp.safe_reconcile_personality('bv-06-192', 'p1181', 'p1181 (Lakshmikarna) duplicates 11th CE Tripuri Kalachuri sovereign Karna Kalachuri (d. 1073).');
SELECT pg_temp.safe_reconcile_personality('bv-06-195', 'bv-01-179', 'Both document 11th CE Tomara ruler of Delhi Anangpal II (Lal Kot, 1052 CE).');
SELECT pg_temp.safe_reconcile_personality('bv-08-035', 'p2599', 'p2599 (Roshan Singh) duplicates 1892-1927 Kakori martyr Thakur Roshan Singh.');
SELECT pg_temp.safe_reconcile_personality('bv-08-181', 'p1344', 'p1344 (Khema) duplicates early Buddhist bhikkhuni Khema Theri.');
SELECT pg_temp.safe_reconcile_personality('bv-02-067', 'bv-04-363', 'Both document Hoysala sculptural archetype Sthapati Jakanachari.');
SELECT pg_temp.safe_reconcile_personality('bv-01-117', 'bv-08-197', 'Both document 500-578 CE Svatantrika-Madhyamaka philosopher Bhavaviveka (Tarkajvala).');
SELECT pg_temp.safe_reconcile_personality('bv-02-141', 'bv-05-004', 'Both document 950-1020 CE Kannada literary patron Danachintamani Attimabbe.');
SELECT pg_temp.safe_reconcile_personality('bv-02-129', 'bv-05-073', 'Both document 13th CE Yadava minister Hemadri / Hemadpant (Chaturvargachintamani).');
SELECT pg_temp.safe_reconcile_personality('bv-02-060', 'bv-04-366', 'Both document 15th CE Mewar chief architect Sthapati/Sutradhara Mandana.');
SELECT pg_temp.safe_reconcile_personality('bv-01-200', 'bv-05-172', 'Both document 3rd CE Ikshvaku patron Chantisiri / Camtisiri of Nagarjunakonda.');
SELECT pg_temp.safe_reconcile_personality('bv-03-016', 'bv-04-260', 'Both document 1340-1400 CE mathematician Narayana Pandita of Ganita Kaumudi (1356).');
SELECT pg_temp.safe_reconcile_personality('bv-08-188', 'p595', 'p595 (Akalanka) duplicates 8th CE Digambara Jain logician Bhatta Akalanka.');
SELECT pg_temp.safe_reconcile_personality('bv-08-179', 'p1336', 'p1336 (Ananda) duplicates Buddha''s principal attendant Ananda.');
SELECT pg_temp.safe_reconcile_personality('bv-04-029', 'p1222', 'p1222 (Appar) duplicates 570-650 CE Nayanar saint Appar (Tirunavukkarasar).');
SELECT pg_temp.safe_reconcile_personality('bv-07-080', 'p1546', 'p1546 (Baghel Singh) duplicates 1730-1802 Karora Singhia Misl leader Baghel Singh.');
SELECT pg_temp.safe_reconcile_personality('bv-08-185', 'p707', 'p707 (Bhadrabahu) duplicates Mauryan Jain preceptor Bhadrabahu.');
SELECT pg_temp.safe_reconcile_personality('bv-04-001', 'p107', 'p107 (Bharata Muni) duplicates Natyasastra compiler Bharata Muni.');
SELECT pg_temp.safe_reconcile_personality('bv-06-123', 'p3042', 'p3042 mis-assigned Bir Singh Deo (Orchha Bundela d. 1627) under jodhpur; duplicates bv-06-123.');
SELECT pg_temp.safe_reconcile_personality('bv-08-062', 'bv-03-259', 'Both document 1887-1953 Constitutional Adviser Sir Benegal Narsing Rau.');
SELECT pg_temp.safe_reconcile_personality('bv-05-145', 'p3876', 'p3876 duplicates 1914-2012 INA Rani of Jhansi Regiment commander Captain Lakshmi Sahgal.');
SELECT pg_temp.safe_reconcile_personality('bv-05-169', 'bv-01-196', 'Both document 3rd CE Ikshvaku founder Vashishthiputra Chantamula I.');
SELECT pg_temp.safe_reconcile_personality('bv-04-391', 'p1883', 'p1883 duplicates 1311-1360 chronicler Abdul Malik Isami (Futuh-us-Salatin).');
SELECT pg_temp.safe_reconcile_personality('bv-04-367', 'bv-02-061', 'Both document 15th CE Chittorgarh Vijay Stambha architect Jaita Sutradhara.');
SELECT pg_temp.safe_reconcile_personality('bv-08-031', 'p3906', 'p3906 duplicates 1904-1929 HSRA martyr Jatindranath Das.');
SELECT pg_temp.safe_reconcile_personality('bv-08-156', 'bv-03-102', 'Both document 1892-1960 Gandhian economist J. C. Kumarappa.');
SELECT pg_temp.safe_reconcile_personality('bv-04-020', 'p597', 'p597 duplicates Rashtrakuta preceptor Jinasena (Adipurana).');
SELECT pg_temp.safe_reconcile_personality('bv-08-186', 'bv-01-066', 'Both document Digambara Jain Acharya Kundakunda.');
SELECT pg_temp.safe_reconcile_personality('bv-08-079', 'p3887', 'p3887 duplicates 1883-1948 Bombay nationalist K. F. Nariman.');
SELECT pg_temp.safe_reconcile_personality('bv-05-138', 'p2660', 'p2660 duplicates 1889-1971 Kerala reformer K. Kelappan.');
SELECT pg_temp.safe_reconcile_personality('bv-06-180', 'bv-02-082', 'Both document Mithila queen-regent and Sanskrit poetess Lakhima Devi.');
SELECT pg_temp.safe_reconcile_personality('bv-04-138', 'p1472', 'p1472 duplicates 1320-1392 Kashmiri mystic-poetess Lal Ded (Lalleshwari).');
SELECT pg_temp.safe_reconcile_personality('bv-08-044', 'p2652', 'p2652 duplicates 1869-1942 Tamluk Quit India martyr Matangini Hazra.');
SELECT pg_temp.safe_reconcile_personality('bv-08-157', 'p3869', 'p3869 duplicates 1892-1982 Gandhian associate Mirabehn (Madeleine Slade).');
SELECT pg_temp.safe_reconcile_personality('bv-06-178', 'bv-02-084', 'Both document Karnata dynasty of Mithila founder & musicologist Nanyadeva (d. 1147).');
SELECT pg_temp.safe_reconcile_personality('bv-06-182', 'p1442', 'p1442 duplicates 7th CE Pushyabhuti-Maukhari princess Rajyashri.');
SELECT pg_temp.safe_reconcile_personality('bv-05-021', 'p417', 'p417 misfiled Chera ruler Rama Varma Kulasekhara (d. 1102) in post-Mauryan; duplicates bv-05-021.');
SELECT pg_temp.safe_reconcile_personality('bv-08-177', 'p1337', 'p1337 duplicates senior Buddhist disciple Sariputta (Shariputra).');
SELECT pg_temp.safe_reconcile_personality('bv-05-178', 'p1107', 'p1107 duplicates Kalyani Chalukya ruler Satyashraya (d. 1008).');
SELECT pg_temp.safe_reconcile_personality('bv-05-020', 'p1212', 'p1212 duplicates Sangam Chera monarch Senguttuvan Chera.');
SELECT pg_temp.safe_reconcile_personality('bv-08-148', 'p3920', 'p3920 duplicates 1873-1938 Khilafat-Non-Cooperation leader Shaukat Ali.');
SELECT pg_temp.safe_reconcile_personality('bv-06-193', 'bv-01-188', 'Both document Paramara sovereign Siyaka II (d. 972).');
SELECT pg_temp.safe_reconcile_personality('bv-05-179', 'p1111', 'p1111 duplicates Western Chalukya emperor Someshvara I Ahavamalla (d. 1068).');
SELECT pg_temp.safe_reconcile_personality('bv-05-180', 'p1114', 'p1114 duplicates Western Chalukya emperor Someshvara III Bhulokamalla (d. 1138).');
SELECT pg_temp.safe_reconcile_personality('bv-06-170', 'p1448', 'p1448 duplicates 10th CE Kashmir sovereign Queen Sugandha (d. 914).');
SELECT pg_temp.safe_reconcile_personality('bv-04-031', 'p1223', 'p1223 duplicates 8th CE Tamil Shaiva saint Sundarar (Tiruttondattokai).');
SELECT pg_temp.safe_reconcile_personality('bv-06-169', 'bv-01-209', 'Both document 9th CE Kashmiri hydraulic engineer Suyya under Avantivarman.');
SELECT pg_temp.safe_reconcile_personality('bv-05-125', 'p2657', 'p2657 duplicates 1872-1957 nationalist Tanguturi Prakasam.');
SELECT pg_temp.safe_reconcile_personality('bv-07-061', 'p3839', 'p3839 duplicates 1857 Sikandar Bagh heroine Uda Devi.');
SELECT pg_temp.safe_reconcile_personality('bv-08-187', 'bv-01-067', 'Both document Jain philosopher Umasvati (Tattvarthasutra).');
SELECT pg_temp.safe_reconcile_personality('bv-08-183', 'p1340', 'p1340 duplicates First Buddhist Council Vinaya reciter Upali.');
SELECT pg_temp.safe_reconcile_personality('bv-06-185', 'bv-01-167', 'Both document Vakataka minister Varahadeva (Ajanta Cave 16 inscription).');
SELECT pg_temp.safe_reconcile_personality('bv-04-257', 'bv-02-200', 'Both document Varanasi grammarian Varadaraja (Laghusiddhantakaumudi).');
SELECT pg_temp.safe_reconcile_personality('bv-04-108', 'p275', 'p275 duplicates 1352-1448 Maithili poet Vidyapati.');
SELECT pg_temp.safe_reconcile_personality('bv-06-196', 'p526', 'p526 duplicates 12th CE Chahamana king Vigraharaja IV Visaladeva.');
SELECT pg_temp.safe_reconcile_personality('bv-05-014', 'p1103', 'p1103 duplicates Badami Chalukya ruler Vijayaditya (d. 733).');
SELECT pg_temp.safe_reconcile_personality('bv-03-008', 'p736', 'p736 duplicates 9th CE Digambara Jain mathematician Virasena (Dhavala).');
SELECT pg_temp.safe_reconcile_personality('bv-04-447', 'bv-01-100', 'Both document 1460-1539 Vijayanagara Dvaita philosopher Vyasatirtha.');
SELECT pg_temp.safe_reconcile_personality('bv-07-048', 'p1915', 'p1915 duplicates 1638-1702 Mughal princess-poetess Zeb-un-Nissa (''Makhfi'').');
SELECT pg_temp.safe_reconcile_personality('bv-04-255', 'p1274', 'p1274 duplicates 10th CE prosodist-combinatorist Halayudha (Mrtasanjivani / Meru Prastara).');
SELECT pg_temp.safe_reconcile_personality('bv-04-018', 'bv-01-003', 'Both document Mauryan Sanskrit grammarian Katyayana (Varttika); Shulba Sutra entry kept separately as bv-03-001.');
SELECT pg_temp.safe_reconcile_personality('bv-03-001', 'bv-04-259', 'Both document mathematical redactor Katyayana of the Katyayana Shulbasutra.');
SELECT pg_temp.safe_reconcile_personality('bv-05-017', 'p1088', 'Spelling variant: p1088 (Parameshvaravarman I) vs bv-05-017 (Paramesvaravarman I).');
SELECT pg_temp.safe_reconcile_personality('bv-03-145', 'bv-04-329', 'Spelling variant: 1822-1891 Indologist Rajendralala Mitra vs Rajendralal Mitra.');
SELECT pg_temp.safe_reconcile_personality('bv-04-364', 'bv-02-068', 'Spelling variant: Hoysala sculptor Ruvari Malitamma vs Mallitamma.');
SELECT pg_temp.safe_reconcile_personality('bv-05-015', 'p1105', 'Spelling variant: Badami Chalukya Kirttivarman II vs Kirtivarman II.');
SELECT pg_temp.safe_reconcile_personality('bv-05-013', 'p1098', 'Spelling variant: Badami Chalukya Kirttivarman I vs Kirtivarman I.');
SELECT pg_temp.safe_reconcile_personality('bv-07-069', 'p1928', 'Spelling variant: p1928 Najib-ud-Daula vs bv-07-069 Najib-ud-Daulah (d. 1770).');
SELECT pg_temp.safe_reconcile_personality('bv-08-201', 'p606', 'Spelling variant: 5th CE Pali commentator Buddhaghosha vs Buddhaghosa.');
SELECT pg_temp.safe_reconcile_personality('bv-08-196', 'p603', 'Spelling variant: 8th CE Nalanda scholar Kamalasila vs Kamalashila.');
SELECT pg_temp.safe_reconcile_personality('bv-08-176', 'p1332', 'Spelling variant: Shramana thinker Sanjaya Belatthiputta vs Belatthaputta.');
SELECT pg_temp.safe_reconcile_personality('bv-07-037', 'p1860', 'Spelling variant: Mughal foster-mother Maham Anaga vs Maham Anga (d. 1562).');
SELECT pg_temp.safe_reconcile_personality('bv-08-091', 'p3923', 'Spelling variant: 1880-1936 Congress President Mukhtar Ahmed Ansari vs Mukhtar Ahmad Ansari.');
SELECT pg_temp.safe_reconcile_personality('bv-05-068', 'bv-02-134', 'Spelling variant: Reddi founder Prolaya Vema Reddy vs Reddi.');
SELECT pg_temp.safe_reconcile_personality('bv-05-070', 'bv-02-136', 'Spelling variant: Reddi king Kumaragiri Reddy vs Reddi.');
SELECT pg_temp.safe_reconcile_personality('bv-05-071', 'bv-02-137', 'Spelling variant: Reddi commander-commentator Kataya Vema Reddy vs Reddi.');
SELECT pg_temp.safe_reconcile_personality('bv-04-218', 'bv-02-063', 'Spelling variant: Mughal architect Mir Abd al-Karim vs Mir Abdul Karim.');
SELECT pg_temp.safe_reconcile_personality('bv-04-011', 'bv-01-146', 'Spelling variant: Mitakshara jurist Vijnaneshwara vs Vijnaneshvara.');
SELECT pg_temp.safe_reconcile_personality('bv-06-198', 'bv-01-213', 'Spelling variant: Hindu Shahi founder Kallara vs Kallar.');
SELECT pg_temp.safe_reconcile_personality('bv-04-217', 'bv-02-062', 'Spelling variant: 1580-1649 Taj Mahal architect Ustad Ahmad Lahauri vs Lahori.');
SELECT pg_temp.safe_reconcile_personality('bv-05-170', 'bv-01-197', 'Spelling variant: Ikshvaku ruler Virapurisadatta vs Virapurushadatta.');
SELECT pg_temp.safe_reconcile_personality('bv-07-057', 'p1926', 'Spelling variant: 1708-1754 Awadh Wazir Safdarjung vs Safdar Jang.');
SELECT pg_temp.safe_reconcile_personality('bv-04-265', 'p1493', 'Spelling variant: 1596-1689 Dadupanthi poet Sunderdas vs Sundardas.');
SELECT pg_temp.safe_reconcile_personality('bv-06-183', 'bv-01-161', 'Both document 3rd CE Vakataka founder Vindhyashakti I.');
SELECT pg_temp.safe_reconcile_personality('bv-02-227', 'p596', 'p596 (Jain scholar Harisena) duplicates 10th CE Digambara author Harishena (Brihatkathakosha).');
SELECT pg_temp.safe_reconcile_personality('p12', 'p1366', 'p1366 (Brihadratha Maurya) duplicates p12 (Brihadratha, last Mauryan ruler).');
SELECT pg_temp.safe_reconcile_personality('p194', 'p355', 'p355 (Vishnugupta Baladitya) duplicates p194 (late Gupta ruler Vishnugupta).');
SELECT pg_temp.safe_reconcile_personality('p498', 'p495', 'p495 (Ko Chadaiyan) duplicates p498 (Pandya king Kochadaiyan Ranadhiran).');
SELECT pg_temp.safe_reconcile_personality('p512', 'p1106', 'p1106 (Tailapa II) duplicates p512 (Kalyani Chalukya founder Tailapa II Western Chalukya).');
SELECT pg_temp.safe_reconcile_personality('bv-05-178', 'p513', 'p513 (Satyashraya Tailapa) duplicates bv-05-178 (Kalyani Chalukya ruler Satyashraya).');
SELECT pg_temp.safe_reconcile_personality('p542', 'p1162', 'p1162 (Jayavarman II Paramara) duplicates p542 (Paramara ruler Jayavarman II).');
SELECT pg_temp.safe_reconcile_personality('p546', 'p1166', 'p1166 (Vijayapala) duplicates p546 (Chandela ruler Vijayapala Chandela).');
SELECT pg_temp.safe_reconcile_personality('p593', 'p694', 'p694 (Siddhasena) duplicates p593 (Jain logician Siddhasena Divakara).');
SELECT pg_temp.safe_reconcile_personality('p808', 'p807', 'p807 (Tsangpa Gyare) duplicates p808 (Drogon Tsangpa Gyare).');
SELECT pg_temp.safe_reconcile_personality('p1044', 'p1422', 'p1422 (Rudrasena I Kshatrapa) duplicates p1044 (Western Kshatrapa ruler Rudrasena I).');

-- Archive and remove non-person toponym p796 (Suvarnadwipa)
INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)
SELECT id, name, 'non_person_toponym_entry', to_jsonb(p.*) FROM personalities p WHERE id = 'p796';
DELETE FROM event_personalities WHERE personality_id = 'p796';
DELETE FROM personality_dynasties WHERE personality_id = 'p796';
DELETE FROM personality_relationships WHERE source_id = 'p796' OR target_id = 'p796';
DELETE FROM evidence_sources WHERE personality_id = 'p796';
DELETE FROM personalities WHERE id = 'p796';

-- Record unresolved homonymous identity-review candidates for editorial disposition
INSERT INTO personality_identity_reviews (candidate_name, normalized_name, existing_personality_id, match_reason, resolution_status, notes)
SELECT 'Bhartrihari', 'bhartrihari', p.id, 'homonymous_classical_identity_review', 'pending', 'p1261 (Bhartrihari) vs bv-04-005 (Bhartrhari of Ujjain): Scholarship debates whether the 5th CE linguistic philosopher Bhartrihari (Vakyapadiya) and the poet Bhartrihari of the Shatakatraya and Ujjain legends were the same historical person or two homonymous authors.'
FROM personalities p WHERE p.id = 'bv-04-005'
AND NOT EXISTS (SELECT 1 FROM personality_identity_reviews pir WHERE pir.existing_personality_id = p.id AND pir.candidate_name = 'Bhartrihari');
INSERT INTO personality_identity_reviews (candidate_name, normalized_name, existing_personality_id, match_reason, resolution_status, notes)
SELECT 'Patanjali', 'patanjali', p.id, 'homonymous_classical_identity_review', 'pending', 'p1258 (Patanjali) vs bv-04-017 (Patanjali (Mahabhashya)): Modern Indologists (Dasgupta, Woods, Larson, Bronkhorst) largely treat the 2nd BCE Mahabhashya grammarian and the 2nd-4th CE Yogasutra compiler as distinct historical figures rather than one polymath.'
FROM personalities p WHERE p.id = 'bv-04-017'
AND NOT EXISTS (SELECT 1 FROM personality_identity_reviews pir WHERE pir.existing_personality_id = p.id AND pir.candidate_name = 'Patanjali');
INSERT INTO personality_identity_reviews (candidate_name, normalized_name, existing_personality_id, match_reason, resolution_status, notes)
SELECT 'Vamana', 'vamana', p.id, 'homonymous_classical_identity_review', 'pending', 'p680 (Vamana) vs bv-04-016 (Vamana (Kavyalankarasutra)): History records both the 7th CE grammarian Vamana (co-author with Jayaditya of the Kashikavritti) and the late 8th CE Kashmiri minister-poetician Vamana (Kavyalankarasutra-vritti).'
FROM personalities p WHERE p.id = 'bv-04-016'
AND NOT EXISTS (SELECT 1 FROM personality_identity_reviews pir WHERE pir.existing_personality_id = p.id AND pir.candidate_name = 'Vamana');
INSERT INTO personality_identity_reviews (candidate_name, normalized_name, existing_personality_id, match_reason, resolution_status, notes)
SELECT 'Jayadeva', 'jayadeva', p.id, 'homonymous_classical_identity_review', 'pending', 'p152 (Jayadeva) vs bv-04-013 (Jayadeva of Kenduli): Distinguishes the 12th CE Sena court poet Jayadeva of Kenduli (Gita Govinda) from 13th CE dramatist and rhetorician Piyushavarsha Jayadeva (Prasannaraghava and Chandraloka) pending editorial consolidation review.'
FROM personalities p WHERE p.id = 'bv-04-013'
AND NOT EXISTS (SELECT 1 FROM personality_identity_reviews pir WHERE pir.existing_personality_id = p.id AND pir.candidate_name = 'Jayadeva');
