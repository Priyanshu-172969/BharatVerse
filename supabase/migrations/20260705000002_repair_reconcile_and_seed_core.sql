/*
# Phase 1.2: Repair Enrichment Mismatches, Seed Missing Core Personalities (p1-p10),
# Safe Duplicate Reconciliation & Permanent Normalized-Name Uniqueness

1. Restores missing core records `p1`–`p10` if absent (fresh clone safety) without
   overwriting existing live rows (`ON CONFLICT (id) DO NOTHING`), and ensures
   `p1`–`p10` hold accurate metadata.
2. Repairs the 10 records (`p25`–`p31`, `p33`–`p34`, `p42`) whose fields were
   overwritten by misaligned IDs in `20260702143401_20260702_enrich_batch_d_southern_dynasties.sql`.
3. Reconciles remaining exact, transliteration, and title-variant duplicate pairs
   using a full transaction-safe merge helper that:
   - Snapshots the dropped record into `personality_archive_log`
   - Merges non-null biographical fields, alternate names, and search aliases
   - Reassigns `event_personalities`, `personality_dynasties`, `personality_relationships`,
     `evidence_sources`, and `collections.personality_ids`
   - Records a non-self redirect in `personality_redirect_map`
4. Archives non-person entries (places, books, collective houses, generic titles) into
   `personality_archive_log`.
5. Classifies epic/legendary figures (`is_historical = false`, `status = 'archived'`) and
   archives off-scope contemporary post-1947 political officeholders / foreign non-Indian
   monarchs and East Asian lineages lacking direct Indian historical presence.
6. Enforces permanent `normalized_name` uniqueness via UNIQUE index + trigger.
*/

-- ─── 1. Seed Missing Core Personalities (p1-p10) Safely ───────────────────────
-- On a clean replay, earlier bulk inserts (e.g., p1267 'Aryabhata') may already hold
-- one of the canonical p1-p10 slugs before Section 4/7 reconciles them into p1-p10.
UPDATE personalities
SET slug = slug || '-preseed-' || id
WHERE id NOT IN ('p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10')
  AND slug IN (
    'chandragupta-maurya',
    'ashoka-the-great',
    'chanakya',
    'samudragupta',
    'aryabhata',
    'kalidasa',
    'rajaraja-chola-i',
    'shivaji-maharaj',
    'mahatma-gandhi',
    'siddhartha-gautama-buddha'
  );

