# BharatVerse — Identity Reconciliation & 46 Alias-Candidate Audit Report

## Executive Summary
- **Starting JSON rows:** `3404`
- **Verified duplicate humans merged & redirected:** `132` (`40` from the 46 alias-to-canonical candidates, plus `92` additional shared-alias, core-token, spelling-variant, and intra-baseline duplicates detected during audit)
- **Distinct historical figures preserved despite homonymy:** `3` pairs (`Udayana` vs `Udayanacharya`, `Muktabai` vs `Mukta Salve`, `Narayana Pandita` Hitopadesha vs Ganita Kaumudi)
- **Unresolved scholarly homonyms logged in `personality_identity_reviews` (status `draft`):** `4` pairs (`Bhartrihari`, `Patanjali`, `Vamana`, `Jayadeva`)
- **Non-person place entry removed & archived:** `1` (`p796 Suvarnadwipa` -> archived as geographical toponym; scholar covered in `bv-01-129`)
- **Legendary / unverifiable / off-scope entries archived (`status = 'archived'`):** `4` (`p1467 Rani Padmavati`, `p448 Senthamil Selvi`, `p1603–p1605` 20th-century Afghan rulers)
- **Total active dataset rows after reconciliation (`3,404 - 132 - 1`):** `3,271` (`3,258` published evidence-qualified historical personalities, `8` draft identity-review records, `5` archived non-historical/off-scope records)

## Complete Audit of All 46 Alias-to-Canonical Candidate Pairs

