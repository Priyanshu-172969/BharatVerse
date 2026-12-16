import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildImportRow } from '../scripts/import-personalities.mjs';
import { buildSitemapEntries, cleanCanonicalLoc } from '../scripts/generate-sitemap.mjs';
import {
  expandCategoryFilterValues,
  formatCategoryLabel,
  isUndatedPersonality,
  normalizeCategoryKey,
} from '../src/lib/categoryTaxonomy';
import { getPersonalitiesDirectoryDeps, fetchAllPaginatedPersonalities } from '../src/lib/queryHelpers';
import { buildCanonicalUrl } from '../src/lib/seo';

test('buildImportRow enforces draft default unless --publish AND editorial/evidence gates pass', () => {
  const sampleRecord = {
    id: 'p1',
    name: 'Chandragupta Maurya',
    historical_period: 'Mauryan Period',
    era_id: 'era-mauryan',
    short_description: 'Founder of the Mauryan Empire in northern India around 321 BCE.',
    famous_for: 'Unified much of the subcontinent and treaty with Seleucus I Nicator.',
    biography:
      'Chandragupta Maurya established imperial rule over Magadha and northwestern India c. 321 BCE with Chanakya as chief advisor, later abdicated and migrated to Shravanabelagola according to Jain tradition.',
    citation_detail: 'Romila Thapar, Early India (UC Press, 2002), Ch. 6.',
    confidence: 'verified',
    is_historical: true,
    identity_reviewed: true,
    evidence_reviewed: true,
    editorial_approved: true,
    status: 'published',
  };

  // Without --publish flag, even approved records stay draft on import
  const defaultRow = buildImportRow(sampleRecord, false);
  assert.equal(defaultRow.status, 'draft');
  assert.equal(defaultRow.verified, false);

  // With --publish and all gates green, row is published
  const publishedRow = buildImportRow(sampleRecord, true);
  assert.equal(publishedRow.status, 'published');
  assert.equal(publishedRow.verified, true);

  // If editorial_approved is false or needs_review is true, --publish still keeps draft
  const unreviewedRow = buildImportRow({ ...sampleRecord, needs_review: true }, true);
  assert.equal(unreviewedRow.status, 'draft');

  // Archived records stay archived
  const archivedRow = buildImportRow({ ...sampleRecord, status: 'archived' }, true);
  assert.equal(archivedRow.status, 'archived');
});

test('fetchAllPaginatedPersonalities fails explicitly instead of truncating if maxPages is exceeded', async () => {
  const fullPage = Array.from({ length: 500 }, (_, i) => ({
    id: `p-${i}`,
    slug: `p-${i}`,
    name: `Figure ${i}`,
    alternate_names: null,
    title: null,
    role: 'Scholar',
    era: 'Classical',
    era_id: 'era-gupta',
    primary_dynasty_id: null,
    region: null,
    is_historical: true,
    legacy: null,
    short_description: null,
    famous_for: null,
    historical_period: null,
    dynasty: null,
    occupation: null,
    categories: null,
    birth_year: 450,
    death_year: 510,
    birth_text: null,
    death_text: null,
    active_start_year: null,
    active_end_year: null,
    century: null,
    date_precision: 'year' as const,
    verified: true,
    featured: false,
    image_url: null,
    thumbnail_url: null,
  }));

  const cappedResult = await fetchAllPaginatedPersonalities(
    async () => ({ data: fullPage, error: null }),
    500,
    3,
  );

  assert.equal(cappedResult.data, null);
  assert.match(cappedResult.error ?? '', /pagination safety limit|partial truncation prevented/i);
});

test('getPersonalitiesDirectoryDeps includes eraId and chronology alongside search and category', () => {
  const depsA = getPersonalitiesDirectoryDeps({ page: 0, pageSize: 24, eraId: 'era-mauryan', chronology: 'dated' });
  const depsB = getPersonalitiesDirectoryDeps({ page: 0, pageSize: 24, eraId: 'era-gupta', chronology: 'dated' });
  const depsC = getPersonalitiesDirectoryDeps({ page: 0, pageSize: 24, eraId: 'era-mauryan', chronology: 'undated' });

  assert.notDeepEqual(depsA, depsB, 'Changing eraId must invalidate directory query dependencies');
  assert.notDeepEqual(depsA, depsC, 'Changing chronology must invalidate directory query dependencies');
});