INSERT INTO personalities (id, name, slug, title, gender, birth_year, death_year, birth_text, death_text, categories, civilization, historical_period, dynasty, kingdom, religion, occupation, birthplace, death_place, region, present_state, present_country, short_description, famous_for, achievements, notable_works, notable_titles, active_start_year, active_end_year, century, father, mother, spouse, children, teacher, students, predecessor, successor, contemporaries, related_people, related_events, related_dynasties, wikipedia_url, keywords, search_aliases, meta_description, era_id, primary_dynasty_id, verified, featured, is_historical, status)
VALUES
  ('p1', 'Chandragupta Maurya', 'chandragupta-maurya', 'Emperor', 'Male', -350, -297, 'c. 350 BCE', 'c. 297 BCE',
   ARRAY['Ruler','Military','Administrator'], 'Mauryan Empire', 'Ancient India', 'Maurya Dynasty', 'Magadha', 'Jainism',
   ARRAY['Emperor','Ruler'], 'Pataliputra', 'Shravanabelagola', 'Magadha', 'Bihar', 'India',
   'Chandragupta Maurya founded the Mauryan Empire around 321 BCE and unified most of the Indian subcontinent under centralized administration.',
   'Founded the Mauryan Empire with guidance from Chanakya and established a treaty with Seleucus I Nicator.',
   ARRAY['Founded the Mauryan Empire','Unified most of the Indian subcontinent','Negotiated treaty with Seleucus I Nicator','Established centralized administration'],
   ARRAY[]::TEXT[], ARRAY['Emperor','Maharaja'], -321, -297, '4th century BCE',
   NULL, NULL, NULL, ARRAY['Bindusara'], ARRAY['Chanakya'], ARRAY[]::TEXT[], NULL, 'Bindusara',
   ARRAY['Chanakya','Seleucus I Nicator','Megasthenes'], ARRAY['Chanakya','Bindusara','Seleucus I Nicator'],
   ARRAY['e4'], ARRAY['Maurya Dynasty'], 'https://en.wikipedia.org/wiki/Chandragupta_Maurya',
   ARRAY['Chandragupta Maurya','Mauryan Empire','Magadha','Chanakya'], ARRAY['Chandragupta','Sandrocottus'],
   'Chandragupta Maurya founded the Mauryan Empire and unified most of the Indian subcontinent in the late 4th century BCE.',
   'era-mauryan', 'maurya', true, true, true, 'published'),

  ('p2', 'Ashoka the Great', 'ashoka-the-great', 'Emperor', 'Male', -304, -232, 'c. 304 BCE', 'c. 232 BCE',
   ARRAY['Ruler','Reformer','Patron of Buddhism'], 'Mauryan Empire', 'Ancient India', 'Maurya Dynasty', 'Magadha', 'Buddhism',
   ARRAY['Emperor','Ruler'], 'Pataliputra', 'Pataliputra', 'Magadha', 'Bihar', 'India',
   'Ashoka was the third Mauryan emperor who ruled nearly the entire Indian subcontinent and promulgated rock and pillar edicts proclaiming Dhamma after the Kalinga War.',
   'Issued the Ashokan rock and pillar edicts and championed non-violence, religious tolerance, and public welfare.',
   ARRAY['Expanded the Mauryan Empire across South Asia','Inscribed Rock and Pillar Edicts across the subcontinent','Dispatched Buddhist missions to Sri Lanka and Hellenistic kingdoms'],
   ARRAY['Ashokan Edicts'], ARRAY['Devanampriya','Priyadarsi'], -268, -232, '3rd century BCE',
   'Bindusara', 'Subhadrangi', ARRAY['Devi','Kaurwaki'], ARRAY['Mahinda','Sanghamitta','Kunala'], ARRAY[]::TEXT[], ARRAY[]::TEXT[], 'Bindusara', 'Dasaratha Maurya',
   ARRAY['Antiochus II','Ptolemy II'], ARRAY['Bindusara','Mahinda','Sanghamitta'],
   ARRAY['e5','e17'], ARRAY['Maurya Dynasty'], 'https://en.wikipedia.org/wiki/Ashoka',
   ARRAY['Ashoka','Mauryan Empire','Kalinga War','Rock Edicts','Dhamma'], ARRAY['Ashoka','Asoka','Devanampriya Priyadarsi'],
   'Emperor Ashoka (c. 304–232 BCE) ruled the Mauryan Empire and inscribed edicts proclaiming Dhamma after the Kalinga War.',
   'era-mauryan', 'maurya', true, true, true, 'published'),

  ('p3', 'Chanakya', 'chanakya', 'Royal Advisor & Philosopher', 'Male', -375, -283, 'c. 375 BCE', 'c. 283 BCE',
   ARRAY['Scholar','Administrator','Philosopher'], 'Mauryan Empire', 'Ancient India', 'Maurya Dynasty', 'Magadha', 'Hinduism',
   ARRAY['Statesman','Teacher','Economist'], 'Takshashila', 'Pataliputra', 'Gandhara & Magadha', 'Bihar', 'India',
   'Chanakya, known as Kautilya and Vishnugupta, was the strategist and chief advisor behind Chandragupta Maurya''s rise and the traditional author of the Arthashastra.',
   'Authored the Arthashastra tradition on statecraft, taxation, law, and diplomacy.',
   ARRAY['Advised Chandragupta Maurya in overthrowing Nanda rule','Systematized statecraft and political economy in the Arthashastra'],
   ARRAY['Arthashastra','Chanakya Niti'], ARRAY['Kautilya','Vishnugupta'], -325, -283, '4th-3rd century BCE',
   NULL, NULL, NULL, NULL, ARRAY[]::TEXT[], ARRAY['Chandragupta Maurya'], NULL, NULL,
   ARRAY['Chandragupta Maurya','Bindusara'], ARRAY['Chandragupta Maurya','Bindusara'],
   ARRAY['e4','e18'], ARRAY['Maurya Dynasty'], 'https://en.wikipedia.org/wiki/Chanakya',
   ARRAY['Chanakya','Kautilya','Arthashastra','Mauryan Empire','Takshashila'], ARRAY['Kautilya','Vishnugupta'],
   'Chanakya (Kautilya) advised Chandragupta Maurya and is credited with the foundational Sanskrit treatise Arthashastra.',
   'era-mauryan', 'maurya', true, true, true, 'published'),

  ('p4', 'Samudragupta', 'samudragupta', 'Emperor', 'Male', NULL, 375, 'c. early 4th century CE', 'c. 375 CE',
   ARRAY['Ruler','Military','Patron of Arts'], 'Gupta Empire', 'Classical India', 'Gupta Dynasty', 'Magadha', 'Hinduism',
   ARRAY['Emperor','Military Commander'], 'Pataliputra', NULL, 'Magadha', 'Bihar', 'India',
   'Samudragupta was the second Gupta emperor whose northern and southern military campaigns and cultural patronage are documented in Harisena''s Allahabad Pillar Inscription.',
   'Expanded Gupta hegemony across Aryavarta and Dakshinapatha as recorded on the Prayaga Prashasti.',
   ARRAY['Consolidated Gupta imperial authority across northern India','Conducted the Dakshinapatha campaign','Issued diverse gold coinage depicting Ashvamedha and veena performance'],
   ARRAY[]::TEXT[], ARRAY['Kaviraja','Parakramanka'], 335, 375, '4th century CE',
   'Chandragupta I Gupta', 'Kumaradevi', ARRAY['Dattadevi'], ARRAY['Chandragupta II Vikramaditya'], ARRAY[]::TEXT[], ARRAY[]::TEXT[], 'Chandragupta I Gupta', 'Chandragupta II Vikramaditya',
   ARRAY['Harisena'], ARRAY['Chandragupta I Gupta','Chandragupta II Vikramaditya','Harisena'],
   ARRAY['e6'], ARRAY['Gupta Empire'], 'https://en.wikipedia.org/wiki/Samudragupta',
   ARRAY['Samudragupta','Gupta Empire','Prayaga Prashasti','Allahabad Pillar'], ARRAY['Kaviraja'],
   'Samudragupta (r. c. 335–375 CE) expanded the Gupta Empire and was celebrated in the Allahabad Pillar Inscription.',
   'era-gupta', 'gupta', true, true, true, 'published'),

  ('p5', 'Aryabhata', 'aryabhata', 'Mathematician and Astronomer', 'Male', 476, 550, '476 CE', 'c. 550 CE',
   ARRAY['Mathematician','Astronomer','Scholar'], 'Gupta Empire', 'Classical India', 'Gupta Dynasty', 'Magadha', 'Hinduism',
   ARRAY['Mathematician','Astronomer'], 'Ashmaka / Kusumapura', NULL, 'Magadha', 'Bihar', 'India',
   'Aryabhata was a fifth-century mathematician and astronomer who composed the Aryabhatiya in 499 CE, presenting sine tables, pi approximation, and Earth''s axial rotation.',
   'Composed the Aryabhatiya (499 CE), pioneering Indian mathematical astronomy and place-value computation.',
   ARRAY['Composed the Aryabhatiya at age 23 in 499 CE','Computed pi to 3.1416 and tabulated trigonometric sine differences','Explained eclipses geometrically and Earth''s axial rotation'],
   ARRAY['Aryabhatiya','Arya-siddhanta'], ARRAY['Aryabhata I'], 499, 550, '5th-6th century CE',
   NULL, NULL, NULL, NULL, ARRAY[]::TEXT[], ARRAY['Bhaskara I'], NULL, 'Varahamihira',
   ARRAY['Varahamihira'], ARRAY['Bhaskara I','Brahmagupta','Varahamihira'],
   ARRAY['e7'], ARRAY['Gupta Empire'], 'https://en.wikipedia.org/wiki/Aryabhata',
   ARRAY['Aryabhata','Aryabhatiya','Gupta','mathematics','astronomy'], ARRAY['Aryabhata I','Aryabhatta'],
   'Aryabhata (476–c. 550 CE) authored the Aryabhatiya in 499 CE, advancing trigonometry, algebra, and planetary astronomy.',
   'era-gupta', 'gupta', true, true, true, 'published'),

  ('p6', 'Kalidasa', 'kalidasa', 'Classical Sanskrit Poet & Dramatist', 'Male', NULL, NULL, 'c. 4th–5th century CE', 'c. 5th century CE',
   ARRAY['Poet','Dramatist','Scholar'], 'Gupta Empire', 'Classical India', 'Gupta Dynasty', 'Ujjain', 'Hinduism',
   ARRAY['Poet','Playwright'], 'Ujjain', NULL, 'Central India', 'Madhya Pradesh', 'India',
   'Kalidasa was the foremost classical Sanskrit poet and playwright, author of Abhijnanashakuntalam, Meghaduta, Kumarasambhava, and Raghuvamsha.',
   'Composed Abhijnanashakuntalam and Meghaduta, landmarks of classical Sanskrit literature.',
   ARRAY['Authored Abhijnanashakuntalam and Vikramorvashiyam','Composed Meghaduta, Kumarasambhava, and Raghuvamsha'],
   ARRAY['Abhijnanashakuntalam','Meghaduta','Raghuvamsha','Kumarasambhava'], ARRAY['Kavikulaguru'], 380, 440, '4th-5th century CE',
   NULL, NULL, NULL, NULL, ARRAY[]::TEXT[], ARRAY[]::TEXT[], NULL, NULL,
   ARRAY['Chandragupta II Vikramaditya'], ARRAY['Chandragupta II Vikramaditya'],
   ARRAY[]::TEXT[], ARRAY['Gupta Empire'], 'https://en.wikipedia.org/wiki/Kalidasa',
   ARRAY['Kalidasa','Sanskrit','Abhijnanashakuntalam','Meghaduta','Gupta'], ARRAY['Mahakavi Kalidasa'],
   'Kalidasa (c. 4th–5th century CE) was the greatest classical Sanskrit poet and dramatist, author of Shakuntala and Meghaduta.',
   'era-gupta', 'gupta', true, true, true, 'published'),

  ('p7', 'Rajaraja Chola I', 'rajaraja-chola-i', 'Emperor', 'Male', 947, 1014, 'c. 947 CE', '1014 CE',
   ARRAY['Ruler','Patron of Architecture','Military'], 'Chola Empire', 'Medieval India', 'Chola Dynasty', 'Chola Empire', 'Hinduism',
   ARRAY['Emperor','Administrator'], 'Thanjavur', 'Thanjavur', 'South India', 'Tamil Nadu', 'India',
   'Rajaraja Chola I (r. 985–1014 CE) transformed the Chola kingdom into a maritime South Asian empire and built the Brihadeeswara Temple at Thanjavur.',
   'Built the Brihadeeswara Temple at Thanjavur and reorganized Chola land surveys, navy, and inscriptions.',
   ARRAY['Consecrated the Brihadeeswara Temple at Thanjavur in 1010 CE','Expanded Chola rule across South India, Sri Lanka, and Maldives','Instituted systematic revenue surveys and Tamil historical prasastis'],
   ARRAY['Brihadeeswara Temple (Thanjavur)'], ARRAY['Arulmozhivarman','Mummudi Chola'], 985, 1014, '10th-11th century CE',
   'Sundara Chola', 'Vanavan Mahadevi', ARRAY['Lokamahadevi'], ARRAY['Rajendra I Chola','Kundavai'], ARRAY[]::TEXT[], ARRAY[]::TEXT[], 'Uttama Chola', 'Rajendra I Chola',
   ARRAY['Rajendra I Chola'], ARRAY['Rajendra I Chola','Sundara Chola','Uttama Chola'],
   ARRAY['e20'], ARRAY['Chola Empire'], 'https://en.wikipedia.org/wiki/Rajaraja_I',
   ARRAY['Rajaraja Chola I','Chola Empire','Brihadeeswara Temple','Thanjavur'], ARRAY['Arulmozhivarman','Rajaraja I'],
   'Rajaraja Chola I (r. 985–1014 CE) built the Brihadeeswara Temple at Thanjavur and laid the foundations of Chola imperial power.',
   'era-early-medieval', 'chola', true, true, true, 'published'),

  ('p8', 'Shivaji Maharaj', 'shivaji-maharaj', 'Chhatrapati', 'Male', 1630, 1680, '19 February 1630 CE', '3 April 1680 CE',
   ARRAY['Ruler','Founder','Military','Administrator'], 'Maratha Confederacy', 'Early Modern India', 'Maratha Empire', 'Maratha Swarajya', 'Hinduism',
   ARRAY['Monarch','Military Strategist'], 'Shivneri Fort', 'Raigad Fort', 'Western India', 'Maharashtra', 'India',
   'Shivaji Bhonsle founded the Maratha Swarajya in western India, instituted the Ashta Pradhan council, and was crowned Chhatrapati at Raigad Fort in 1674.',
   'Founded the Maratha Empire, pioneered Sahyadri hill-fort and guerrilla tactics, and built a coastal navy.',
   ARRAY['Crowned Chhatrapati at Raigad Fort in 1674','Established the Ashta Pradhan council and salaried administration','Built coastal naval forts including Sindhudurg and Vijaydurg'],
   ARRAY['Rajyavyavaharakosha (commissioned)'], ARRAY['Chhatrapati'], 1646, 1680, '17th century CE',
   'Shahaji Bhonsle', 'Jijabai', ARRAY['Saibai','Soyarabai'], ARRAY['Sambhaji','Rajaram'], ARRAY['Dadoji Konddeo'], ARRAY[]::TEXT[], NULL, 'Sambhaji',
   ARRAY['Aurangzeb','Jijabai'], ARRAY['Jijabai','Sambhaji','Rajaram','Aurangzeb'],
   ARRAY['e10'], ARRAY['Maratha Empire'], 'https://en.wikipedia.org/wiki/Shivaji',
   ARRAY['Shivaji','Chhatrapati','Maratha','Raigad','Swarajya'], ARRAY['Shivaji','Chhatrapati Shivaji','Shivaji Bhonsle'],
   'Shivaji Maharaj (1630–1680) founded the Maratha state and was crowned Chhatrapati at Raigad Fort in 1674.',
   'era-mughal-maratha', 'maratha', true, true, true, 'published'),

  ('p9', 'Mahatma Gandhi', 'mahatma-gandhi', 'Leader of the Indian Independence Movement', 'Male', 1869, 1948, '2 October 1869 CE', '30 January 1948 CE',
   ARRAY['Freedom Fighter','Reformer','Author'], 'Indian Freedom Movement', 'Modern India', NULL, 'British India', 'Hinduism',
   ARRAY['Barrister','Political Leader','Social Reformer'], 'Porbandar', 'New Delhi', 'Western & Pan-India', 'Gujarat', 'India',
   'Mohandas Karamchand Gandhi led India''s mass nonviolent independence movement through Champaran, Non-Cooperation, the 1930 Salt March, and Quit India.',
   'Pioneered Satyagraha and led mass civil disobedience movements culminating in Indian independence in 1947.',
   ARRAY['Led Champaran and Kheda Satyagrahas','Led the 1930 Dandi Salt March and Civil Disobedience Movement','Initiated the 1942 Quit India Movement'],
   ARRAY['Hind Swaraj','The Story of My Experiments with Truth'], ARRAY['Mahatma','Bapu'], 1893, 1948, '19th-20th century CE',
   'Karamchand Gandhi', 'Putlibai', ARRAY['Kasturba Gandhi'], ARRAY['Harilal','Manilal','Ramdas','Devdas'], ARRAY['Gopal Krishna Gokhale'], ARRAY[]::TEXT[], NULL, NULL,
   ARRAY['Jawaharlal Nehru','Sardar Vallabhbhai Patel','Subhas Chandra Bose'], ARRAY['Kasturba Gandhi','Gopal Krishna Gokhale','Jawaharlal Nehru','Sardar Vallabhbhai Patel'],
   ARRAY['e13','e14'], ARRAY[]::TEXT[], 'https://en.wikipedia.org/wiki/Mahatma_Gandhi',
   ARRAY['Mahatma Gandhi','Satyagraha','Dandi March','Indian Independence'], ARRAY['Mohandas Karamchand Gandhi','M.K. Gandhi','Gandhiji'],
   'Mahatma Gandhi (1869–1948) led India''s nonviolent independence struggle through Satyagraha and the 1930 Dandi Salt March.',
   'era-colonial-freedom', NULL, true, true, true, 'published'),

  ('p10', 'Siddhartha Gautama (Buddha)', 'siddhartha-gautama-buddha', 'Philosopher & Founder of Buddhism', 'Male', -563, -483, 'c. 6th–5th century BCE', 'c. 5th–4th century BCE',
   ARRAY['Philosopher','Religious Founder'], 'Mahajanapadas', 'Ancient India', 'Shakya Republic', 'Shakya / Magadha', 'Buddhism',
   ARRAY['Philosopher','Teacher'], 'Lumbini', 'Kushinagar', 'Middle Gangetic Plain', 'Lumbini / Uttar Pradesh', 'Nepal / India',
   'Siddhartha Gautama, known as the Buddha, taught the Four Noble Truths and the Eightfold Path across Kosala and Magadha in the 6th–5th century BCE.',
   'Founded Buddhism and delivered his first discourse at Sarnath, shaping Asian philosophy and civilization.',
   ARRAY['Attained awakening at Bodh Gaya','Delivered the Dhammacakkappavattana Sutta at Sarnath','Established the Buddhist Sangha across Magadha and Kosala'],
   ARRAY['Dhammapada (canonical teachings)','Sutta Pitaka (discourses)'], ARRAY['Shakyamuni','Tathagata','Buddha'], -528, -483, '6th-5th century BCE',
   'Suddhodana', 'Maya', ARRAY['Yashodhara'], ARRAY['Rahula'], ARRAY['Alara Kalama','Uddaka Ramaputta'], ARRAY['Ananda','Sariputta','Moggallana'], NULL, NULL,
   ARRAY['Bimbisara','Ajatashatru','Mahavira'], ARRAY['Ananda','Sariputta','Moggallana','Rahula','Yashodhara','Bimbisara'],
   ARRAY[]::TEXT[], ARRAY[]::TEXT[], 'https://en.wikipedia.org/wiki/Gautama_Buddha',
   ARRAY['Buddha','Siddhartha Gautama','Buddhism','Sarnath','Bodh Gaya'], ARRAY['Gautama Buddha','Buddha','Shakyamuni'],
   'Siddhartha Gautama (the Buddha) founded Buddhism in ancient India and taught the Four Noble Truths and Eightfold Path.',
   'era-mahajanapadas', NULL, true, true, true, 'published')
