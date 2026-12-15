/*
# Seed Historical Eras, Civilizations, Core Events, Places, Evidence & Relational Links

1. Purpose
   - Provides versioned seed data for `eras`, `civilizations`, `events` (with rich `article_body`
     JSONB, `ripple_stages`, `interesting_facts`, `location`, `slug`), `places` (with verified
     geographic coordinates), `evidence_sources`, `collections`, and relational join tables.
   - Safe and idempotent (`ON CONFLICT ... DO UPDATE / DO NOTHING`).
   - Strictly history-only: no contemporary politics or generic Society categories.
*/

-- ─── 1. Historical Eras ───────────────────────────────────────────────────────
INSERT INTO eras (id, slug, name, start_year, end_year, date_display, is_approximate, summary, overview, display_order) VALUES
  ('era-indus', 'indus-valley-civilization', 'Indus Valley & Prehistory', -7000, -1300, 'c. 7000 – 1300 BCE', true,
   'From Neolithic Mehrgarh settlements to the planned urban centers of Harappa, Mohenjo-daro, and Dholavira.',
   'The earliest urban civilization of South Asia, distinguished by standardized fired-brick architecture, covered drainage networks, maritime trade with Mesopotamia, and an undeciphered script.', 1),
  ('era-vedic', 'vedic-period', 'Vedic Period', -1500, -600, 'c. 1500 – 600 BCE', true,
   'Composition of the Vedic corpus, early pastoral-agrarian polities, and the emergence of Sanskrit philosophical traditions.',
   'Marked by the composition of the Rigveda and subsequent Samhitas, Brahmanas, and Upanishads, alongside the transition to settled iron-age kingdoms across the Indo-Gangetic plain.', 2),
  ('era-mahajanapadas', 'mahajanapadas', 'Mahajanapadas & Shramana Age', -600, -321, 'c. 600 – 321 BCE', true,
   'Sixteen great territorial states and republics alongside the rise of Buddhism, Jainism, and early urban coinage.',
   'Second urbanization of the Gangetic valley, featuring fortified capitals such as Rajagriha, Shravasti, and Vaishali, punch-marked silver coins, and foundational philosophical movements.', 3),
  ('era-mauryan', 'mauryan-empire', 'Mauryan Empire', -321, -185, '321 – 185 BCE', false,
   'First pan-Indian imperial state uniting most of the subcontinent under Chandragupta Maurya, Bindusara, and Ashoka.',
   'Characterized by centralized administration, the Arthashastra tradition, monumental stone pillars, and Ashoka''s rock and pillar edicts proclaiming dhamma across South Asia.', 4),
  ('era-post-mauryan', 'post-mauryan-and-sangam', 'Post-Mauryan & Sangam Age', -185, 320, '185 BCE – 320 CE', true,
   'Regional kingdoms of the Shungas, Satavahanas, Indo-Greeks, Kushans, Western Kshatrapas, and the classical Sangam polities of South India.',
   'An era of vigorous Indo-Roman maritime trade, Gandhara and Mathura sculptural schools, Silk Road connections, and Sangam Tamil literature.', 5),
  ('era-gupta', 'gupta-and-classical-age', 'Gupta & Classical Age', 320, 650, 'c. 320 – 650 CE', true,
   'Classical flourishing of Sanskrit literature, mathematics, astronomy, metallurgy, and stone temple architecture.',
   'Spanning the Gupta Empire, Vakatakas, and Pushyabhutis under Harshavardhana, producing works by Aryabhata, Varahamihira, Kalidasa, and major monastic centers like Nalanda.', 6),
  ('era-early-medieval', 'early-medieval-kingdoms', 'Early Medieval Kingdoms', 650, 1206, '650 – 1206 CE', false,
   'Regional empires of the Cholas, Chalukyas, Rashtrakutas, Pallavas, Palas, Pratiharas, Paramaras, and Chandelas.',
   'Defined by monumental temple architecture at Thanjavur, Ellora, Pattadakal, and Khajuraho, Chola maritime expeditions across the Indian Ocean, and regional literary traditions.', 7),
  ('era-sultanate-deccan', 'delhi-sultanate-and-deccan', 'Delhi Sultanate & Regional Kingdoms', 1206, 1526, '1206 – 1526 CE', false,
   'The Delhi Sultanate dynasties alongside Vijayanagara, Bahmani, Gajapati, Ahom, and Mewar kingdoms.',
   'Period of Indo-Islamic architecture, Persian chronicles, Bhakti and Sufi movements, Vijayanagara''s urban capital at Hampi, and the Kerala school of mathematics.', 8),
  ('era-mughal-maratha', 'early-modern-mughal-maratha', 'Mughal Empire & Maratha Period', 1526, 1818, '1526 – 1818 CE', false,
   'Imperial Mughal governance, Sur administrative reforms, the rise of the Maratha Confederacy, and the Sikh Misls.',
   'Encompasses the administrative mansabdari system, monumental Mughal architecture, Shivaji Maharaj''s establishment of Swarajya, and shifting regional powers in the 18th century.', 9),
  ('era-colonial-freedom', 'colonial-era-and-independence', 'Colonial Period & Freedom Struggle', 1757, 1947, '1757 – 1947 CE', false,
   'From East India Company expansion and the 1857 uprising to social reform and the Indian Independence Movement.',
   'Traces British colonial administration, the Revolt of 1857, 19th-century educational and social reforms, constitutional and revolutionary movements, nonviolent mass satyagraha, and independence in 1947.', 10)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  start_year = EXCLUDED.start_year,
  end_year = EXCLUDED.end_year,
  date_display = EXCLUDED.date_display,
  summary = EXCLUDED.summary,
  overview = EXCLUDED.overview,
  display_order = EXCLUDED.display_order;

-- ─── 2. Core Civilizations ────────────────────────────────────────────────────
INSERT INTO civilizations (id, slug, name, period, start_year, end_year, description, article_count, era_id, featured, status) VALUES
  ('indus', 'indus', 'Indus Valley Civilization', '3300 – 1300 BCE', -3300, -1300,
   'Bronze Age urban civilization across the Indus and Ghaggar-Hakra basins, noted for grid-planned cities, standardized weights, and maritime trade.', 3, 'era-indus', true, 'published'),
  ('vedic', 'vedic', 'Vedic Civilization', '1500 – 600 BCE', -1500, -600,
   'Period of Vedic literary composition, philosophical inquiry in the Upanishads, and the transition to territorial kingdoms.', 2, 'era-vedic', true, 'published'),
  ('mahajanapadas', 'mahajanapadas', 'Mahajanapadas', '600 – 321 BCE', -600, -321,
   'Sixteen major kingdoms and republics of northern India during the era of the Buddha, Mahavira, and Panini.', 2, 'era-mahajanapadas', true, 'published'),
  ('mauryan', 'mauryan', 'Mauryan Empire', '321 – 185 BCE', -321, -185,
   'First empire to unify most of the Indian subcontinent, anchored at Pataliputra and documented through Ashokan inscriptions.', 4, 'era-mauryan', true, 'published'),
  ('gupta', 'gupta', 'Gupta Empire', '320 – 550 CE', 320, 550,
   'Classical period marked by breakthroughs in astronomy, mathematics, Sanskrit drama, and stone temple architecture.', 3, 'era-gupta', true, 'published'),
  ('chola', 'chola', 'Chola Empire', '848 – 1279 CE', 848, 1279,
   'South Indian imperial power famed for bronze sculpture, Brihadeeswara Temple, village self-governance inscriptions, and naval expeditions.', 2, 'era-early-medieval', true, 'published'),
  ('vijayanagara', 'vijayanagara', 'Vijayanagara Empire', '1336 – 1646 CE', 1336, 1646,
   'Deccan empire centered at Hampi that patronized South Indian temple architecture, multilingual literature, and hydraulic engineering.', 1, 'era-sultanate-deccan', true, 'published'),
  ('mughal', 'mughal', 'Mughal Empire', '1526 – 1857 CE', 1526, 1857,
   'Early modern empire spanning most of South Asia, noted for imperial chronicles, revenue administration, and Indo-Persian architecture.', 2, 'era-mughal-maratha', true, 'published'),
  ('maratha', 'maratha', 'Maratha Confederacy', '1674 – 1818 CE', 1674, 1818,
   'Power founded by Shivaji Maharaj in western India that expanded across central and northern India during the 18th century.', 1, 'era-mughal-maratha', true, 'published'),
  ('freedom', 'freedom', 'Indian Freedom Movement', '1857 – 1947 CE', 1857, 1947,
   'Nearly a century of political mobilization, constitutional advocacy, revolutionary action, and mass civil disobedience ending in 1947.', 3, 'era-colonial-freedom', true, 'published')
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  period = EXCLUDED.period,
  start_year = EXCLUDED.start_year,
  end_year = EXCLUDED.end_year,
  description = EXCLUDED.description,
  era_id = EXCLUDED.era_id,
  featured = EXCLUDED.featured;