test('categoryTaxonomy normalizes mixed Title Case and lowercase taxonomy values without losing meaning', () => {
  assert.equal(normalizeCategoryKey('  Freedom Fighter  '), 'freedom fighter');
  assert.equal(formatCategoryLabel('freedom_struggle'), 'Freedom Struggle');
  assert.equal(formatCategoryLabel('polity'), 'Ruler & Polity');

  const freedomValues = expandCategoryFilterValues('Freedom Fighter');
  assert.ok(freedomValues.includes('Freedom Fighter'));
  assert.ok(freedomValues.includes('freedom_struggle'));
  assert.ok(freedomValues.includes('social_reform'));

  const mathValues = expandCategoryFilterValues('Mathematician');
  assert.ok(mathValues.includes('Mathematician'));
  assert.ok(mathValues.includes('Astronomer'));
  assert.ok(mathValues.includes('Science'));
});

test('isUndatedPersonality separates undated historical figures accurately without inventing years', () => {
  assert.equal(isUndatedPersonality({ birth_year: null, death_year: null, active_start_year: null }), true);
  assert.equal(isUndatedPersonality({ birth_year: -350, death_year: null }), false);
  assert.equal(isUndatedPersonality({ birth_year: null, active_start_year: 1025 }), false);
});

test('SEO canonical URL helper and sitemap builder strip query params and exclude draft/archived/non-historical rows', () => {
  assert.equal(
    buildCanonicalUrl('/people?era=era-mauryan&utm_source=test#bio', 'https://bharatverse.org'),
    'https://bharatverse.org/people',
  );
  assert.equal(
    cleanCanonicalLoc('/events/kalinga-war-and-ashoka/?ref=timeline'),
    'https://bharatverse.org/events/kalinga-war-and-ashoka',
  );

  const entries = buildSitemapEntries({
    eras: ['mauryan-empire'],
    dynasties: ['maurya'],
    events: ['kalinga-war-and-ashoka'],
    personalities: [
      { slug: 'ashoka', status: 'published', is_historical: true, needs_review: false },
      { slug: 'draft-person', status: 'draft', is_historical: true, needs_review: false },
      { slug: 'archived-person', status: 'archived', is_historical: true, needs_review: false },
      { slug: 'review-person', status: 'published', is_historical: true, needs_review: true },
      { slug: 'legendary-person', status: 'published', is_historical: false, needs_review: false },
    ],
  });

  const locs = entries.map((e) => e.loc);
  assert.ok(locs.includes('https://bharatverse.org/eras/mauryan-empire'));
  assert.ok(locs.includes('https://bharatverse.org/dynasties/maurya'));
  assert.ok(locs.includes('https://bharatverse.org/events/kalinga-war-and-ashoka'));
  assert.ok(locs.includes('https://bharatverse.org/people/ashoka'));
  assert.ok(!locs.some((u) => u.includes('draft-person')));
  assert.ok(!locs.some((u) => u.includes('archived-person')));
  assert.ok(!locs.some((u) => u.includes('review-person')));
  assert.ok(!locs.some((u) => u.includes('legendary-person')));
});

test('public SEO assets and audit script satisfy remediation checks', () => {
  assert.ok(fs.existsSync(path.resolve('public/og-image.png')), 'public/og-image.png must exist');
  const sitemapXml = fs.readFileSync(path.resolve('public/sitemap.xml'), 'utf8');
  assert.ok(sitemapXml.includes('<urlset'), 'public/sitemap.xml must be valid XML urlset');
  assert.ok((sitemapXml.match(/<loc>/g) ?? []).length > 3400, 'Sitemap must include full published archive URLs');

  const auditSql = fs.readFileSync(path.resolve('supabase/audit_database.sql'), 'utf8');
  assert.ok(auditSql.includes('published_evidence_qualified_rows'));
  assert.ok(auditSql.includes('missing_or_short_biographies'));
  assert.ok(auditSql.includes('generic_or_insufficient_citations'));
});