ON CONFLICT (id) DO NOTHING;

-- Ensure p1-p10 always have era_id and primary_dynasty_id even if they already existed
UPDATE personalities SET era_id = COALESCE(era_id, 'era-mauryan'), primary_dynasty_id = COALESCE(primary_dynasty_id, 'maurya'), is_historical = true, status = 'published' WHERE id IN ('p1','p2','p3');
UPDATE personalities SET era_id = COALESCE(era_id, 'era-gupta'), primary_dynasty_id = COALESCE(primary_dynasty_id, 'gupta'), is_historical = true, status = 'published' WHERE id IN ('p4','p5','p6');
UPDATE personalities SET era_id = COALESCE(era_id, 'era-early-medieval'), primary_dynasty_id = COALESCE(primary_dynasty_id, 'chola'), is_historical = true, status = 'published' WHERE id = 'p7';
UPDATE personalities SET era_id = COALESCE(era_id, 'era-mughal-maratha'), primary_dynasty_id = COALESCE(primary_dynasty_id, 'maratha'), is_historical = true, status = 'published' WHERE id = 'p8';
UPDATE personalities SET era_id = COALESCE(era_id, 'era-colonial-freedom'), is_historical = true, status = 'published' WHERE id = 'p9';
UPDATE personalities SET era_id = COALESCE(era_id, 'era-mahajanapadas'), is_historical = true, status = 'published' WHERE id = 'p10';

-- ─── 2. Repair Records Corrupted by Misaligned IDs in Batch D ─────────────────
-- Disambiguate any earlier duplicate row holding a Section-2 target slug before
-- Section 4/7 reconciles duplicates safely.
UPDATE personalities
SET slug = slug || '-preseed-' || id
WHERE id NOT IN ('p26', 'p27', 'p28', 'p29', 'p30', 'p31', 'p33', 'p34', 'p42')
  AND slug IN (
    'chandragupta-i-gupta',
    'kumaragupta-i',
    'skandagupta',
    'purugupta',
    'budhagupta',
    'harshavardhana',
    'narasimhavarman-i',
    'rajasimha-pallava',
    'devapala'
  );

-- Reset p25-p31, p33-p34, p42 ONLY if their slug was overwritten by the wrong historical person
UPDATE personalities SET
  name = 'Vasudeva I Kushan', slug = 'vasudeva-i-kushan-dup', title = 'Emperor',
  civilization = 'Kushan Empire', historical_period = 'Post-Mauryan India', dynasty = 'Kushan Empire',
  short_description = NULL, famous_for = NULL, notable_works = NULL, wikipedia_url = NULL, updated_at = NOW()
WHERE id = 'p25' AND slug = 'krishna-i';

UPDATE personalities SET
  name = 'Chandragupta I Gupta', slug = 'chandragupta-i-gupta', title = 'Maharajadhiraja',
  civilization = 'Gupta Empire', historical_period = 'Classical India', dynasty = 'Gupta Dynasty',
  kingdom = 'Magadha', region = 'Northern India', present_state = 'Bihar', present_country = 'India',
  birth_year = NULL, death_year = 335, birth_text = NULL, death_text = 'c. 335 CE',
  active_start_year = 319, active_end_year = 335, century = '4th century CE',
  short_description = 'Chandragupta I was the first sovereign Maharajadhiraja of the Gupta Empire (r. c. 319–335 CE), uniting Magadha and Saketa through his marriage alliance with the Licchavi princess Kumaradevi.',
  famous_for = 'Establishing the imperial Gupta Era (319–320 CE) and forging the Licchavi marriage alliance.',
  achievements = ARRAY['Assumed the imperial title Maharajadhiraja','Inaugurated the Gupta Era in 319–320 CE','Formed strategic alliance with the Licchavis via marriage to Kumaradevi'],
  notable_works = ARRAY[]::TEXT[], notable_titles = ARRAY['Maharajadhiraja'],
  father = 'Ghatotkacha', spouse = ARRAY['Kumaradevi'], children = ARRAY['Samudragupta'],
  predecessor = 'Ghatotkacha', successor = 'Samudragupta',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Chandragupta_I',
  era_id = 'era-gupta', primary_dynasty_id = 'gupta', verified = true, featured = true, updated_at = NOW()