-- ─── 3. Historical Places (with verified coordinates) ─────────────────────────
INSERT INTO places (id, slug, name, alternate_names, place_type, region, present_state, present_country, latitude, longitude, coordinates_verified, period, start_year, end_year, description, historical_significance, era_id, civilization_id, featured) VALUES
  ('pl-mohenjodaro', 'mohenjo-daro', 'Mohenjo-daro', ARRAY['Mound of the Dead'], 'archaeological_site', 'Lower Indus Basin', 'Sindh', 'Pakistan', 27.3242, 68.1358, true, '2600 – 1900 BCE', -2600, -1900,
   'Major urban settlement of the Mature Harappan phase featuring the Great Bath, pillared assembly halls, and grid-planned residential sectors.',
   'Demonstrates standardized baked-brick masonry, covered civic drainage, and urban planning in Bronze Age South Asia.', 'era-indus', 'indus', true),
  ('pl-harappa', 'harappa', 'Harappa', ARRAY['Hariyupiya'], 'archaeological_site', 'Upper Indus Basin', 'Punjab', 'Pakistan', 30.6289, 72.8639, true, '3300 – 1300 BCE', -3300, -1300,
   'Type site of the Indus Valley Civilization excavated beginning in 1921 by Daya Ram Sahni.',
   'Provided the first stratigraphic evidence of urban Bronze Age civilization in the Indus basin.', 'era-indus', 'indus', true),
  ('pl-dholavira', 'dholavira', 'Dholavira', ARRAY['Kotada Timba'], 'archaeological_site', 'Rann of Kutch', 'Gujarat', 'India', 23.8867, 70.2117, true, '3000 – 1500 BCE', -3000, -1500,
   'Harappan city on Khadir Bet island renowned for rock-cut reservoirs, stepped water tanks, and a large Harappan sign-board inscription.',
   'UNESCO World Heritage Site illustrating sophisticated arid-zone water harvesting and tripartite city planning.', 'era-indus', 'indus', true),
  ('pl-pataliputra', 'pataliputra', 'Pataliputra', ARRAY['Kusumapura', 'Patna'], 'capital', 'Middle Gangetic Plain', 'Bihar', 'India', 25.6093, 85.1376, true, '5th century BCE – 6th century CE', -490, 550,
   'Imperial capital of the Haryanka, Nanda, Mauryan, and Gupta dynasties along the confluence of the Ganga and Son rivers.',
   'Described by Megasthenes in Indica as a fortified wooden metropolis; archaeological excavations at Kumrahar revealed the 80-pillared Mauryan hall.', 'era-mauryan', 'mauryan', true),
  ('pl-takshashila', 'takshashila', 'Takshashila', ARRAY['Taxila'], 'university', 'Gandhara', 'Punjab', 'Pakistan', 33.7458, 72.7875, true, '6th century BCE – 5th century CE', -600, 460,
   'Ancient crossroads city and center of higher scholarship on the Grand Trunk corridor linking India, Central Asia, and the Mediterranean.',
   'Associated in classical traditions with Panini, Chanakya, and Jivaka; excavated extensively by John Marshall across Bhir Mound, Sirkap, and Sirsukh.', 'era-mahajanapadas', 'mahajanapadas', true),
  ('pl-nalanda', 'nalanda', 'Nalanda Mahavihara', ARRAY['Nalanda'], 'university', 'Magadha', 'Bihar', 'India', 25.1357, 85.4439, true, '5th – 12th century CE', 427, 1197,
   'Monastic residential university supported by Gupta and Pala rulers, documented in detail by Xuanzang and Yijing.',
   'Hosted thousands of resident scholars studying Buddhist philosophy, logic, astronomy, medicine, and grammar across South and East Asia.', 'era-gupta', 'gupta', true),
  ('pl-sarnath', 'sarnath', 'Sarnath', ARRAY['Rishipatana', 'Mrigadava'], 'sacred_site', 'Gangetic Plain', 'Uttar Pradesh', 'India', 25.3811, 83.0214, true, '5th century BCE – 12th century CE', -500, 1200,
   'Site where Gautama Buddha delivered his first discourse and where Ashoka erected the Lion Capital pillar.',
   'Home to the Dhamek Stupa and the polished sandstone Ashokan Lion Capital adopted as India''s national emblem.', 'era-mauryan', 'mauryan', true),
  ('pl-thanjavur', 'thanjavur', 'Thanjavur', ARRAY['Tanjore'], 'capital', 'Kaveri Delta', 'Tamil Nadu', 'India', 10.7870, 79.1378, true, '9th – 19th century CE', 850, 1855,
   'Imperial capital of the Medieval Cholas and site of the Brihadeeswara Temple consecrated under Rajaraja Chola I in 1010 CE.',
   'Richly inscribed temple walls preserve administrative records, land grants, bronze donations, and Chola temple governance.', 'era-early-medieval', 'chola', true),
  ('pl-hampi', 'hampi-vijayanagara', 'Vijayanagara (Hampi)', ARRAY['Hampi', 'Vijayanagara'], 'capital', 'Tungabhadra Basin', 'Karnataka', 'India', 15.3350, 76.4600, true, '1336 – 1565 CE', 1336, 1565,
   'Capital city of the Vijayanagara Empire along the rocky Tungabhadra river valley, featuring royal enclosures, stone markets, and temple complexes.',
   'Described by foreign visitors including Abdur Razzaq, Niccolo de Conti, and Domingo Paes before its sack following the Battle of Talikota in 1565.', 'era-sultanate-deccan', 'vijayanagara', true),
  ('pl-ellora', 'ellora-caves', 'Ellora', ARRAY['Verul', 'Elapura'], 'monument', 'Deccan Plateau', 'Maharashtra', 'India', 20.0268, 75.1771, true, '6th – 10th century CE', 550, 950,
   'Rock-cut complex of Buddhist, Hindu, and Jain monuments carved into the basalt cliffs of the Charanandri hills.',
   'Includes the monolithic Kailasa Temple (Cave 16) commissioned under Rashtrakuta ruler Krishna I.', 'era-early-medieval', NULL, true),
  ('pl-raigad', 'raigad-fort', 'Raigad Fort', ARRAY['Rairi'], 'monument', 'Sahyadri / Konkan', 'Maharashtra', 'India', 18.2347, 73.4464, true, '17th century CE', 1656, 1818,
   'Hill fortress in the Western Ghats selected by Shivaji Maharaj as the Maratha capital and site of his 1674 coronation.',
   'Commanded key Sahyadri mountain passes and housed administrative courts, granaries, and royal residences.', 'era-mughal-maratha', 'maratha', true),
  ('pl-delhi', 'delhi-imperial-sites', 'Delhi (Indraprastha to Shahjahanabad)', ARRAY['Dilli', 'Shahjahanabad'], 'capital', 'Upper Gangetic Plain', 'Delhi', 'India', 28.6562, 77.2410, true, '11th century CE – present', 1052, 1947,
   'Successive fortified capitals including Lal Kot, Siri, Tughlaqabad, Purana Qila, and Shahjahanabad.',
   'Seat of the Tomaras, Delhi Sultanate, Mughal Empire, and the 1857 uprising.', 'era-sultanate-deccan', 'mughal', true),
  ('pl-dandi', 'dandi-salt-march', 'Dandi', ARRAY['Navsari Coast'], 'sacred_site', 'South Gujarat Coast', 'Gujarat', 'India', 20.8856, 72.7975, true, '1930 CE', 1930, 1930,
   'Coastal village where Mahatma Gandhi concluded the 240-mile Salt March on April 6, 1930, defying the colonial salt monopoly.',
   'Pivotal site of the Civil Disobedience Movement in India''s freedom struggle.', 'era-colonial-freedom', 'freedom', true),
  ('pl-kalinga-dhauli', 'dhauli-kalinga', 'Dhauli (Kalinga)', ARRAY['Tosali'], 'battlefield', 'Mahanadi Delta', 'Odisha', 'India', 20.1924, 85.8395, true, '3rd century BCE', -261, -250,
   'Site near ancient Tosali bearing Ashoka''s Separate Rock Edicts inscribed after the Kalinga War of c. 261 BCE.',
   'Preserves direct epigraphic testimony of Mauryan provincial governance and Ashoka''s post-war dhamma policy.', 'era-mauryan', 'mauryan', true)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  coordinates_verified = EXCLUDED.coordinates_verified,
  description = EXCLUDED.description,
  historical_significance = EXCLUDED.historical_significance,
  era_id = EXCLUDED.era_id,
  civilization_id = EXCLUDED.civilization_id;

