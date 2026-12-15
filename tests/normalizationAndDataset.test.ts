import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizePersonalityName, slugifyHistoricalName } from '../scripts/normalize.mjs';
import { validateDataset } from '../scripts/validate-batches.mjs';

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

test('full personality dataset meets >= 3,000 unique verified published threshold with zero duplicates', () => {
  const { stats, errors, uniqueCount } = validateDataset();
  assert.equal(errors.length, 0, `Unexpected dataset validation errors: ${errors.slice(0, 5).join('; ')}`);
  assert.ok(stats.publishedHistorical >= 3000, `Expected >= 3000 published historical personalities, got ${stats.publishedHistorical}`);
  assert.equal(uniqueCount, stats.total, 'Every dataset entry must have a unique normalized canonical name');
  assert.equal(stats.missingCitations, 0, 'Every published personality must link to a valid source catalog entry');
  assert.equal(stats.missingDescriptions, 0, 'Every published personality must have a substantive description');
  assert.equal(stats.missingEra, 0, 'Every personality must have a valid era_id');
});

test('SQL migrations enforce canonical uniqueness and avoid destructive year-zero corruption', () => {
  const migrationsDir = path.resolve('supabase/migrations');
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(files.includes('20260705000001_schema_uniqueness_chronology_evidence.sql'));
  assert.ok(files.includes('20260705000002_repair_reconcile_and_seed_core.sql'));
  assert.ok(files.includes('20260705000003_rls_security_hardening.sql'));
  assert.ok(files.includes('20260705000201_enrich_collections_and_relationships.sql'));

  const schemaRepair = fs.readFileSync(
    path.join(migrationsDir, '20260705000001_schema_uniqueness_chronology_evidence.sql'),
    'utf8',
  );
  assert.ok(schemaRepair.includes('SET year = NULL'), 'Unknown year 0 must become NULL, never -1');
  assert.ok(schemaRepair.includes("ALTER COLUMN status SET DEFAULT 'draft'"));
  assert.ok(schemaRepair.includes('CREATE TABLE IF NOT EXISTS source_catalog'));
});