WHERE id = 'p26' AND slug = 'dhruva-dharavarsha';

UPDATE personalities SET
  name = 'Kumaragupta I', slug = 'kumaragupta-i', title = 'Emperor',
  civilization = 'Gupta Empire', historical_period = 'Classical India', dynasty = 'Gupta Dynasty',
  kingdom = 'Magadha', region = 'Northern India', present_state = 'Bihar', present_country = 'India',
  birth_year = NULL, death_year = 455, birth_text = NULL, death_text = 'c. 455 CE',
  active_start_year = 415, active_end_year = 455, century = '5th century CE',
  short_description = 'Kumaragupta I ruled the Gupta Empire from c. 415 to 455 CE, maintaining imperial prosperity from Gujarat to Bengal and traditionally patronizing the foundation of Nalanda Mahavihara.',
  famous_for = 'Sustaining the Gupta Empire over four decades and early patronage associated with Nalanda.',
  achievements = ARRAY['Maintained Gupta territorial stability for four decades','Issued extensive gold and silver coinage','Associated with early monastic patronage at Nalanda (as Shakraditya)'],
  notable_works = ARRAY[]::TEXT[], notable_titles = ARRAY['Mahendraditya','Shakraditya','Maharajadhiraja'],
  father = 'Chandragupta II', mother = 'Dhruvadevi', children = ARRAY['Skandagupta','Purugupta'],
  predecessor = 'Chandragupta II', successor = 'Skandagupta',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Kumaragupta_I',
  era_id = 'era-gupta', primary_dynasty_id = 'gupta', verified = true, featured = false, updated_at = NOW()
WHERE id = 'p27' AND slug = 'govinda-iii';

UPDATE personalities SET
  name = 'Skandagupta', slug = 'skandagupta', title = 'Emperor',
  civilization = 'Gupta Empire', historical_period = 'Classical India', dynasty = 'Gupta Dynasty',
  kingdom = 'Magadha', region = 'Northern India', present_state = 'Bihar', present_country = 'India',
  birth_year = NULL, death_year = 467, birth_text = NULL, death_text = 'c. 467 CE',
  active_start_year = 455, active_end_year = 467, century = '5th century CE',
  short_description = 'Skandagupta (r. c. 455–467 CE) repelled the Huna invasions as commemorated in the Bhitari pillar inscription and repaired the Sudarshana Lake embankment recorded at Junagadh.',
  famous_for = 'Defeating the Huna invasions and preserving Gupta imperial stability.',
  achievements = ARRAY['Repelled Huna invasions recorded in the Bhitari Pillar Inscription','Repaired Sudarshana Lake embankment recorded in the Junagadh Rock Inscription'],
  notable_works = ARRAY[]::TEXT[], notable_titles = ARRAY['Kramaditya','Vikramaditya'],
  father = 'Kumaragupta I', predecessor = 'Kumaragupta I', successor = 'Purugupta',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Skandagupta',
  era_id = 'era-gupta', primary_dynasty_id = 'gupta', verified = true, featured = false, updated_at = NOW()
WHERE id = 'p28' AND slug = 'amoghavarsha-i';

UPDATE personalities SET
  name = 'Purugupta', slug = 'purugupta', title = 'Emperor',
  civilization = 'Gupta Empire', historical_period = 'Classical India', dynasty = 'Gupta Dynasty',
  kingdom = 'Magadha', region = 'Northern India', present_state = 'Bihar', present_country = 'India',
  birth_year = NULL, death_year = 473, birth_text = NULL, death_text = 'c. 473 CE',
  active_start_year = 467, active_end_year = 473, century = '5th century CE',
  short_description = 'Purugupta was a late-fifth-century Gupta emperor who succeeded Skandagupta and was ancestor to later Gupta rulers including Budhagupta and Narasimhagupta.',
  famous_for = 'Continuation of the imperial Gupta line after Skandagupta.',
  achievements = ARRAY['Ruled the Gupta Empire in the late 5th century CE'],
  notable_works = ARRAY[]::TEXT[], notable_titles = ARRAY['Prakashaditya'],
  father = 'Kumaragupta I', predecessor = 'Skandagupta', successor = 'Kumaragupta II',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Purugupta',
  era_id = 'era-gupta', primary_dynasty_id = 'gupta', verified = true, featured = false, updated_at = NOW()
WHERE id = 'p29' AND slug = 'pulakeshin-ii';

UPDATE personalities SET
  name = 'Buddhagupta', slug = 'budhagupta', title = 'Emperor',
  civilization = 'Gupta Empire', historical_period = 'Classical India', dynasty = 'Gupta Dynasty',
  kingdom = 'Magadha', region = 'Northern India', present_state = 'Bihar', present_country = 'India',
  birth_year = NULL, death_year = 495, birth_text = NULL, death_text = 'c. 495 CE',
  active_start_year = 477, active_end_year = 495, century = '5th century CE',
  short_description = 'Budhagupta (r. c. 477–495 CE) was the last Gupta ruler to maintain imperial authority across northern India from Malwa to Bengal, as attested by Damodarpur and Eran inscriptions.',
  famous_for = 'Last Gupta emperor holding pan-northern authority attested from Malwa to Bengal.',
  achievements = ARRAY['Preserved Gupta rule from Malwa to North Bengal','Attested in Damodarpur copper plates and the Eran Pillar Inscription'],
  notable_works = ARRAY[]::TEXT[], notable_titles = ARRAY['Maharajadhiraja'],
  father = 'Purugupta', predecessor = 'Kumaragupta II', successor = 'Narasimhagupta',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Budhagupta',
  era_id = 'era-gupta', primary_dynasty_id = 'gupta', verified = true, featured = false, updated_at = NOW()
WHERE id = 'p30' AND slug = 'vikramaditya-ii';

UPDATE personalities SET
  name = 'Harshavardhana', slug = 'harshavardhana', title = 'Emperor',
  civilization = 'Pushyabhuti Dynasty', historical_period = 'Classical India', dynasty = 'Pushyabhuti Dynasty',
  kingdom = 'Kannauj', region = 'Northern India', present_state = 'Uttar Pradesh', present_country = 'India',
  birth_year = 590, death_year = 647, birth_text = 'c. 590 CE', death_text = '647 CE',
  active_start_year = 606, active_end_year = 647, century = '7th century CE',
  short_description = 'Harshavardhana (r. 606–647 CE) of the Pushyabhuti dynasty unified northern India from Kannauj, patronized Xuanzang and Banabhatta, and authored Sanskrit plays.',
  famous_for = 'Unified northern India after the Gupta decline, hosted Xuanzang, and authored Ratnavali, Priyadarsika, and Nagananda.',
  achievements = ARRAY['Unified northern India from Thanesar and Kannauj','Patronized Banabhatta, Xuanzang, and Nalanda Mahavihara','Authored three Sanskrit dramas: Ratnavali, Priyadarsika, Nagananda'],
  notable_works = ARRAY['Ratnavali','Priyadarsika','Nagananda'], notable_titles = ARRAY['Sakalottarapathanatha','Siladitya'],
  father = 'Prabhakaravardhana', mother = 'Yashomati', predecessor = 'Rajyavardhana', successor = NULL,
  wikipedia_url = 'https://en.wikipedia.org/wiki/Harsha',
  era_id = 'era-gupta', primary_dynasty_id = 'pushyabhuti', verified = true, featured = true, updated_at = NOW()
WHERE id = 'p31' AND slug = 'narasimhavarman-i';

UPDATE personalities SET
  name = 'Narasimhavarman I', slug = 'narasimhavarman-i', title = 'Pallava King',
  civilization = 'Pallava Dynasty', historical_period = 'Early Medieval India', dynasty = 'Pallava Dynasty',
  kingdom = 'Kanchipuram', region = 'South India', present_state = 'Tamil Nadu', present_country = 'India',
  birth_year = NULL, death_year = 668, birth_text = NULL, death_text = '668 CE',
  active_start_year = 630, active_end_year = 668, century = '7th century CE',
  short_description = 'Narasimhavarman I (Mamalla, r. 630–668 CE) was a Pallava monarch who defeated Chalukya Pulakeshin II at Vatapi and founded the rock-cut monuments of Mamallapuram.',
  famous_for = 'Defeating Pulakeshin II, sacking Vatapi (Vatapikonda), and commissioning Mamallapuram monuments.',
  achievements = ARRAY['Defeated Chalukya Pulakeshin II in 642 CE','Developed the port and rock-cut architecture of Mamallapuram (Mahabalipuram)'],
  notable_works = ARRAY['Pancha Rathas','Shore & Rock-cut shrines of Mamallapuram'], notable_titles = ARRAY['Mamalla','Vatapikonda'],
  father = 'Mahendravarman I Pallava', predecessor = 'Mahendravarman I Pallava', successor = 'Mahendravarman II',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Narasimhavarman_I',
  era_id = 'era-early-medieval', primary_dynasty_id = 'pallava', verified = true, featured = true, updated_at = NOW()