-- ─── 4. Core Historical Events (Database-Backed Articles) ─────────────────────
INSERT INTO events (
  id, slug, title, year, end_year, date_precision, date_display, is_approximate,
  category, event_type, civilization_id, era_id, dynasty_id, confidence,
  summary, reading_time_min, location, featured, status,
  article_body, ripple_stages, interesting_facts
) VALUES
  (
    'e16', 'mehrgarh-neolithic-settlement', 'Early Farming Communities at Mehrgarh', -7000, -2600, 'millennium', 'c. 7000 – 2600 BCE', true,
    'archaeology', 'archaeological_milestone', 'indus', 'era-indus', 'indus', 'strong',
    'Neolithic settlements at Mehrgarh in Balochistan provide early archaeological evidence of wheat and barley cultivation, mud-brick granaries, and craft specialization.',
    5, 'Mehrgarh, Kachi Plain (Balochistan)', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Excavated beginning in 1974 by French and Pakistani archaeologists led by Jean-François Jarrige, Mehrgarh documents the transition from aceramic Neolithic foraging to settled farming communities on the Kachi Plain.',
            'Stratigraphic layers reveal mud-brick storage structures, early domestication of barley, wheat, cattle, sheep, and goats, as well as bead working in lapis lazuli and turquoise.'
          )
        ),
        jsonb_build_object(
          'id', 'significance',
          'title', 'Significance for Later Urbanism',
          'paragraphs', jsonb_build_array(
            'Subsequent Chalcolithic phases at Mehrgarh show wheel-thrown pottery, copper metallurgy, and regional exchange networks that preceded the urban synthesis of the Indus Valley Civilization.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Aceramic Neolithic Foundations', 'description', 'Early mud-brick dwellings and domesticated barley and wheat appear around 7000 BCE.'),
      jsonb_build_object('title', 'Craft and Long-Distance Exchange', 'description', 'Turquoise, lapis lazuli, and marine shell ornaments indicate trade links across the Iranian plateau and Arabian Sea coast.'),
      jsonb_build_object('title', 'Precursor to Harappan Urbanism', 'description', 'Agricultural surpluses and craft specialization contributed to the regional cultural base of the Indus Valley.')
    ),
    jsonb_build_array(
      'Archaeological evidence at Mehrgarh includes early examples of dental drilling in human molars from Neolithic burials.',
      'Mehrgarh lies at the foot of the Bolan Pass linking the Indus valley with the Iranian plateau.'
    )
  ),
  (
    'e1', 'indus-valley-civilization', 'Urban Zenith of the Indus Valley Civilization', -2600, -1900, 'century', 'c. 2600 – 1900 BCE', true,
    'archaeology', 'civilizational_milestone', 'indus', 'era-indus', 'indus', 'verified',
    'Mature Harappan cities including Mohenjo-daro, Harappa, Dholavira, and Rakhigarhi achieved standardized urban planning, civic drainage, and trans-regional trade.',
    8, 'Indus & Ghaggar-Hakra Basins', true, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'During the Mature Harappan phase (c. 2600–1900 BCE), settlements across the Indus and Ghaggar-Hakra basins coalesced into an integrated urban network spanning more than a million square kilometers.',
            'Cities such as Mohenjo-daro, Harappa, Dholavira, and Rakhigarhi exhibit planned street grids, standardized fired bricks in a 4:2:1 ratio, covered masonry drains, and fortified citadels.'
          )
        ),
        jsonb_build_object(
          'id', 'economy-and-craft',
          'title', 'Trade, Weights, and Craft Production',
          'paragraphs', jsonb_build_array(
            'Harappan workshops produced etched carnelian beads, steatite seals, shell bangles, and copper-bronze tools. Chert cubical weights followed a consistent binary and decimal progression across distant settlements.',
            'Mesopotamian cuneiform records from the Akkadian and Ur III periods refer to maritime commerce with Meluhha, widely identified by archaeologists with the Indus region.'
          )
        ),
        jsonb_build_object(
          'id', 'script-and-decline',
          'title', 'The Indus Script and Urban Transformation',
          'paragraphs', jsonb_build_array(
            'Over 4,000 inscribed seals, tablets, and pottery sherds preserve short sequences of the Indus script, which remains undeciphered in the absence of bilingual texts.',
            'After 1900 BCE, large urban centers gradually de-urbanized amid shifting river courses, monsoon variability, and changing regional trade patterns.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Regional Integration', 'description', 'Early Harappan villages unified around shared pottery, metallurgy, and riverine trade corridors.'),
      jsonb_build_object('title', 'Standardized Civic Infrastructure', 'description', 'Grid streets, wells, covered drains, and standardized weights appeared simultaneously across distant cities.'),
      jsonb_build_object('title', 'Indian Ocean & Mesopotamian Trade', 'description', 'Lothal and coastal Harappan ports connected South Asia to the Persian Gulf and Mesopotamia.')
    ),
    jsonb_build_array(
      'Standardized Harappan bricks across hundreds of kilometers consistently followed a 4:2:1 length-width-thickness proportion.',
      'The Great Bath at Mohenjo-daro was waterproofed with finely fitted bricks and natural bitumen.'
    )
  ),
  (
    'e19', 'takshashila-center-of-learning', 'Rise of Takshashila as a Center of Learning', -500, 460, 'century', 'c. 6th century BCE – 5th century CE', true,
    'science', 'institutional_milestone', 'mahajanapadas', 'era-mahajanapadas', NULL, 'strong',
    'Situated at the northwestern crossroads of Gandhara, Takshashila attracted students in grammar, medicine, statecraft, and philosophy.',
    6, 'Takshashila (Gandhara, Punjab)', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Takshashila emerged by the mid-first millennium BCE as a major urban center of Gandhara and a renowned hub of higher learning recorded in Jatakas, classical Sanskrit sources, and Greek accounts.',
            'Unlike later monastic universities with centralized campuses, Takshashila operated through residential teachers (acharyas) instructing advanced students in specialized disciplines including medicine, Sanskrit grammar, law, and military science.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Crossroads of Gandhara', 'description', 'Trade routes linking the Gangetic basin, Central Asia, and Persia converged at Takshashila.'),
      jsonb_build_object('title', 'Classical Scholarship', 'description', 'Traditions associate grammarian Panini, physician Jivaka, and strategist Chanakya with Gandhara and Takshashila.')
    ),
    jsonb_build_array(
      'Archaeological excavations at Bhir Mound and Sirkap uncovered successive urban strata spanning the Achaemenid, Mauryan, Indo-Greek, and Kushan periods.'
    )
  ),
  (
    'e18', 'composition-of-arthashastra', 'Composition of the Arthashastra Tradition', -300, 200, 'century', 'c. 3rd century BCE – 2nd century CE', true,
    'law', 'intellectual_milestone', 'mauryan', 'era-mauryan', 'maurya', 'strong',
    'Attributed to Kautilya (Chanakya), the Arthashastra systematized statecraft, fiscal administration, law, diplomacy, and intelligence.',
    7, 'Magadha / Northern India', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Rediscovered in manuscript form in 1905 by R. Shamasastry in Mysore, the Arthashastra is a fifteen-book Sanskrit treatise on governance, economic regulation, judicial procedure, foreign policy, and military logistics.',
            'While traditionally linked to Chanakya, chief advisor to Chandragupta Maurya in the late 4th century BCE, textual scholarship notes multi-layered compilation extending into the early centuries CE.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Consolidation of Magadhan Statecraft', 'description', 'Codifies taxation, treasury auditing, weights, mines, and provincial governance.'),
      jsonb_build_object('title', 'Mandala Theory of Diplomacy', 'description', 'Analyzes alliances, neutrality, and balance of power among neighboring kingdoms.')
    ),
    jsonb_build_array(
      'The Arthashastra contains detailed chapters on metallurgy, minting, forest management, and municipal fire prevention.'
    )
  ),
  (
    'e4', 'founding-of-mauryan-empire', 'Founding of the Mauryan Empire', -321, -185, 'year', 'c. 321 BCE', true,
    'polity', 'imperial_foundation', 'mauryan', 'era-mauryan', 'maurya', 'verified',
    'Chandragupta Maurya, guided by Chanakya, overthrew the Nanda dynasty in Magadha and established the first empire uniting most of the Indian subcontinent.',
    8, 'Pataliputra (Modern Patna, Bihar)', true, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Around 321 BCE, Chandragupta Maurya toppled the Nanda dynasty centered at Pataliputra with the counsel of Kautilya (Chanakya), establishing the Mauryan Empire.',
            'Following Alexander''s withdrawal from northwestern India, Chandragupta extended Mauryan authority across the Indus basin and confronted Seleucus I Nicator around 305 BCE, resulting in a treaty transferring territories in Arachosia, Gedrosia, and Paropamisadae.'
          )
        ),
        jsonb_build_object(
          'id', 'administration',
          'title', 'Imperial Administration & Megasthenes',
          'paragraphs', jsonb_build_array(
            'The Seleucid envoy Megasthenes resided at Pataliputra and documented its timber palisades, municipal boards supervising crafts and trade, and royal highway networks in his Indica (preserved in later Greek and Latin quotations).',
            'Under Chandragupta''s son Bindusara and grandson Ashoka, imperial governance extended from the Hindu Kush to Karnataka.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Collapse of Nanda Hegemony', 'description', 'Internal opposition in Magadha and post-Alexandrian instability in the northwest created an opening for regime change.'),
      jsonb_build_object('title', 'Treaty with Seleucus I', 'description', 'Secured Mauryan control of northwestern passes and established diplomatic exchanges with the Hellenistic world.'),
      jsonb_build_object('title', 'Subcontinental Unification', 'description', 'Created a template for imperial roads, coinage, and provincial viceroyalties across South Asia.')
    ),
    jsonb_build_array(
      'Greek writers referred to Chandragupta Maurya as Sandrocottus, allowing modern historians to synchronize Indian chronology with Hellenistic dates.',
      'Jain texts record that Chandragupta later abdicated and traveled south to Shravanabelagola in Karnataka.'
    )
  ),
  (
    'e5', 'kalinga-war-and-ashoka', 'Kalinga War and Ashoka''s Turn to Dhamma', -261, -256, 'year', 'c. 261 BCE', true,
    'military', 'pivotal_conflict', 'mauryan', 'era-mauryan', 'maurya', 'verified',
    'Emperor Ashoka''s devastating campaign in Kalinga prompted a documented shift in state policy toward non-violence, religious tolerance, and public welfare.',
    8, 'Kalinga (Modern Odisha)', true, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Eight years after his coronation, Emperor Ashoka launched a military campaign against Kalinga, an independent coastal polity controlling eastern maritime and overland trade routes.',
            'In Major Rock Edict XIII, Ashoka recorded the human toll — stating that 150,000 were deported, 100,000 killed, and many times that number perished — and expressed deep remorse over the suffering inflicted on soldiers and civilians alike.'
          )
        ),
        jsonb_build_object(
          'id', 'dhamma',
          'title', 'From Conquest by Arms to Dhamma',
          'paragraphs', jsonb_build_array(
            'Following the war, Ashoka embraced Buddhist ethical principles and instituted a state policy of Dhamma — emphasizing non-violence toward living beings, respect for parents and teachers, care for prisoners, and concord among all sects.',
            'He dispatched diplomatic and Buddhist missions to Sri Lanka, Central Asia, and Hellenistic kingdoms including those of Antiochus II and Ptolemy II.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Imperial Conquest of Kalinga', 'description', 'Mauryan forces annexed coastal Odisha in c. 261 BCE after fierce resistance.'),
      jsonb_build_object('title', 'Ashoka''s Public Remorse', 'description', 'Recorded explicitly in Rock Edict XIII, rare among ancient royal inscriptions.'),
      jsonb_build_object('title', 'Trans-Asian Spread of Buddhism', 'description', 'Imperial patronage accelerated Buddhist missions to Sri Lanka and Central Asia.')
    ),
    jsonb_build_array(
      'Rock Edict XIII was omitted from the copies erected within Kalinga itself (at Dhauli and Jaugada), where Separate Edicts on compassionate administration were inscribed instead.'
    )
  ),
  (
    'e17', 'ashokan-rock-and-pillar-edicts', 'Inscription of the Ashokan Rock and Pillar Edicts', -257, -232, 'year', 'c. 257 – 232 BCE', true,
    'inscriptions', 'epigraphic_milestone', 'mauryan', 'era-mauryan', 'maurya', 'verified',
    'Inscribed across boulders and polished Chunar sandstone pillars from Afghanistan to Karnataka, Ashoka''s edicts form the earliest extensive decoded epigraphic corpus in India.',
    6, 'Across the Mauryan Empire', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Written primarily in Prakrit using Brahmi and Kharoshthi scripts — alongside Greek and Aramaic inscriptions in the northwest at Kandahar — Ashoka''s edicts communicated royal directives directly to subjects.',
            'Deciphered in 1837 by James Prinsep, these inscriptions transformed historical knowledge of the Mauryan state and its diplomatic links with the Mediterranean world.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Multilingual Imperial Broadcast', 'description', 'Used local scripts — Brahmi, Kharoshthi, Greek, and Aramaic — along major highways and pilgrimage centers.'),
      jsonb_build_object('title', 'Modern Rediscovery (1837)', 'description', 'James Prinsep''s decipherment of Brahmi unlocked early Indian epigraphy.')
    ),
    jsonb_build_array(
      'Most Ashokan pillars were quarried from fine-grained sandstone at Chunar near Varanasi and given a mirror-like Mauryan polish.'
    )
  ),
  (
    'e6', 'reign-of-samudragupta', 'Reign and Campaigns of Samudragupta', 335, 375, 'year', 'c. 335 – 375 CE', true,
    'polity', 'imperial_expansion', 'gupta', 'era-gupta', 'gupta', 'verified',
    'Samudragupta consolidated Gupta imperial power across northern India and led campaigns into the eastern Deccan, commemorated in Harisena''s Prayaga Prashasti.',
    6, 'Pataliputra & Prayaga (Allahabad)', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Composed by court poet and minister Harisena on an Ashokan pillar now at Prayagraj, the Allahabad Pillar Inscription details Samudragupta''s conquests across Aryavarta and his southern campaign (Dakshinapatha), where defeated kings were reinstated as tributaries.',
            'Samudragupta''s varied gold coinage depicts him performing the Ashvamedha sacrifice as well as playing the veena, underscoring both military authority and patronage of arts.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Consolidation of the Gangetic Core', 'description', 'Annexed northern kingdoms to establish direct Gupta imperial administration.'),
      jsonb_build_object('title', 'Classical Patronage', 'description', 'Laid the political and fiscal foundation for the cultural florescence under Chandragupta II.')
    ),
    jsonb_build_array(
      'Harisena''s inscription on the Allahabad Pillar shares the same sandstone column as earlier Ashokan edicts and a later Jahangir inscription.'
    )
  ),
  (
    'e15', 'nalanda-mahavihara-flourishes', 'Founding and Rise of Nalanda Mahavihara', 427, 1197, 'century', '5th – 12th century CE', true,
    'science', 'institutional_milestone', 'gupta', 'era-gupta', 'gupta', 'verified',
    'Established under Gupta patronage and later supported by Harshavardhana and the Palas, Nalanda became a premier residential center of Asian scholarship.',
    7, 'Nalanda, Bihar', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Excavated brick monasteries and temples at Nalanda, along with monastic seals naming Gupta ruler Shakraditya (commonly identified with Kumaragupta I), attest to its founding in the 5th century CE.',
            'Chinese pilgrim Xuanzang spent several years studying there in the 7th century, describing rigorous oral admission debates, multi-story libraries (Dharmaganja), and instruction in logic (hetuvidya), grammar, medicine, and Buddhist philosophy.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Gupta Royal Patronage', 'description', 'Land grants and brick viharas transformed a monastic site into a major scholarly complex.'),
      jsonb_build_object('title', 'Pan-Asian Intellectual Exchange', 'description', 'Scholars arrived from Tibet, China, Korea, and Southeast Asia, carrying Sanskrit manuscripts and translations.')
    ),
    jsonb_build_array(
      'Excavations at Nalanda uncovered eleven monasteries aligned in a row opposite a series of monumental brick temples.'
    )
  ),
  (
    'e7', 'aryabhatiya-composed', 'Composition of the Aryabhatiya', 499, 499, 'year', '499 CE', false,
    'science', 'scientific_milestone', 'gupta', 'era-gupta', 'gupta', 'verified',
    'At age 23 in Kusumapura, Aryabhata authored the Aryabhatiya, presenting trigonometric sine tables, an accurate approximation of pi, and axial rotation of the Earth.',
    8, 'Kusumapura (Pataliputra, Bihar)', true, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Dated explicitly by Aryabhata to Kaliyuga 3600 (499 CE) when he was 23 years old, the Aryabhatiya compresses 121 Sanskrit verses into four sections: Gitikapada, Ganitapada, Kalakriyapada, and Golapada.',
            'He introduced an alphabetic place-value notation, computed an approximation of pi equivalent to 3.1416 (stated as 62832/20000), solved linear indeterminate equations via the kuttaka pulverizer method, and tabulated half-chord sine differences.'
          )
        ),
        jsonb_build_object(
          'id', 'astronomy',
          'title', 'Astronomical Innovations',
          'paragraphs', jsonb_build_array(
            'Aryabhata explained the apparent westward motion of the stars as the result of the Earth rotating on its own axis, and modeled solar and lunar eclipses geometrically through the shadows of the Earth and Moon.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Gupta Mathematical Tradition', 'description', 'Synthesized decimal computation and geometric astronomy in concise Sanskrit verse.'),
      jsonb_build_object('title', 'Commentaries & Transmission', 'description', 'Commented upon by Bhaskara I and Nilakantha Somayaji, and translated into Arabic as Zij al-Arjabhar.')
    ),
    jsonb_build_array(
      'Aryabhata''s sine table uses intervals of 3 degrees 45 minutes (one twenty-fourth of a quadrant).',
      'India''s first artificial satellite, launched in 1975, was named Aryabhata in his honor.'
    )
  ),
  (
    'e20', 'brihadeeswara-temple-consecrated', 'Consecration of the Brihadeeswara Temple at Thanjavur', 1010, 1010, 'year', '1010 CE', false,
    'architecture', 'architectural_milestone', 'chola', 'era-early-medieval', 'chola', 'verified',
    'Built by Rajaraja Chola I, the Rajarajeshvaram (Brihadeeswara Temple) features a 66-meter granite vimana and extensive wall inscriptions documenting Chola governance.',
    7, 'Thanjavur, Tamil Nadu', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Completed around 1010 CE under Rajaraja Chola I, the Brihadeeswara Temple at Thanjavur stands as a landmark of Dravidian granite architecture.',
            'Beyond its towering stepped vimana and surviving Chola frescoes inside the ambulatory passage, the temple''s plinth and walls carry hundreds of Tamil inscriptions detailing village revenue assignments, musicians, dancers, metal images, and temple administration.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Imperial Chola Architecture', 'description', 'Monumental granite construction demonstrating advanced quarrying and structural engineering.'),
      jsonb_build_object('title', 'Epigraphic Archive', 'description', 'Wall inscriptions serve as primary historical records of Chola economy and society.')
    ),
    jsonb_build_array(
      'The temple''s wall inscriptions record donations from villages across South India and Sri Lanka.'
    )
  ),
  (
    'e8', 'chola-naval-expeditions', 'Chola Maritime and Southeast Asian Expeditions', 1025, 1025, 'year', '1025 CE', false,
    'maritime', 'naval_expedition', 'chola', 'era-early-medieval', 'chola', 'verified',
    'Rajendra Chola I dispatched a major naval expedition across the Bay of Bengal against the Srivijaya kingdom, securing Indian Ocean trade corridors.',
    7, 'Bay of Bengal & Maritime Southeast Asia', true, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Following his northern campaign to the Ganga (commemorated by the new capital Gangaikonda Cholapuram), Rajendra Chola I launched an ambitious overseas naval expedition in 1025 CE.',
            'Recorded in the Tiruvalangadu plates and the Thanjavur inscriptions, the fleet struck Srivijaya ports across the Malay Peninsula and Sumatra, including Kadaram (Kedah) and Palembang, safeguarding Chola and Tamil merchant guild trade routes toward Song China.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Indian Ocean Trade Competition', 'description', 'Control of the Malacca Strait was vital for commerce between South India and Song-dynasty China.'),
      jsonb_build_object('title', 'Tamil Merchant Guilds', 'description', 'Inscriptions in Sumatra and Thailand attest to the activity of guilds such as the Ayyavole and Manigramam.')
    ),
    jsonb_build_array(
      'Rajendra Chola I assumed the title Kadaram Kondan ("Conqueror of Kedah") following the 1025 CE expedition.'
    )
  ),
  (
    'e9', 'founding-of-vijayanagara', 'Founding of the Vijayanagara Empire', 1336, 1336, 'year', '1336 CE', false,
    'polity', 'imperial_foundation', 'vijayanagara', 'era-sultanate-deccan', 'vijayanagara', 'verified',
    'Harihara I and Bukka Raya I established the Vijayanagara Empire along the Tungabhadra river, creating a major southern power centered at Hampi.',
    6, 'Vijayanagara (Hampi, Karnataka)', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Founded in 1336 CE by brothers Harihara I and Bukka Raya I of the Sangama dynasty, Vijayanagara emerged during the fragmentation of Delhi Sultanate authority in the Deccan.',
            'Over three centuries under the Sangama, Saluva, Tuluva, and Aravidu dynasties — reaching its zenith under Krishnadevaraya (r. 1509–1529) — the empire developed extensive irrigation tanks, fortified urban zones, and patronage for Sanskrit, Telugu, Kannada, and Tamil literature.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Tungabhadra Urban Fortress', 'description', 'Boulder-strewn terrain and river canals created a defensible imperial metropolis.'),
      jsonb_build_object('title', 'Cultural Synthesis', 'description', 'Patronized temple architecture, Carnatic music precursors, and multilingual court literature.')
    ),
    jsonb_build_array(
      'Portuguese chronicler Domingo Paes compared 16th-century Vijayanagara in size and wealth to Rome.'
    )
  ),
  (
    'e11', 'first-battle-of-panipat', 'First Battle of Panipat and Founding of the Mughal Empire', 1526, 1526, 'year', '21 April 1526 CE', false,
    'military', 'decisive_battle', 'mughal', 'era-mughal-maratha', 'mughal', 'verified',
    'Babur defeated Ibrahim Lodi at Panipat using matchlocks, field artillery, and Ottoman-inspired wagon fortifications, inaugurating Mughal rule in India.',
    7, 'Panipat, Haryana', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'On April 21, 1526, Zahir-ud-din Muhammad Babur clashed with Sultan Ibrahim Lodi on the plains of Panipat north of Delhi.',
            'Despite a numerically smaller army, Babur combined chained wagon barricades (araba), flanking cavalry maneuvers (tulughma), and coordinated matchlock and cannon fire described in his Baburnama to break Lodi''s center and end the Delhi Sultanate.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Gunpowder Tactics on the Indian Plains', 'description', 'Combined field artillery and mobile cavalry tactics against traditional elephant-heavy formations.'),
      jsonb_build_object('title', 'Imperial Transition', 'description', 'Ended the Lodi dynasty and initiated the Mughal period in northern India.')
    ),
    jsonb_build_array(
      'Babur recorded the battle''s tactical deployment and his first impressions of Hindustan in his Chagatai Turkic memoir, the Baburnama.'
    )
  ),
  (
    'e10', 'coronation-of-shivaji-maratha-empire', 'Coronation of Shivaji Maharaj and the Maratha Swarajya', 1674, 1674, 'year', '6 June 1674 CE', false,
    'polity', 'imperial_foundation', 'maratha', 'era-mughal-maratha', 'maratha', 'verified',
    'Shivaji Maharaj was crowned Chhatrapati at Raigad Fort in 1674, formalizing an independent Maratha state with the Ashta Pradhan council and naval coastal defenses.',
    7, 'Raigad Fort, Maharashtra', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'After decades of hill-fort campaigns against Bijapur and the Mughal Empire, Shivaji Bhonsle was formally crowned Chhatrapati at Raigad Fort on June 6, 1674.',
            'His administration instituted the Ashta Pradhan (eight-minister council), replaced hereditary revenue farming with salaried officials, promoted Marathi and Sanskrit administrative terminology (Rajyavyavaharakosha), and constructed a coastal navy at Sindhudurg and Vijaydurg.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Sahyadri Fort Network', 'description', 'Relied on mobile cavalry and defensible mountain forts to resist larger imperial armies.'),
      jsonb_build_object('title', 'Institutionalized Swarajya', 'description', 'Established a sovereign court, coinage (hon), and coastal maritime defense.')
    ),
    jsonb_build_array(
      'Shivaji Maharaj commissioned the Rajyavyavaharakosha, a Sanskrit-Persian administrative lexicon compiled by Raghunath Pant Hanumante.'
    )
  ),
  (
    'e12', 'indian-rebellion-of-1857', 'The Uprising of 1857', 1857, 1858, 'year', '1857 – 1858 CE', false,
    'military', 'pivotal_conflict', 'freedom', 'era-colonial-freedom', NULL, 'verified',
    'Beginning in Meerut on May 10, 1857, a widespread uprising of sepoys, rulers, and civilians swept northern and central India, ending East India Company rule.',
    8, 'Meerut, Delhi, Kanpur, Lucknow, Jhansi, Arrah', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Triggered by accumulated grievances over annexations under the Doctrine of Lapse, revenue dispossession, and military discontent crystallized by greased rifle cartridges, soldiers in Meerut mutinied on May 10, 1857 and marched to Delhi.',
            'Major centers of resistance emerged under leaders including Rani Lakshmibai of Jhansi, Tantia Tope, Nana Sahib, Begum Hazrat Mahal in Awadh, Kunwar Singh in Bihar, and Bakht Khan in Delhi. Following brutal suppression in 1858, the British Crown assumed direct governance via the Government of India Act 1858.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'Outbreak at Meerut and Delhi', 'description', 'Rebel forces proclaimed Mughal emperor Bahadur Shah Zafar as symbolic figurehead.'),
      jsonb_build_object('title', 'End of Company Rule', 'description', 'Transferred administration from the East India Company directly to the British Crown in 1858.')
    ),
    jsonb_build_array(
      'The uprising began following earlier resistance such as Mangal Pandey''s action at Barrackpore in March 1857.'
    )
  ),
  (
    'e13', 'dandi-salt-march', 'The Dandi Salt March', 1930, 1930, 'year', '12 March – 6 April 1930 CE', false,
    'polity', 'civil_movement', 'freedom', 'era-colonial-freedom', NULL, 'verified',
    'Mahatma Gandhi marched 240 miles from Sabarmati Ashram to Dandi to break the colonial salt monopoly, catalyzing the nationwide Civil Disobedience Movement.',
    7, 'Sabarmati to Dandi, Gujarat', true, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Between March 12 and April 6, 1930, Mahatma Gandhi and 78 initial marchers walked approximately 240 miles from Sabarmati Ashram to the coastal village of Dandi.',
            'By picking up natural salt along the shore in defiance of the British Salt Act of 1882, Gandhi transformed a universal daily necessity into a unifying symbol of nonviolent civil disobedience, drawing tens of thousands into nationwide protests and boycotts.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', '24-Day March Across Gujarat', 'description', 'Thousands gathered at village meetings along the route before Gandhi reached Dandi on April 6.'),
      jsonb_build_object('title', 'Nationwide Civil Disobedience', 'description', 'Inspired parallel salt satyagrahas at Dharasana, Vedaranyam, and along the Malabar and Bengal coasts.')
    ),
    jsonb_build_array(
      'Over 60,000 participants were arrested across India during the 1930 Civil Disobedience campaign.'
    )
  ),
  (
    'e14', 'indian-independence-1947', 'Indian Independence and Transfer of Power', 1947, 1947, 'year', '15 August 1947 CE', false,
    'polity', 'sovereign_milestone', 'freedom', 'era-colonial-freedom', NULL, 'verified',
    'Nearly two centuries of British rule concluded on August 15, 1947, accompanied by the Constituent Assembly''s work and the traumatic Partition of the subcontinent.',
    8, 'New Delhi & Subcontinent', false, 'published',
    jsonb_build_object(
      'sections', jsonb_build_array(
        jsonb_build_object(
          'id', 'overview',
          'title', 'Overview',
          'paragraphs', jsonb_build_array(
            'Following decades of mass movements, the Quit India struggle of 1942, post-war naval unrest, and constitutional negotiations, the Indian Independence Act 1947 ended British sovereignty.',
            'At midnight on August 14–15, 1947, Jawaharlal Nehru delivered the "Tryst with Destiny" address to the Constituent Assembly, even as the Partition of Bengal and Punjab displaced millions and caused immense communal violence.'
          )
        )
      )
    ),
    jsonb_build_array(
      jsonb_build_object('title', 'End of Colonial Rule', 'description', 'Sovereignty passed to the Constituent Assembly of India on August 15, 1947.'),
      jsonb_build_object('title', 'Constitutional Republic', 'description', 'Led directly to the integration of princely states and adoption of the Constitution of India in 1950.')
    ),
    jsonb_build_array(
      'The Constituent Assembly convened its first session on December 9, 1946, later adopting the Constitution drafted under Dr. B.R. Ambedkar''s committee on November 26, 1949.'
    )
  )
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  title = EXCLUDED.title,
  year = EXCLUDED.year,
  end_year = EXCLUDED.end_year,
  date_precision = EXCLUDED.date_precision,
  date_display = EXCLUDED.date_display,
  is_approximate = EXCLUDED.is_approximate,
  category = EXCLUDED.category,
  event_type = EXCLUDED.event_type,
  civilization_id = EXCLUDED.civilization_id,
  era_id = EXCLUDED.era_id,
  dynasty_id = EXCLUDED.dynasty_id,
  confidence = EXCLUDED.confidence,
  summary = EXCLUDED.summary,
  reading_time_min = EXCLUDED.reading_time_min,
  location = EXCLUDED.location,
  featured = EXCLUDED.featured,
  article_body = EXCLUDED.article_body,
  ripple_stages = EXCLUDED.ripple_stages,
  interesting_facts = EXCLUDED.interesting_facts;