| # | ID A | Name A | ID B | Name B | Verdict | Evidence & Resolution Rationale |
|---:|---|---|---|---|---|---|
| 1 | `bv-01-073` | Shabara | `bv-08-192` | Shabara Svamin | **MERGED -> bv-08-192** | Both document 4th–5th CE Purva Mimamsa Shabarabhashya commentator. |
| 2 | `bv-01-079` | Prabhakara | `bv-08-193` | Prabhakara Mishra | **MERGED -> bv-08-193** | Both document 7th CE Mimamsa Brihati founder. |
| 3 | `bv-01-087` | Udayanacharya | `p1013` | Udayana | **KEPT_DISTINCT** | Udayanacharya (bv-01-087, 10th CE Mithila Nyaya philosopher; absorbed duplicate bv-08-195) is distinct from King Udayana of Vatsa (p1013, 6th–5th BCE Mahajanapadas monarch). |
| 4 | `bv-08-195` | Udayanacharya (Udayana of Mithila) | `p1013 / bv-01-087` | Udayana / Udayanacharya | **MERGED -> bv-01-087** | bv-08-195 duplicated bv-01-087 Udayanacharya; bare 'Udayana' alias disambiguated to 'Udayana of Mithila' so p1013 remains King of Vatsa. |
| 5 | `bv-02-154` | Vijjika | `bv-05-002` | Vijayabhattarika | **MERGED -> bv-05-002** | Both entries described Badami Chalukya regent queen of Nerur/Kochre copper plates and poetess Vijjika; scholarly identification note preserved. |
| 6 | `bv-02-199` | Nagesha Bhatta | `bv-04-256` | Nagoji Bhatta | **MERGED -> bv-02-199** | Both document 1670–1750 Varanasi Paninian grammarian (Paribhashendushekhara, Uddyota). |
| 7 | `bv-03-168` | Kavelli Venkata Borriah | `bv-04-465` | Cavelly Venkata Boriah | **MERGED -> bv-04-465** | Both document Colin Mackenzie's epigraphist collaborator (1776–1803). |
| 8 | `bv-03-205` | V.S. Agrawala | `bv-04-252` | Vasudeva Sharan Agrawala | **MERGED -> bv-04-252** | Both document 1904–1966 Indologist and museum curator. |
| 9 | `bv-03-252` | Sankaran Nair | `bv-05-146` | C. Sankaran Nair | **MERGED -> bv-05-146** | Both document 1857–1934 jurist and 1897 INC President Sir C. Sankaran Nair. |
| 10 | `bv-04-003` | Vatsyayana Mallanaga | `p106` | Vatsyayana | **MERGED -> bv-04-003** | Nyayabhashya philosopher already existed separately as bv-01-076 Pakshilasvamin Vatsyayana; p106 literary stub duplicated Kamasutra author bv-04-003. |
| 11 | `bv-04-005` | Bhartrhari of Ujjain | `p1261` | Bhartrihari | **UNRESOLVED_REVIEW (draft)** | Classical scholarship debates linking Vakyapadiya philosopher (p1261) and Shatakatraya poet/king legend (bv-04-005); logged in personality_identity_reviews. |
| 12 | `bv-04-006` | Dandin of Kanchipuram | `p102` | Dandin | **MERGED -> bv-04-006** | p102 baseline stub duplicated Pallava-court rhetorician Dandin. |
| 13 | `bv-04-007` | Magha of Bhinmal | `p1244` | Magha | **MERGED -> bv-04-007** | p1244 baseline stub duplicated Shishupalavadha poet Magha. |
| 14 | `bv-04-008` | Bhatti of Valabhi | `p1245` | Bhatti | **MERGED -> bv-04-008** | p1245 baseline stub duplicated Bhattikavya poet Bhatti. |
| 15 | `bv-04-012` | Rajashekhara of Kannauj | `p1235` | Rajasekhara | **MERGED -> bv-04-012** | p1235 baseline stub duplicated Pratihara poet Rajashekhara. |
| 16 | `bv-04-013` | Jayadeva of Kenduli | `p152` | Jayadeva | **UNRESOLVED_REVIEW (draft)** | Separates 12th CE Gita Govinda poet (bv-04-013) from 13th CE Prasannaraghava/Chandraloka dramatist Piyushavarsha Jayadeva (p152) pending editorial review. |
| 17 | `bv-04-016` | Vamana (Kavyalankarasutra) | `p680` | Vamana | **UNRESOLVED_REVIEW (draft)** | Separates 8th CE Kashmiri poetician (bv-04-016) from 7th CE Kashikavritti co-author Vamana (p680) pending editorial review. |
| 18 | `bv-04-017` | Patanjali (Mahabhashya) | `p1258` | Patanjali | **UNRESOLVED_REVIEW (draft)** | Modern Indology largely separates 2nd BCE Mahabhashya grammarian (bv-04-017) from Yogasutra compiler (p1258); logged in personality_identity_reviews. |
| 19 | `bv-04-021` | Pravarasena II (Setubandha) | `bv-01-163` | Pravarasena II (Vakataka) | **MERGED -> bv-01-163** | Both document Vakataka ruler Pravarasena II credited with Setubandha. |
| 20 | `bv-04-024` | Kapilar (Sangam Poet) | `p1216` | Kapilar | **MERGED -> bv-04-024** | Both tagged Sangam-era Tamil poet Kapilar (Samkhya sage Kapila remains separate at p161). |
| 21 | `bv-04-025` | Chithalai Chathanar | `p1215` | Sattanar | **MERGED -> bv-04-025** | Both document Manimekalai author Chithalai Chathanar / Sattanar. |
| 22 | `bv-04-027` | Andal (Kodai) | `p1221` | Andal | **MERGED -> bv-04-027** | Both document Tamil Alvar poetess Andal. |
| 23 | `bv-04-030` | Tirugnana Sambandar | `p1224` | Sambandar | **MERGED -> bv-04-030** | Both document 7th CE Nayanar composer Sambandar. |
| 24 | `bv-04-040` | Chavundaraya | `p742` | Chamundaraya | **MERGED -> bv-04-040** | Both document 10th CE Western Ganga minister/author Chavundaraya. |
| 25 | `bv-04-110` | Abd-ur-Rahim Khan-i-Khanan | `p287` | Rahim | **MERGED -> bv-04-110** | Both (plus p1869 Abdul Rahim Khan-i-Khana) document 1556–1627 Mughal courtier-poet Rahim. |
| 26 | `bv-04-328` | Rakhaldas Bandyopadhyay | `p921` | R.D. Banerji | **MERGED -> bv-04-328** | Both document 1885–1930 ASI archaeologist at Mohenjo-daro. |
| 27 | `bv-04-332` | Ramesh Chandra Majumdar | `p945` | R.C. Majumdar | **MERGED -> bv-04-332** | Both document 1888–1980 historian R.C. Majumdar. |
| 28 | `bv-04-333` | Hemchandra Raychaudhuri | `p946` | H.C. Raychaudhuri | **MERGED -> bv-04-333** | Both document 1892–1957 historian H.C. Raychaudhuri. |
| 29 | `bv-04-338` | Rama Varma Swathi Thirunal | `p1649` | Swathi Thirunal | **MERGED -> bv-04-338** | Both document 1813–1846 Travancore sovereign-composer. |
| 30 | `bv-04-392` | Jonnaraaja | `p293` | Jonaraja | **MERGED -> bv-04-392** | Both document 1389–1459 Kashmiri historian Jonaraja. |
| 31 | `bv-04-393` | Merutunga Acharya | `p690` | Merutunga | **MERGED -> bv-04-393** | Both document 14th CE Wadhwan author of Prabandhachintamani. |
| 32 | `bv-04-470` | Mysore Hiriyanna | `bv-03-158` | M. Hiriyanna | **MERGED -> bv-04-470** | Both document 1871–1950 Mysore philosopher. |
| 33 | `bv-04-481` | Mukta Salve | `p1474` | Muktabai | **KEPT_DISTINCT** | Mukta Salve (1841–1875 Dalit writer) is distinct by 550 years from 13th CE Varkari saint Muktabai (p1474); bare colliding alias removed. |
| 34 | `bv-05-005` | Santaladevi (Hoysala Queen) | `bv-02-144` | Shantala Devi | **MERGED -> bv-02-144** | Both document Hoysala Queen Shantala Devi (d. 1131 CE). |
| 35 | `bv-05-084` | Obavva (Onake Obavva) | `p1456` | Onake Obavva | **MERGED -> bv-05-084** | Both document 1779 Chitradurga defender Onake Obavva. |
| 36 | `bv-05-171` | Upasika Bodhisiri | `bv-01-201` | Bodhisiri | **MERGED -> bv-05-171** | Both document 3rd CE Nagarjunakonda Ikshvaku Buddhist lay donor Bodhisiri. |
| 37 | `bv-05-190` | V. Kalyanasundaram (Thiru. Vi. Ka.) | `p3954` | Thiru. Vi. Ka | **MERGED -> bv-05-190** | Both document 1883–1953 Tamil prose pioneer and trade-unionist. |
| 38 | `bv-06-061` | Langula Narasingha Deva I | `p1201 (+p50)` | Narasimhadeva I | **MERGED -> bv-06-061** | Both (plus p50 Narasimhadeva I Eastern Ganga) document Konark builder Narasimhadeva I (d. 1264). |
| 39 | `bv-06-068` | Veer Surendra Sai | `p3844` | Surendra Sai | **MERGED -> bv-06-068** | Both document 1809–1884 Sambalpur freedom leader. |
| 40 | `bv-06-184` | Harishena (Vakataka Emperor) | `p188` | Harisena Vakataka | **MERGED -> bv-06-184** | Both document c. 475–500 CE Vakataka emperor Harishena. |
| 41 | `bv-06-189` | Alha Banaphar | `bv-01-185` | Alha | **MERGED -> bv-06-189** | Both document 12th CE Banaphar general Alha (Mahoba / Alha-Khand). |
| 42 | `bv-06-190` | Udal Banaphar | `bv-01-186` | Udal | **MERGED -> bv-06-190** | Both document 12th CE Banaphar general Udal (d. 1182). |
| 43 | `bv-06-192` | Karna Kalachuri (Lakshmikarna) | `p1181` | Lakshmikarna | **MERGED -> bv-06-192** | Both document 11th CE Tripuri Kalachuri monarch Lakshmikarna. |
| 44 | `bv-06-195` | Anangpal II Tomar | `bv-01-179` | Anangapala Tomara | **MERGED -> bv-06-195** | Both document 11th CE Tomar ruler of Delhi (Lal Kot, 1052 CE). |
| 45 | `bv-08-035` | Thakur Roshan Singh | `p2599` | Roshan Singh | **MERGED -> bv-08-035** | Both document 1892–1927 Kakori HRA martyr. |
| 46 | `bv-08-181` | Khema Theri | `p1344` | Khema | **MERGED -> bv-08-181** | Both document ancient Buddhist bhikkhuni Khema Theri. |

## Additional Intra-Archive Duplicate Humans Reconciled

Beyond the 46 alias-to-canonical pairs, normalized shared-alias, core-token, spelling-variant (e.g., `Kirttivarman`/`Kirtivarman`, `Reddy`/`Reddi`, `Vijnaneshwara`/`Vijnaneshvara`, `Buddhaghosha`/`Buddhaghosa`, `Lahauri`/`Lahori`), and baseline cross-checks identified and safely merged **92** additional duplicate pairs into `reconciliation-manifest.json` and additive migration `20260705000301_reconcile_alias_and_fuzzy_identities.sql`.