WHERE id = 'p33' AND slug = 'rajendra-i-chola';

UPDATE personalities SET
  name = 'Rajasimha Pallava', slug = 'rajasimha-pallava', title = 'Pallava King',
  civilization = 'Pallava Dynasty', historical_period = 'Early Medieval India', dynasty = 'Pallava Dynasty',
  kingdom = 'Kanchipuram', region = 'South India', present_state = 'Tamil Nadu', present_country = 'India',
  birth_year = NULL, death_year = 728, birth_text = NULL, death_text = 'c. 728 CE',
  active_start_year = 700, active_end_year = 728, century = '8th century CE',
  short_description = 'Narasimhavarman II, known as Rajasimha Pallava (r. c. 700–728 CE), built the structural Shore Temple at Mamallapuram and the Kailasanatha Temple at Kanchipuram.',
  famous_for = 'Building the Shore Temple at Mamallapuram and Kailasanatha Temple at Kanchipuram.',
  achievements = ARRAY['Built the Kailasanatha Temple at Kanchipuram','Constructed the Shore Temple at Mamallapuram','Exchanged embassies with Tang China'],
  notable_works = ARRAY['Kailasanatha Temple (Kanchipuram)','Shore Temple (Mamallapuram)'], notable_titles = ARRAY['Rajasimha'],
  father = 'Parameshvaravarman I', predecessor = 'Parameshvaravarman I', successor = 'Parameshvaravarman II',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Narasimhavarman_II',
  era_id = 'era-early-medieval', primary_dynasty_id = 'pallava', verified = true, featured = false, updated_at = NOW()
WHERE id = 'p34' AND slug = 'rajaraja-ii-chola';

UPDATE personalities SET
  name = 'Devapala', slug = 'devapala', title = 'Pala Emperor',
  civilization = 'Pala Empire', historical_period = 'Early Medieval India', dynasty = 'Pala Empire',
  kingdom = 'Bengal & Bihar', region = 'Eastern India', present_state = 'Bihar / West Bengal', present_country = 'India',
  birth_year = NULL, death_year = 850, birth_text = NULL, death_text = 'c. 850 CE',
  active_start_year = 810, active_end_year = 850, century = '9th century CE',
  short_description = 'Devapala (r. c. 810–850 CE) was the most powerful emperor of the Pala dynasty, expanding Pala rule across eastern and northern India and patronizing Nalanda and Vikramashila.',
  famous_for = 'Extending Pala dominance and issuing the Nalanda copper-plate grant to Balaputradeva of Srivijaya.',
  achievements = ARRAY['Expanded the Pala Empire across Bengal, Bihar, and Assam','Granted five villages to Nalanda Mahavihara on behalf of Balaputradeva of Srivijaya'],
  notable_works = ARRAY[]::TEXT[], notable_titles = ARRAY['Paramesvara','Paramabhattaraka','Maharajadhiraja'],
  father = 'Dharmapala Pala', predecessor = 'Dharmapala Pala', successor = 'Vigrahapala I',
  wikipedia_url = 'https://en.wikipedia.org/wiki/Devapala_of_Bengal',
  era_id = 'era-early-medieval', primary_dynasty_id = 'pala', verified = true, featured = false, updated_at = NOW()
WHERE id = 'p42' AND slug = 'kakatiya-prataparudra';

-- ─── 3. Transaction-Safe Reconciliation Helper ────────────────────────────────
CREATE OR REPLACE FUNCTION pg_temp.safe_reconcile_personality(
  p_keep_id text,
  p_drop_id text,
  p_reason text
) RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_keep personalities%ROWTYPE;
  v_drop personalities%ROWTYPE;
BEGIN
  IF p_keep_id IS NULL OR p_drop_id IS NULL OR p_keep_id = p_drop_id THEN
    RETURN;
  END IF;

  SELECT * INTO v_keep FROM personalities WHERE id = p_keep_id;
  SELECT * INTO v_drop FROM personalities WHERE id = p_drop_id;

  IF v_keep.id IS NULL OR v_drop.id IS NULL THEN
    RETURN;
  END IF;

  -- 1. Snapshot dropped row before any modification
  INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)
  VALUES (v_drop.id, v_drop.name, p_reason, to_jsonb(v_drop));

  -- 2. Merge non-conflicting fields & arrays onto canonical record
  UPDATE personalities SET
    alternate_names = ARRAY(
      SELECT DISTINCT x FROM unnest(
        coalesce(v_keep.alternate_names, '{}')
        || coalesce(v_drop.alternate_names, '{}')
        || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END
      ) AS x WHERE x IS NOT NULL AND btrim(x) <> ''
    ),
    search_aliases = ARRAY(
      SELECT DISTINCT x FROM unnest(
        coalesce(v_keep.search_aliases, '{}')
        || coalesce(v_drop.search_aliases, '{}')
        || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END
      ) AS x WHERE x IS NOT NULL AND btrim(x) <> ''
    ),
    title = COALESCE(v_keep.title, v_drop.title),
    gender = COALESCE(v_keep.gender, v_drop.gender),
    role = COALESCE(v_keep.role, v_drop.role),
    era = COALESCE(v_keep.era, v_drop.era),
    legacy = COALESCE(v_keep.legacy, v_drop.legacy),
    biography = COALESCE(v_keep.biography, v_drop.biography),
    short_description = COALESCE(v_keep.short_description, v_drop.short_description),
    famous_for = COALESCE(v_keep.famous_for, v_drop.famous_for),
    birth_year = COALESCE(v_keep.birth_year, v_drop.birth_year),
    death_year = COALESCE(v_keep.death_year, v_drop.death_year),
    birth_text = COALESCE(v_keep.birth_text, v_drop.birth_text),
    death_text = COALESCE(v_keep.death_text, v_drop.death_text),
    active_start_year = COALESCE(v_keep.active_start_year, v_drop.active_start_year),
    active_end_year = COALESCE(v_keep.active_end_year, v_drop.active_end_year),
    century = COALESCE(v_keep.century, v_drop.century),
    civilization = COALESCE(v_keep.civilization, v_drop.civilization),
    civilization_id = COALESCE(v_keep.civilization_id, v_drop.civilization_id),
    historical_period = COALESCE(v_keep.historical_period, v_drop.historical_period),
    dynasty = COALESCE(v_keep.dynasty, v_drop.dynasty),
    kingdom = COALESCE(v_keep.kingdom, v_drop.kingdom),
    religion = COALESCE(v_keep.religion, v_drop.religion),
    birthplace = COALESCE(v_keep.birthplace, v_drop.birthplace),
    death_place = COALESCE(v_keep.death_place, v_drop.death_place),
    region = COALESCE(v_keep.region, v_drop.region),
    present_state = COALESCE(v_keep.present_state, v_drop.present_state),
    present_country = COALESCE(v_keep.present_country, v_drop.present_country),
    era_id = COALESCE(v_keep.era_id, v_drop.era_id),
    primary_dynasty_id = COALESCE(v_keep.primary_dynasty_id, v_drop.primary_dynasty_id),
    father = COALESCE(v_keep.father, v_drop.father),
    mother = COALESCE(v_keep.mother, v_drop.mother),
    predecessor = COALESCE(v_keep.predecessor, v_drop.predecessor),
    successor = COALESCE(v_keep.successor, v_drop.successor),
    wikipedia_url = COALESCE(v_keep.wikipedia_url, v_drop.wikipedia_url),
    britannica_url = COALESCE(v_keep.britannica_url, v_drop.britannica_url),
    meta_description = COALESCE(v_keep.meta_description, v_drop.meta_description),
    categories = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.categories, '{}') || coalesce(v_drop.categories, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    occupation = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.occupation, '{}') || coalesce(v_drop.occupation, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    achievements = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.achievements, '{}') || coalesce(v_drop.achievements, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    notable_works = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.notable_works, '{}') || coalesce(v_drop.notable_works, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    notable_titles = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.notable_titles, '{}') || coalesce(v_drop.notable_titles, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    related_events = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.related_events, '{}') || coalesce(v_drop.related_events, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    related_people = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.related_people, '{}') || coalesce(v_drop.related_people, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    official_sources = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.official_sources, '{}') || coalesce(v_drop.official_sources, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    "references" = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep."references", '{}') || coalesce(v_drop."references", '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    citations = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.citations, '{}') || coalesce(v_drop.citations, '{}')) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),
    featured = (coalesce(v_keep.featured, false) OR coalesce(v_drop.featured, false)),
    updated_at = now()
  WHERE id = p_keep_id;

  -- 3. Reassign join tables safely before deleting dropped row
  INSERT INTO event_personalities (event_id, personality_id, role)
  SELECT event_id, p_keep_id, role FROM event_personalities WHERE personality_id = p_drop_id
  ON CONFLICT (event_id, personality_id) DO NOTHING;
  DELETE FROM event_personalities WHERE personality_id = p_drop_id;

  INSERT INTO personality_dynasties (personality_id, dynasty_id, role, reign_start_year, reign_end_year)
  SELECT p_keep_id, dynasty_id, role, reign_start_year, reign_end_year FROM personality_dynasties WHERE personality_id = p_drop_id
  ON CONFLICT (personality_id, dynasty_id) DO NOTHING;
  DELETE FROM personality_dynasties WHERE personality_id = p_drop_id;

  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)
  SELECT p_keep_id, target_id, relationship_type, notes
  FROM personality_relationships
  WHERE source_id = p_drop_id AND target_id <> p_keep_id
  ON CONFLICT (source_id, target_id, relationship_type) DO NOTHING;
  DELETE FROM personality_relationships WHERE source_id = p_drop_id;

  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)
  SELECT source_id, p_keep_id, relationship_type, notes
  FROM personality_relationships
  WHERE target_id = p_drop_id AND source_id <> p_keep_id
  ON CONFLICT (source_id, target_id, relationship_type) DO NOTHING;
  DELETE FROM personality_relationships WHERE target_id = p_drop_id;

  UPDATE evidence_sources
  SET personality_id = p_keep_id, entity_id = p_keep_id
  WHERE personality_id = p_drop_id;

  UPDATE collections
  SET personality_ids = ARRAY(
    SELECT DISTINCT CASE WHEN x = p_drop_id THEN p_keep_id ELSE x END
    FROM unnest(personality_ids) AS x
  )
  WHERE personality_ids @> ARRAY[p_drop_id];

  -- 4. Update existing redirect chains pointing to p_drop_id -> p_keep_id
  UPDATE personality_redirect_map
  SET canonical_id = p_keep_id
  WHERE canonical_id = p_drop_id AND old_id <> p_keep_id;

  INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)
  VALUES (p_drop_id, p_keep_id, v_drop.name, p_reason)
  ON CONFLICT (old_id) DO UPDATE SET
    canonical_id = EXCLUDED.canonical_id,
    reason = EXCLUDED.reason,
    reconciled_at = now();

  -- 5. Delete dropped record
  DELETE FROM personalities WHERE id = p_drop_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.reconcile_by_names(
  p_keep_name text,
  p_drop_name text,
  p_reason text DEFAULT 'duplicate_identity_reconciled'
) RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_keep_id text;
  v_drop_id text;