-- ─── 5. Verified Evidence Sources ─────────────────────────────────────────────
INSERT INTO evidence_sources (event_id, entity_type, entity_id, evidence_type, description, source_title, author_or_institution, publication_info, confidence)
SELECT v.event_id, 'event', v.event_id, v.evidence_type, v.description, v.source_title, v.author, v.pub, v.confidence
FROM (VALUES
  ('e1', 'archaeology', 'Stratigraphic excavations of Mohenjo-daro and Harappa starting 1921–22', 'Mohenjo-daro and the Indus Civilization', 'Sir John Marshall (ed.)', 'Arthur Probsthain, London, 1931', 'verified'),
  ('e1', 'archaeology', 'Synthesis of Harappan urbanism, weights, drainage, and craft production', 'The Ancient Indus: Urbanism, Economy, and Society', 'Rita P. Wright', 'Cambridge University Press, 2010', 'verified'),
  ('e4', 'literary', 'Classical accounts of Sandrocottus and Pataliputra preserved from Megasthenes', 'Indica (fragments in Strabo, Arrian, and Diodorus)', 'Megasthenes', 'c. 300 BCE', 'strong'),
  ('e4', 'academic', 'Comprehensive historical analysis of Mauryan state formation and chronology', 'Early India: From the Origins to AD 1300', 'Romila Thapar', 'University of California Press, 2002', 'verified'),
  ('e5', 'inscriptions', 'Ashoka''s explicit account of Kalinga casualties, remorse, and turn to Dhamma', 'Major Rock Edict XIII', 'Emperor Ashoka (Mauryan Chancery)', 'c. 256 BCE (Shahbazgarhi, Mansehra, Kalsi, Girnar)', 'verified'),
  ('e5', 'academic', 'Historical monograph on Ashokan edicts and Mauryan decline', 'Asoka and the Decline of the Mauryas', 'Romila Thapar', 'Oxford University Press, 1961 / rev. ed.', 'verified'),
  ('e6', 'inscriptions', 'Panegyric detailing Samudragupta''s northern and southern campaigns', 'Prayaga Prashasti (Allahabad Pillar Inscription)', 'Harisena', 'c. 350 CE', 'verified'),
  ('e7', 'primary', 'Surviving Sanskrit mathematical and astronomical treatise dated to 499 CE', 'Aryabhatiya', 'Aryabhata (ed. & trans. K.S. Shukla & K.V. Sarma)', 'Indian National Science Academy, 1976', 'verified'),
  ('e7', 'academic', 'Modern history of Indian mathematical methods and transmission', 'Mathematics in India', 'Kim Plofker', 'Princeton University Press, 2009', 'verified'),
  ('e8', 'inscriptions', 'Tamil royal prasasti documenting the 1025 CE overseas expedition to Srivijaya', 'Tiruvalangadu Copper Plates & Thanjavur Inscriptions', 'Chola Royal Chancery (Rajendra Chola I)', '11th century CE (Epigraphia Indica / SII)', 'verified'),
  ('e10', 'primary', 'Contemporary Marathi chronicle and administrative records of Shivaji''s coronation', 'Sabhasad Bakhar & Shiva Bharat', 'Krishnaji Anant Sabhasad / Kavindra Paramananda', 'Late 17th century CE', 'strong'),
  ('e11', 'primary', 'Eyewitness memoir describing battle formation and gunpowder tactics at Panipat', 'Baburnama (Tuzuk-i-Baburi)', 'Zahir-ud-din Muhammad Babur', 'c. 1526–1530 CE', 'verified'),
  ('e12', 'primary', 'British parliamentary papers, rebel proclamations, and contemporary dispatches of 1857', 'The Indian Mutiny of 1857 / Azamgarh Proclamation', 'National Archives of India & British Parliamentary Papers', '1857–1859', 'verified'),
  ('e13', 'primary', 'Gandhi''s published dispatches and international press reports from Dandi', 'Young India (March–June 1930) & Collected Works of Mahatma Gandhi', 'M.K. Gandhi', '1930', 'verified'),
  ('e14', 'primary', 'Constituent Assembly debates and Indian Independence Act legislative records', 'Constituent Assembly of India Debates (Vol. V)', 'Parliament of India Archives', 'August 14–15, 1947', 'verified'),
  ('e15', 'foreign', 'Detailed eyewitness account of Nalanda''s curriculum, libraries, and debates', 'Si-Yu-Ki (Buddhist Records of the Western World)', 'Xuanzang (trans. Samuel Beal)', '7th century CE', 'verified'),
  ('e16', 'archaeology', 'Multi-season stratigraphic reports from Mehrgarh Neolithic to Chalcolithic levels', 'Mehrgarh: Field Reports 1974–1985', 'Jean-François Jarrige et al.', 'Department of Archaeology and Museums, Pakistan, 1995', 'verified'),
  ('e17', 'inscriptions', 'Corpus of Minor and Major Rock and Pillar Edicts across the subcontinent', 'Inscriptions of Asoka (Corpus Inscriptionum Indicarum Vol. I)', 'E. Hultzsch (ed.)', 'Archaeological Survey of India, 1925', 'verified'),
  ('e18', 'primary', 'Critical Sanskrit edition and translation of Kautilya''s treatise on statecraft', 'The Kautiliya Arthasastra', 'R.P. Kangle (ed. & trans.)', 'University of Bombay, 1960–1965', 'verified'),
  ('e19', 'archaeology', 'Excavation reports covering Bhir Mound, Sirkap, and Dharmarajika Stupa', 'Taxila: An Illustrated Account of Archaeological Excavations', 'Sir John Marshall', 'Cambridge University Press, 1951', 'verified'),
  ('e20', 'inscriptions', 'Temple plinth and enclosure inscriptions recording Chola royal endowments', 'South Indian Inscriptions Vol. II (Rajarajesvara Temple)', 'E. Hultzsch & V. Venkayya', 'Archaeological Survey of India', 'verified')
) AS v(event_id, evidence_type, description, source_title, author, pub, confidence)
WHERE NOT EXISTS (
  SELECT 1 FROM evidence_sources es
  WHERE es.event_id = v.event_id AND es.source_title = v.source_title
);

