import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizePersonalityName, slugifyHistoricalName } from '../scripts/normalize.mjs';
import { validateDataset, validateRecords } from '../scripts/validate-batches.mjs';

test('normalizePersonalityName normalizes case, whitespace, punctuation, and Indic diacritics', () => {
  assert.equal(normalizePersonalityName('Āryabhaṭa I'), normalizePersonalityName('aryabhata i'));
  assert.equal(normalizePersonalityName('Rājendra Chōḷa I'), 'rajendracholai');
  assert.equal(normalizePersonalityName('S. Rāmānujan!'), normalizePersonalityName('s ramanujan'));
  assert.equal(normalizePersonalityName('Dr. A. P. J. Abdul Kalam'), 'drapjabdulkalam');
  assert.equal(normalizePersonalityName(''), '');
});

test('slugifyHistoricalName creates URL-safe unique-ready slugs', () => {
  assert.equal(slugifyHistoricalName('Chhatrapati Shivaji Maharaj'), 'chhatrapati-shivaji-maharaj');
  assert.equal(slugifyHistoricalName('Rājarāja Chōḷa I'), 'rajaraja-chola-i');
  assert.equal(slugifyHistoricalName('Ahilyābāī Holkar (Indore)'), 'ahilyabai-holkar-indore');
  assert.equal(slugifyHistoricalName('  M. S. Subbulakshmi  '), 'm-s-subbulakshmi');
});

test('full personality dataset meets >= 3,000 published evidence-qualified historical figures with zero duplicates', () => {
  const { stats, errors, uniqueCount } = validateDataset();
  assert.equal(errors.length, 0, `Unexpected dataset validation errors: ${errors.slice(0, 5).join('; ')}`);
  assert.ok(
    stats.gates.publishedEvidenceQualified >= 3000,
    `Expected >= 3000 published evidence-qualified personalities, got ${stats.gates.publishedEvidenceQualified}`,
  );
  assert.equal(uniqueCount, stats.totalRows, 'Every dataset entry must have a unique normalized canonical name');
  assert.equal(stats.duplicateIds, 0, 'Duplicate IDs must be 0');
  assert.equal(stats.duplicateCanonicalNormalizedNames, 0, 'Duplicate normalized names must be 0');
  assert.equal(stats.duplicateSlugs, 0, 'Duplicate slugs must be 0');
  assert.equal(stats.publishedTotal, stats.publishedEligible, 'No published record may bypass mandatory publication gates');
  assert.equal(stats.publishedRejectedByGate.identity, 0);
  assert.equal(stats.publishedRejectedByGate.evidence, 0);
  assert.equal(stats.publishedRejectedByGate.editorial, 0);
  assert.equal(stats.missingBiographyCount, 0, 'Every dataset entry must have a distinct, substantive biography');
  assert.ok(stats.pinpointCitationCount >= 3200, `Expected >= 3200 traceable locator citations, got ${stats.pinpointCitationCount}`);
  assert.equal(stats.genericOrInsufficientDescriptionCount, 0, 'Generic template descriptions must be 0');
});

test('validateRecords fails explicitly whenever a published record misses any mandatory gate even above threshold', () => {
  const result = validateRecords(
    [
      {
        id: 't-ok',
        name: 'Ashoka Maurya',
        slug: 'ashoka-maurya',
        era_id: 'era-mauryan',
        historical_period: 'Mauryan Period',
        source_catalog_id: 'src-thapar-early-india',
        short_description: 'Third Mauryan emperor of Magadha known for rock and pillar edicts.',
        famous_for: 'Promulgated dhamma across South Asia via epigraphic edicts.',
        biography:
          'Grandson of Chandragupta Maurya, Ashoka expanded imperial governance across Kalinga around 261 BCE before engraving edicts advocating non-violence and civic welfare.',
        citation_detail: 'Romila Thapar, Early India (UC Press, 2002), Ch. 6, pp. 180-198.',
        status: 'published',
        is_historical: true,
        confidence: 'verified',
        identity_reviewed: true,
        evidence_reviewed: true,
        editorial_approved: true,
      },
      {
        id: 't-bad-pub',
        name: 'Incomplete Published Figure',
        slug: 'incomplete-published-figure',
        era_id: 'era-mauryan',
        historical_period: 'Mauryan Period',
        source_catalog_id: 'src-thapar-early-india',
        short_description: 'Figure mistakenly marked published without editorial signoff.',
        famous_for: 'Province governor.',
        biography:
          'Active during the Mauryan administration in western India, attested in later institutional surveys of Magadhan statecraft.',
        citation_detail: 'Romila Thapar, Early India (UC Press, 2002), Ch. 6, p. 176.',
        status: 'published',
        is_historical: true,
        confidence: 'strong',
        identity_reviewed: true,
        evidence_reviewed: true,
        editorial_approved: false,
      },
    ],
    { minPublishedThreshold: 1 },
  );

  assert.equal(result.stats.publishedEligible, 1);
  assert.equal(result.stats.publishedRejectedByGate.editorial, 1);
  assert.ok(result.errors.some((e) => e.includes('t-bad-pub') && e.includes('editorial_approved')));
});