BEGIN
  SELECT id INTO v_keep_id
  FROM personalities
  WHERE lower(name) = lower(p_keep_name)
  ORDER BY (short_description IS NOT NULL) DESC, featured DESC, length(id), id
  LIMIT 1;

  SELECT id INTO v_drop_id
  FROM personalities
  WHERE lower(name) = lower(p_drop_name) AND id <> coalesce(v_keep_id, '')
  ORDER BY (short_description IS NOT NULL) DESC, length(id), id
  LIMIT 1;

  IF v_keep_id IS NOT NULL AND v_drop_id IS NOT NULL THEN
    PERFORM pg_temp.safe_reconcile_personality(v_keep_id, v_drop_id, p_reason);
  END IF;
END;
$$;

-- ─── 4. Reconcile Known Duplicates & Spelling Variants ────────────────────────
SELECT pg_temp.reconcile_by_names('Aryabhata', 'Aryabhata', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kalidasa', 'Kalidasa contemporary', 'placeholder_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Vasudeva I', 'Vasudeva I Kushan', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Vasudeva I', 'Vasudeva Kushan', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kanishka I', 'Kanishka I Kushan', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Buddhagupta', 'Budhagupta', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Narasimhavarman I', 'Narasimhavarman I Mamalla', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Rajasimha Pallava', 'Rajasimha Narasimhavarman II', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Nandivarman II', 'Nandivarman II Pallavamalla', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Nripatunga', 'Nripatunga Varman', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Aparajita Pallava', 'Aparajita Varman', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Devapala', 'Devapala Pala', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Vidyadhara', 'Vidyadhara Chandela', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Yashovarman II', 'Yashovarman II Chandela', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Paramardi Chandela', 'Paramardi', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Paramardi Chandela', 'Paramardi Dev', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kokalla I Kalachuri', 'Kalachuri Kokalla I', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Vikramaditya V', 'Vikramaditya V Tailapa', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Vikramaditya VI', 'Vikramaditya VI Tailapa', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Sindhuraja', 'Paramara Sindhuraja', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Arjunavarman I', 'Arjunavarman', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Govinda II', 'Rashtrakuta Govinda II', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Parantaka II Chola', 'Parantaka II', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kulottunga I', 'Kulottunga Chola I Eastern', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Uttama Chola', 'Madhurantaka Uttama', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Ballala III', 'Veera Ballala III', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Rudradeva Kakatiya', 'Kakatiya Prataparudra I', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Ganapati Deva', 'Ganapatideva II', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Senguttuvan Chera', 'Chera King Senguttuvan', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Ilango Adigal', 'Ilango Adigal author', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Sattanar', 'Sattanar poet', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kapilar', 'Kapilar Sangam', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kapilar', 'Kabilar', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Avvaiyar', 'Avvaiyar Sangam', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Avvaiyar', 'Auvaiyar', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Thiruvalluvar', 'Tiruvalluvar', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Nakkeerar', 'Nakkirar', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Andal', 'Andal poetess', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Andal', 'Kodai Nachiyar', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Appar', 'Appar Tevaram', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Sambandar', 'Thirugnana Sambandar', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Sundarar', 'Sundaramurthi', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Sekkizhar', 'Sekkizhar Periyapuranam', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kambar', 'Kamban', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Basaveshwara', 'Basava', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Jnaneswar', 'Jnandev', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Samartha Ramdas', 'Ramdas Swami', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Samartha Ramdas', 'Ramdas', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Mirabai', 'Meerabai', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Tulsidas', 'Goswami Tulsidas', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Ravidas', 'Raidas', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Kshemendra', 'Kshemendra literary', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Somadeva', 'Somadeva Kathasaritsagara', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Bilhana', 'Bilhana Vikramankadevacharita', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kalhana', 'Kalhana Rajatarangini', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Shrivara', 'Srivara', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Samantabhadra', 'Samantabhadra Jain', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Mahaviracharya', 'Mahavira Jain mathematician', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Shridhara', 'Shridhara Acharya', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Udayadivakara', 'Udayadivakara II', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Manjula', 'Munjala', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Palakapya', 'Palkapya', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Shalihotra', 'Salihotra', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Jivaka', 'Jivaka Komarabhacca', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Atreya Punarvasu', 'Atreya', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kanada', 'Uluka', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Gautama Nyaya', 'Akshapada', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Nagarjuna', 'Nagarjuna Bodhisattva', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Dignaga', 'Dignaga Buddhist', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Dharmakirti', 'Dharmakirti Buddhist', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Chandrakirti', 'Chandrakirti Buddhist', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Atisha', 'Dipankara', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Mahavira', 'Mahavira Vardhamana', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Mahavira', 'Nigantha Nataputta', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Makkhali Gosala', 'Ajivika Makkhali Gosala', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Gautama Indrabhuti', 'Gautama Swami', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Sudharman Swami', 'Sudharman', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Jambusvami', 'Jambu', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Sthavira Mahagiri', 'Arya Mahagiri', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Suhastin', 'Arya Suhastin', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Sambhutavijaya', 'Arya Sambhutavijaya', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Menander I', 'Menander I Milinda', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Seleucus I Nicator', 'Seleucus Nicator', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Demetrius I', 'Demetrius I Indo-Greek', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Maues', 'Maues Indo-Scythian', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Kharavela', 'Kharavela Jain patron', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Rudradaman I', 'Satrap Rudradaman', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Nahapana', 'Kshaharata Nahapana', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Hala', 'Hala Satavahana', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Pulomavi II', 'Pulomavi II Satavahana', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Mrigendra', 'Mrigendra Satakarni', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Devabhuti', 'Devabhuti Shunga', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Susharman', 'Susarman Kanva', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Narayana', 'Narayana Kanva', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Shashanka', 'Shashanka Gauda', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Bhaskaravarman', 'Bhaskaravarman Kamarupa', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Mahendravarman', 'Mahendravarman Kamarupa', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Banda Singh Bahadur', 'Baba Banda Singh', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Ranjit Singh', 'Maharaja Ranjit Singh', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Jai Singh Kanhaiya', 'Jai Singh Kanheya', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Gulab Singh', 'Gulab Singh Jammu', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Zorawar Singh', 'Wazir Zorawar Singh', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Mian Dido', 'Mian Dido Jamwal', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Wazir Akbar Khan', 'Mohammad Akbar Khan', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Asaf Jah I', 'Nizam ul Mulk', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Bahadur Shah II', 'Bahadur Shah Zafar', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Tansen', 'Miyan Tansen', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Firishta', 'Muhammad Qasim Firishta', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Badauni', 'Abdul Qadir Badauni', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Noor Jahan', 'Mihar-un-Nissa', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Jijabai', 'Rajmata Jijau', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Pazhassi Raja', 'Kerala Varma Pazhassi', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Krishna Raja Wadiyar IV', 'Nalvadi Krishnaraja Wadiyar', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Dharma Raja', 'Rama Varma', 'alias_duplicate_reconciled');
SELECT pg_temp.reconcile_by_names('Al-Biruni', 'Alberuni', 'spelling_variant_reconciled');
SELECT pg_temp.reconcile_by_names('Nicolo de Conti', 'Nicolo Conti', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Abdur Razzaq Samarqandi', 'Abdur Razzaq', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('John Marshall', 'John Marshall archaeologist', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('K.A. Nilakanta Sastri', 'Nilakanta Sastri', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('K.A. Nilakanta Sastri', 'K.A.N. Sastri', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('D.C. Sircar', 'Sircar', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('K.V. Ramesh', 'K.V. Ramesh epigraphist', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('K.R. Srinivasan', 'K.R. Srinivasan archaeologist', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Shah Shuja', 'Shuja Shah', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Mahmud Shah', 'Shah Mahmud', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Rudrasena II', 'Rudrasena II Kshatrapa', 'duplicate_identity_reconciled');
SELECT pg_temp.reconcile_by_names('Gelongma Palmo', 'Bhikshuni Lakshmi', 'alias_duplicate_reconciled');