-- ─── 6. Relational Join Links ─────────────────────────────────────────────────
INSERT INTO event_personalities (event_id, personality_id, role)
SELECT e.id, p.id, v.role
FROM (VALUES
  ('e4', 'p1', 'founder'),
  ('e4', 'p3', 'chief_advisor'),
  ('e5', 'p2', 'emperor'),
  ('e17', 'p2', 'issuer'),
  ('e18', 'p3', 'attributed_author'),
  ('e6', 'p4', 'emperor'),
  ('e7', 'p5', 'author'),
  ('e20', 'p7', 'patron'),
  ('e8', 'p52', 'commander'),
  ('e10', 'p8', 'founder'),
  ('e11', 'p1609', 'commander'),
  ('e11', 'p2513', 'opposing_sultan'),
  ('e13', 'p9', 'leader')
) AS v(event_id, personality_id, role)
JOIN events e ON e.id = v.event_id
JOIN personalities p ON p.id = v.personality_id
ON CONFLICT (event_id, personality_id) DO NOTHING;

INSERT INTO event_dynasties (event_id, dynasty_id, role)
SELECT e.id, d.id, v.role
FROM (VALUES
  ('e1', 'indus', 'civilization'),
  ('e4', 'maurya', 'ruling_house'),
  ('e5', 'maurya', 'ruling_house'),
  ('e17', 'maurya', 'ruling_house'),
  ('e18', 'maurya', 'ruling_house'),
  ('e6', 'gupta', 'ruling_house'),
  ('e7', 'gupta', 'period_dynasty'),
  ('e15', 'gupta', 'founding_patrons'),
  ('e20', 'chola', 'ruling_house'),
  ('e8', 'chola', 'ruling_house'),
  ('e9', 'vijayanagara', 'ruling_house'),
  ('e11', 'mughal', 'victorious_house'),
  ('e10', 'maratha', 'ruling_house')
) AS v(event_id, dynasty_id, role)
JOIN events e ON e.id = v.event_id
JOIN dynasties d ON d.id = v.dynasty_id
ON CONFLICT (event_id, dynasty_id) DO NOTHING;