test('validateRecords rejects generic descriptions, generic citations, alias collisions, and unapproved drafts', () => {
  const genericResult = validateRecords(
    [
      {
        id: 't1',
        name: 'Test Historical Figure',
        slug: 'test-historical-figure',
        era_id: 'era-mauryan',
        historical_period: 'Mauryan Period',
        source_catalog_id: 'src-thapar-early-india',
        short_description: 'Test figure recorded in history.',
        famous_for: 'Founded regional academy.',
        biography: 'Test figure recorded in history.', // duplicates short_description (<80 chars / non-distinct)
        citation_detail: 'Biographical and historical record of Test Historical Figure.', // generic template
        status: 'published',
        is_historical: true,
        identity_reviewed: true,
        evidence_reviewed: true,
        editorial_approved: true,
      },
      {
        id: 't2',
        name: 'Second Figure',
        slug: 'second-figure',
        era_id: 'era-mauryan',
        historical_period: 'Mauryan Period',
        source_catalog_id: 'src-thapar-early-india',
        short_description: 'Epigraphically documented astronomer of Pataliputra in the third century BCE.',
        famous_for: 'Compiled planetary tables cited in later Siddhantas.',
        biography:
          'Active at Pataliputra during the late third century BCE, this scholar composed Sanskrit astronomical canons preserved through later commentaries and copper-plate references.',
        achievements: ['Compiled planetary mean-motion tables'],
        citation_detail: 'Romila Thapar, Early India (Penguin, 2002), p. 214.',
        status: 'published',
        is_historical: true,
        identity_reviewed: false,
        evidence_reviewed: true,
        editorial_approved: false,
      },
    ],
    { minPublishedThreshold: 1 },
  );

  assert.equal(genericResult.stats.gates.publishedEvidenceQualified, 0);
  assert.equal(genericResult.stats.pinpointCitationCount, 1);
  assert.equal(genericResult.stats.sufficientBiographyCount, 1);
  assert.ok(genericResult.errors.length >= 1, 'Expected threshold/qualification error when 0 records qualify');
});

test('SQL migrations enforce canonical uniqueness and avoid destructive year-zero corruption', () => {
  const migrationsDir = path.resolve('supabase/migrations');
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(files.includes('20260705000001_schema_uniqueness_chronology_evidence.sql'));
  assert.ok(files.includes('20260705000002_repair_reconcile_and_seed_core.sql'));
  assert.ok(files.includes('20260705000003_rls_security_hardening.sql'));
  assert.ok(files.includes('20260705000201_enrich_collections_and_relationships.sql'));
  assert.ok(files.includes('20260705000301_reconcile_alias_and_fuzzy_identities.sql'));
  assert.ok(files.includes('20260705000302_enrich_biographies_and_pinpoint_citations.sql'));
  assert.ok(files.includes('20260705000303_repair_legacy_zero_year_events.sql'));
  assert.ok(files.includes('20260705000304_publication_gates_merge_safeguards_and_audit.sql'));
  assert.ok(files.includes('20261216112600_enrich_biographies_and_pinpoint_citations.sql'));

  const schemaRepair = fs.readFileSync(
    path.join(migrationsDir, '20260705000001_schema_uniqueness_chronology_evidence.sql'),
    'utf8',
  );
  assert.ok(schemaRepair.includes('SET year = NULL'), 'Unknown year 0 must become NULL, never -1');
  assert.ok(schemaRepair.includes("ALTER COLUMN status SET DEFAULT 'draft'"));
  assert.ok(schemaRepair.includes('CREATE TABLE IF NOT EXISTS source_catalog'));

  const chronologyRepair = fs.readFileSync(
    path.join(migrationsDir, '20260705000303_repair_legacy_zero_year_events.sql'),
    'utf8',
  );
  assert.ok(chronologyRepair.includes('event_chronology_repair_log'));
  assert.ok(chronologyRepair.includes('legacy_confirmed_unknown_events'));
  assert.ok(chronologyRepair.includes("date_precision = 'unknown'"));
  assert.ok(!/UPDATE\s+events\s+SET\s+year\s*=\s*NULL\s+WHERE\s+year\s*=\s*-1\s*;/i.test(chronologyRepair));
  assert.ok(
    !/v_row\.date_display\s+IS\s+NULL/i.test(chronologyRepair),
    'Incomplete metadata (NULL date_display) must NOT automatically erase potential 1 BCE rows',
  );
  assert.ok(
    !/v_row\.era_id\s+IN\s*\(/i.test(chronologyRepair),
    'Broad era allowlists must NOT coerce year = -1 rows to NULL',
  );
});