-- Clean ambiguous / truncated names into full canonical historical names
UPDATE personalities SET name = 'Subramania Bharati', search_aliases = ARRAY['Bharati','Mahakavi Bharati'] WHERE lower(name) = 'bharati' AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE lower(p2.name) = 'subramania bharati');
UPDATE personalities SET name = 'Shivaram Rajguru', search_aliases = ARRAY['Rajguru'] WHERE lower(name) = 'rajguru' AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE lower(p2.name) = 'shivaram rajguru');
UPDATE personalities SET name = 'Sukhdev Thapar', search_aliases = ARRAY['Sukhdev'] WHERE lower(name) = 'sukhdev' AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE lower(p2.name) = 'sukhdev thapar');
UPDATE personalities SET name = 'Mukhtar Ahmed Ansari', search_aliases = ARRAY['Dr. Ansari'] WHERE lower(name) = 'dr. ansari' AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE lower(p2.name) = 'mukhtar ahmed ansari');
UPDATE personalities SET name = 'J.F. Fleet', search_aliases = ARRAY['Fleet'] WHERE lower(name) = 'fleet' AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE lower(p2.name) = 'j.f. fleet');
UPDATE personalities SET name = 'Eugen Hultzsch', search_aliases = ARRAY['Hultzsch'] WHERE lower(name) = 'hultzsch' AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE lower(p2.name) = 'eugen hultzsch');

-- ─── 5. Archive Non-Person Records (Texts, Titles, Places, Collectives) ───────
INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)
SELECT id, name, 'non_person_entity_archived', to_jsonb(personalities.*)
FROM personalities
WHERE name IN (
  'Ajivika',
  'Tajul Maasir',
  'Kashyapa Samhita',
  'Chera Perumals of Makotai',
  'Arakkal Kingdom',
  'Kozhikode Zamorins',
  'Perumpadappu Swaroopam',
  'Zamorin',
  'Saamoothiri',
  'Karmapa',
  'Kashi Naresh',
  'Maharaja Bahadur',
  'Lalgudi Nalayira',
  'Talaiyalanganam victor',
  'Vallikkunnu',
  'Cannanore',
  'Shunga Dynasty Brihadratha II',
  'Tashi Tseringma',
  'Chirakkal Raja',
  'Kolathiri',
  'Valluvanad Raja',
  'Kottayam Raja',
  'Punnathoor Raja',
  'Vettath Raja',
  'Arakkal Bibi'
)
ON CONFLICT DO NOTHING;

DELETE FROM personalities
WHERE name IN (
  'Ajivika',
  'Tajul Maasir',
  'Kashyapa Samhita',
  'Chera Perumals of Makotai',
  'Arakkal Kingdom',
  'Kozhikode Zamorins',
  'Perumpadappu Swaroopam',
  'Zamorin',
  'Saamoothiri',
  'Karmapa',
  'Kashi Naresh',
  'Maharaja Bahadur',
  'Lalgudi Nalayira',
  'Talaiyalanganam victor',
  'Vallikkunnu',
  'Cannanore',
  'Shunga Dynasty Brihadratha II',
  'Tashi Tseringma',
  'Chirakkal Raja',
  'Kolathiri',
  'Valluvanad Raja',
  'Kottayam Raja',
  'Punnathoor Raja',
  'Vettath Raja',
  'Arakkal Bibi'
);

-- ─── 6. Separate Legendary/Epic Figures & Off-Scope Contemporary/Foreign Entries ─
-- Legendary / Mythological / Unverified Epic Figures: mark is_historical=false & archive
UPDATE personalities
SET is_historical = false, verified = false, confidence = 'legendary', status = 'archived'
WHERE name IN (
  'Dhanvantari', 'Vikramaditya (legendary/historical)',
  'Vishwamitra', 'Vashistha', 'Atri', 'Bharadvaja', 'Jamadagni', 'Gautama', 'Gautama Maharishi', 'Kashyapa', 'Agastya',
  'Valmiki', 'Vyasa', 'Parashurama', 'Bhishma', 'Drona', 'Kripa', 'Ashwatthama', 'Karna',
  'Krishna', 'Arjuna', 'Bhima', 'Yudhishthira', 'Nakula', 'Sahadeva', 'Draupadi', 'Kunti', 'Gandhari', 'Vidura',
  'Abhimanyu', 'Parikshit', 'Janamejaya', 'Janaka Videha', 'Dhritarashtra', 'Shvetaketu', 'Sanatkumara',
  'Bahubali', 'Bharata Chakravartin', 'Rishabhanatha', 'Ajitanatha', 'Sambhavanatha', 'Abhinandananatha',
  'Sumatinatha', 'Padmaprabha', 'Suparshvanatha', 'Chandraprabha', 'Pushpadanta Jain', 'Shitalanatha',
  'Shreyansanatha', 'Vasupujya', 'Vimalanatha', 'Anantanatha', 'Dharmanatha', 'Shantinatha', 'Shantinatha Jain',
  'Kunthunatha', 'Aranatha', 'Mallinatha', 'Munisuvrata', 'Naminatha', 'Neminatha', 'Divodasa', 'Vriddhakashyapa'
);