INSERT INTO event_places (event_id, place_id, role)
SELECT e.id, pl.id, v.role
FROM (VALUES
  ('e1', 'pl-mohenjodaro', 'major_city'),
  ('e1', 'pl-harappa', 'type_site'),
  ('e1', 'pl-dholavira', 'major_city'),
  ('e4', 'pl-pataliputra', 'capital'),
  ('e5', 'pl-kalinga-dhauli', 'inscription_site'),
  ('e7', 'pl-pataliputra', 'composition_site'),
  ('e15', 'pl-nalanda', 'site'),
  ('e19', 'pl-takshashila', 'site'),
  ('e20', 'pl-thanjavur', 'temple_site'),
  ('e9', 'pl-hampi', 'capital'),
  ('e10', 'pl-raigad', 'coronation_site'),
  ('e12', 'pl-delhi', 'center_of_uprising'),
  ('e13', 'pl-dandi', 'destination')
) AS v(event_id, place_id, role)
JOIN events e ON e.id = v.event_id
JOIN places pl ON pl.id = v.place_id
ON CONFLICT (event_id, place_id) DO NOTHING;

INSERT INTO dynasty_places (dynasty_id, place_id, role)
SELECT d.id, pl.id, v.role
FROM (VALUES
  ('indus', 'pl-mohenjodaro', 'urban_center'),
  ('indus', 'pl-harappa', 'urban_center'),
  ('indus', 'pl-dholavira', 'urban_center'),
  ('maurya', 'pl-pataliputra', 'capital'),
  ('maurya', 'pl-sarnath', 'monument_site'),
  ('maurya', 'pl-kalinga-dhauli', 'provincial_center'),
  ('gupta', 'pl-pataliputra', 'capital'),
  ('gupta', 'pl-nalanda', 'patronized_center'),
  ('rashtrakuta', 'pl-ellora', 'monument_site'),
  ('chola', 'pl-thanjavur', 'capital'),
  ('vijayanagara', 'pl-hampi', 'capital'),
  ('delhi-sultanate', 'pl-delhi', 'capital'),
  ('mughal', 'pl-delhi', 'capital'),
  ('maratha', 'pl-raigad', 'capital')
) AS v(dynasty_id, place_id, role)
JOIN dynasties d ON d.id = v.dynasty_id
JOIN places pl ON pl.id = v.place_id
ON CONFLICT (dynasty_id, place_id) DO NOTHING;

-- ─── 7. Enrich Curated Collections ────────────────────────────────────────────
UPDATE collections SET slug = 'rise-of-empires', theme = 'Imperial Statecraft', era_range = '321 BCE – 1818 CE', featured = true, event_ids = ARRAY['e4', 'e5', 'e6', 'e8', 'e9', 'e10'] WHERE title = 'Rise of Empires';
UPDATE collections SET slug = 'ancient-universities', theme = 'Centers of Scholarship', era_range = '6th century BCE – 12th century CE', featured = true, event_ids = ARRAY['e19', 'e15', 'e7'] WHERE title = 'Ancient Universities';
UPDATE collections SET slug = 'maritime-bharat', theme = 'Oceanic Trade & Navies', era_range = '2600 BCE – 11th century CE', featured = true, event_ids = ARRAY['e1', 'e8', 'e20'] WHERE title = 'Maritime Bharat';
UPDATE collections SET slug = 'temple-architecture', theme = 'Sacred & Rock-Cut Architecture', era_range = '10th – 16th century CE', featured = true, event_ids = ARRAY['e20', 'e9'] WHERE title = 'Temple Architecture';
UPDATE collections SET slug = 'indian-astronomy', theme = 'Science & Mathematics', era_range = '5th – 16th century CE', featured = true, event_ids = ARRAY['e7', 'e15'] WHERE title = 'Indian Astronomy';
UPDATE collections SET slug = 'great-battles', theme = 'Decisive Conflicts', era_range = '261 BCE – 1857 CE', featured = true, event_ids = ARRAY['e5', 'e11', 'e12'] WHERE title = 'Great Battles';

-- Remove non-matching or weakly supported placeholder collection titles if empty, and add Freedom Movement collection
INSERT INTO collections (slug, title, description, theme, era_range, event_ids, featured, status) VALUES
  ('indian-freedom-movement', 'Indian Freedom Movement', 'From the 1857 uprising to the Dandi Salt March and Independence in 1947.', 'Modern History', '1857 – 1947 CE', ARRAY['e12', 'e13', 'e14'], true, 'published'),
  ('archaeology-of-indus', 'Archaeology of the Indus Civilization', 'Trace South Asia''s earliest agricultural villages at Mehrgarh through the planned cities of Harappa and Mohenjo-daro.', 'Archaeology', '7000 – 1900 BCE', ARRAY['e16', 'e1'], true, 'published')
ON CONFLICT (slug) DO UPDATE SET
  description = EXCLUDED.description,
  theme = EXCLUDED.theme,
  era_range = EXCLUDED.era_range,
  event_ids = EXCLUDED.event_ids,
  featured = EXCLUDED.featured;