-- Archive post-1947-only political officeholders, living figures, and foreign European/East-Asian lineages lacking direct Indian history scope
UPDATE personalities
SET status = 'archived', editorial_review_notes = 'Archived: post-1947 contemporary political officeholder or non-subcontinent lineage'
WHERE name IN (
  -- Post-1947 political officeholders / living contemporaries
  'Morarji Desai', 'Charan Singh', 'V.V. Giri', 'Fakhruddin Ali Ahmed', 'Neelam Sanjiva Reddy',
  'Giani Zail Singh', 'R. Venkataraman', 'Shankar Dayal Sharma', 'K.R. Narayanan', 'A.P.J. Abdul Kalam',
  'Pratibha Patil', 'Pranab Mukherjee', 'Ram Nath Kovind', 'Droupadi Murmu',
  'E.M.S. Namboodiripad', 'A.K. Gopalan', 'K. Kamaraj', 'Amartya Sen', 'Venkatraman Ramakrishnan',
  'M.T. Vasudevan Nair', 'O.V. Vijayan', 'Kamala Das', 'Sugathakumari', 'Akkitham Achuthan Namboothiri',
  -- European monarchs of Portugal who never ruled locally in India
  'D. Constantino', 'D. Pedro', 'D. Luis', 'D. Antonio', 'D. Francisco', 'D. Duarte', 'D. João', 'D. Sebastian', 'D. Henrique',
  'Philip II', 'Philip III', 'Philip IV', 'John IV', 'Afonso VI', 'Pedro II', 'John V', 'Joseph I',
  'Maria I', 'John VI', 'Pedro IV', 'Maria II', 'Pedro V', 'Luis I', 'Carlos I', 'Manuel II',
  -- East Asian Chan/Seon masters without direct Indian subcontinent historical role
  'Huike', 'Sengcan', 'Daoxin', 'Hongren', 'Huineng', 'Shenxiu', 'Mazu Daoyi', 'Baizhang Huaihai',
  'Linji Yixuan', 'Zhaozhou Congshen', 'Yunmen Wenyan', 'Fayan Wenyi', 'Caoshan Benji', 'Dongshan Liangjie',
  'Wumen Huikai', 'Dahui Zonggao', 'Yuanwu Keqin', 'Taego Bou', 'Jinul', 'Chinul', 'Uisang', 'Wonhyo',
  'Gwangdeok', 'Jajang', 'Myeongnang', 'Doseon', 'Gyunyeo', 'Cheolgam', 'Yejong', 'Uicheon', 'Jinul Bojo',
  'Taego Seon', 'Naong', 'Muhak', 'Gihwa', 'Hamheo', 'Sosan Taesa', 'Seosan', 'Yujeong', 'Sa Myungdang',
  'Gwanghae', 'Cheongheo', 'Hwanseong', 'Pyeongyang', 'Samyeongdang', 'Choui Uisun', 'Daewon', 'Mangong',
  'Seokju', 'Kyongho', 'Hanam', 'Gyeongbong', 'Seongcheol', 'Kusan',
  -- Post-1947 contemporary scholars, writers, and foreign modern leaders
  'B.B. Lal', 'Iravatham Mahadevan', 'Asko Parpola', 'Gregory Possehl', 'Jonathan Mark Kenoyer',
  'Shereen Ratnagar', 'Romila Thapar', 'R.S. Sharma', 'D.N. Jha', 'Irfan Habib',
  'Kesavan Veluthat', 'Noboru Karashima', 'Y. Subbarayalu', 'R. Champakalakshmi', 'Meera Abraham',
  'Burton Stein', 'David Shulman', 'Velcheru Narayana Rao', 'Sanjay Subrahmanyam', 'Muzaffar Alam',
  'Catherine Asher', 'George Michell', 'John Fritz', 'Vasundhara Filliozat', 'Pierre Pichard',
  'S. Settar', 'A. Sundara', 'M.G.S. Narayanan', 'K.V. Ramesh', 'R. Nagaswamy', 'M.A. Dhaky',
  'B.N. Goswamy', 'Upinder Singh', 'Nayanjot Lahiri', 'Himanshu Prabha Ray', 'Shonaleeka Kaul',
  'Kumkum Roy', 'Vijaya Ramaswamy', 'Uma Chakravarti', 'Kumkum Sangari', 'Susie Tharu',
  'K. Satchidanandan', 'A.K. Ramanujan', 'Zahir Shah', 'Mohammad Daoud Khan',
  'Vibhuti Narayan Singh', 'Aditya Narayan Singh', 'Anant Narayan Singh', 'Bhawani Singh', 'G. Sankara Kurup',
  'Thakazhi Sivasankara Pillai', 'Balamani Amma', 'Lallanji Gopal', 'B.N. Puri', 'P.L. Gupta', 'S.K. Maity'
);

-- ─── 7. Reconcile Any Remaining Normalized-Name Collisions Safely ─────────────
DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    WITH ranked AS (
      SELECT
        id,
        public.normalize_personality_name(name) AS nkey,
        first_value(id) OVER (
          PARTITION BY public.normalize_personality_name(name)
          ORDER BY
            (status = 'published') DESC,
            (short_description IS NOT NULL) DESC,
            (slug IS NOT NULL) DESC,
            featured DESC,
            length(id),
            id
        ) AS keep_id,
        row_number() OVER (
          PARTITION BY public.normalize_personality_name(name)
          ORDER BY
            (status = 'published') DESC,
            (short_description IS NOT NULL) DESC,
            (slug IS NOT NULL) DESC,
            featured DESC,
            length(id),
            id
        ) AS rn
      FROM personalities
    )
    SELECT id AS drop_id, keep_id
    FROM ranked
    WHERE rn > 1
  LOOP
    PERFORM pg_temp.safe_reconcile_personality(rec.keep_id, rec.drop_id, 'normalized_name_uniqueness_reconciliation');
  END LOOP;
END $$;

-- ─── 8. Populate normalized_name & Unique Slugs, Then Enforce DB Constraints ──
UPDATE personalities
SET normalized_name = public.normalize_personality_name(name)
WHERE normalized_name IS NULL OR normalized_name <> public.normalize_personality_name(name);

WITH slug_candidates AS (
  SELECT
    id,
    public.slugify_historical_name(name) AS base_slug,
    row_number() OVER (
      PARTITION BY public.slugify_historical_name(name)
      ORDER BY (short_description IS NOT NULL) DESC, featured DESC, length(id), id
    ) AS rn
  FROM personalities
  WHERE slug IS NULL OR btrim(slug) = ''
)
UPDATE personalities p
SET slug = CASE
  WHEN sc.rn = 1 AND NOT EXISTS (SELECT 1 FROM personalities p2 WHERE p2.slug = sc.base_slug AND p2.id <> p.id)
    THEN sc.base_slug
  ELSE sc.base_slug || '-' || p.id
END
FROM slug_candidates sc
WHERE p.id = sc.id;

ALTER TABLE personalities ALTER COLUMN normalized_name SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_personalities_normalized_name_unique
  ON personalities(normalized_name);

-- Trigger ensures every future INSERT or UPDATE maintains normalized_name and slug
CREATE OR REPLACE FUNCTION public.enforce_personality_identity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_base_slug text;
BEGIN
  NEW.normalized_name := public.normalize_personality_name(NEW.name);
  IF NEW.normalized_name IS NULL OR NEW.normalized_name = '' THEN
    RAISE EXCEPTION 'Personality name "%" produces an empty normalized_name', NEW.name;
  END IF;

  IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
    v_base_slug := public.slugify_historical_name(NEW.name);
    IF EXISTS (SELECT 1 FROM personalities WHERE slug = v_base_slug AND id <> NEW.id) THEN
      NEW.slug := v_base_slug || '-' || NEW.id;
    ELSE
      NEW.slug := v_base_slug;
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_personalities_identity ON personalities;
CREATE TRIGGER trg_personalities_identity
  BEFORE INSERT OR UPDATE OF name, slug ON personalities
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_personality_identity();

-- ─── 9. Backfill Core Dynasty Dates & Linkages ───────────────────────────────
UPDATE dynasties SET start_year = -600, end_year = -321, era_id = 'era-mahajanapadas', is_approximate = true, region = 'Middle Gangetic Plain' WHERE id IN ('magadha', 'kosala', 'vatsa', 'avanti', 'lichchhavi', 'videha', 'malla', 'vajji', 'panchala', 'matsya', 'surasena', 'chedi') AND start_year IS NULL;
UPDATE dynasties SET start_year = -412, end_year = -345, era_id = 'era-mahajanapadas', region = 'Magadha (Bihar)' WHERE id = 'shishunaga' AND start_year IS NULL;
UPDATE dynasties SET start_year = -73, end_year = -26, era_id = 'era-post-mauryan', region = 'Magadha (Bihar)' WHERE id = 'kanva' AND start_year IS NULL;
UPDATE dynasties SET start_year = -180, end_year = 10, era_id = 'era-post-mauryan', is_approximate = true, region = 'Gandhara & Punjab' WHERE id = 'indo-greek' AND start_year IS NULL;
UPDATE dynasties SET start_year = 35, end_year = 405, era_id = 'era-post-mauryan', is_approximate = true, region = 'Western India & Malwa' WHERE id = 'western-kshatrapa' AND start_year IS NULL;
UPDATE dynasties SET start_year = 250, end_year = 500, era_id = 'era-gupta', is_approximate = true, region = 'Vidarbha & Deccan' WHERE id = 'vakataka' AND start_year IS NULL;
UPDATE dynasties SET start_year = -600, end_year = 1124, era_id = 'era-post-mauryan', is_approximate = true, region = 'Kerala & Kongu Nadu' WHERE id = 'chera' AND start_year IS NULL;
UPDATE dynasties SET start_year = -600, end_year = 1650, era_id = 'era-post-mauryan', is_approximate = true, region = 'Southern Tamilakam (Madurai)' WHERE id = 'pandya' AND start_year IS NULL;
UPDATE dynasties SET start_year = 800, end_year = 1305, era_id = 'era-early-medieval', is_approximate = true, region = 'Malwa (Madhya Pradesh)' WHERE id = 'paramara' AND start_year IS NULL;
UPDATE dynasties SET start_year = 831, end_year = 1315, era_id = 'era-early-medieval', is_approximate = true, region = 'Bundelkhand (Khajuraho)' WHERE id = 'chandela' AND start_year IS NULL;
UPDATE dynasties SET start_year = 498, end_year = 1434, era_id = 'era-early-medieval', is_approximate = true, region = 'Kalinga (Odisha)' WHERE id = 'eastern-ganga' AND start_year IS NULL;
UPDATE dynasties SET start_year = 1399, end_year = 1799, era_id = 'era-mughal-maratha', is_approximate = false, region = 'Southern Karnataka (Mysore)' WHERE id = 'mysore' AND start_year IS NULL;
UPDATE dynasties SET start_year = 1729, end_year = 1949, era_id = 'era-colonial-freedom', is_approximate = false, region = 'Southern Kerala' WHERE id = 'travancore' AND start_year IS NULL;
