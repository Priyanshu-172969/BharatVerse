import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeMigrationImmutably } from '../scripts/generate-batch-migrations.mjs';
import { buildImportRow, hasPinpointLocator } from '../scripts/import-personalities-core.mjs';
import {
  buildSitemapEntries,
  cleanCanonicalLoc,
  isPersonalitySitemapEligible,
} from '../scripts/generate-sitemap.mjs';
import {
  expandCategoryFilterValues,
  formatCategoryLabel,
  isUndatedPersonality,
  normalizeCategoryKey,
} from '../src/lib/categoryTaxonomy';
import { getPersonalitiesDirectoryDeps, fetchAllPaginatedPersonalities } from '../src/lib/queryHelpers';
import { buildCanonicalUrl } from '../src/lib/seo';

test('import-personalities-core is side-effect-free without Supabase credentials or CLI execution', () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  try {
    const coreSource = fs.readFileSync(path.resolve('scripts/import-personalities-core.mjs'), 'utf8');
    assert.ok(!coreSource.includes('@supabase/supabase-js'), 'Core module must not import @supabase/supabase-js');
    assert.ok(!coreSource.includes('process.exit('), 'Core module must never call process.exit()');
    assert.ok(!coreSource.includes('createClient('), 'Core module must never construct a Supabase client');

    const row = buildImportRow({
      id: 'safe-1',
      name: 'Aryabhata',
      historical_period: 'Gupta Period',
      era_id: 'era-gupta',
      short_description: 'Classical Indian mathematician and astronomer of Kusumapura.',
      famous_for: 'Composed the Aryabhatiya in 499 CE.',
      biography:
        'Aryabhata worked at Kusumapura (Pataliputra) in the late fifth century CE and authored the Aryabhatiya covering arithmetic, algebra, trigonometry, and planetary models.',
      citation_detail: 'Kim Plofker, Mathematics in India (Princeton UP, 2009), Ch. 4.',
      status: 'published',
    });
    assert.equal(row.status, 'draft');
  } finally {
    if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
    if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});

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

  const approved = {
    status: 'published',
    is_historical: true,
    needs_review: false,
    identity_reviewed: true,
    evidence_reviewed: true,
    editorial_approved: true,
    short_description: 'Mauryan emperor who issued rock and pillar edicts across South Asia.',
    biography:
      'Ashoka Maurya reigned c. 268–232 BCE from Pataliputra, expanding imperial administration before espousing dhamma in Prakrit and Greek/Aramaic rock and pillar inscriptions.',
    citation_detail: 'Eugen Hultzsch, Inscriptions of Asoka (CII Vol. I, 1925), Major Rock Edict XIII.',
  };

  assert.equal(isPersonalitySitemapEligible(approved), true);
  assert.equal(isPersonalitySitemapEligible({ ...approved, identity_reviewed: false }), false);
  assert.equal(isPersonalitySitemapEligible({ ...approved, evidence_reviewed: false }), false);
  assert.equal(isPersonalitySitemapEligible({ ...approved, editorial_approved: false }), false);

  const entries = buildSitemapEntries({
    eras: ['mauryan-empire'],
    dynasties: ['maurya'],
    events: ['kalinga-war-and-ashoka'],
    personalities: [
      { slug: 'ashoka', ...approved },
      { slug: 'missing-identity-gate', ...approved, identity_reviewed: false },
      { slug: 'missing-evidence-gate', ...approved, evidence_reviewed: false },
      { slug: 'missing-editorial-gate', ...approved, editorial_approved: false },
      { slug: 'draft-person', ...approved, status: 'draft' },
      { slug: 'archived-person', ...approved, status: 'archived' },
      { slug: 'review-person', ...approved, needs_review: true },
      { slug: 'legendary-person', ...approved, is_historical: false },
    ],
  });

  const locs = entries.map((e) => e.loc);
  assert.ok(locs.includes('https://bharatverse.org/eras/mauryan-empire'));
  assert.ok(locs.includes('https://bharatverse.org/dynasties/maurya'));
  assert.ok(locs.includes('https://bharatverse.org/events/kalinga-war-and-ashoka'));
  assert.ok(locs.includes('https://bharatverse.org/people/ashoka'));
  assert.ok(!locs.some((u) => u.includes('missing-identity-gate')));
  assert.ok(!locs.some((u) => u.includes('missing-evidence-gate')));
  assert.ok(!locs.some((u) => u.includes('missing-editorial-gate')));
  assert.ok(!locs.some((u) => u.includes('draft-person')));
  assert.ok(!locs.some((u) => u.includes('archived-person')));
  assert.ok(!locs.some((u) => u.includes('review-person')));
  assert.ok(!locs.some((u) => u.includes('legendary-person')));
});

test('writeMigrationImmutably preserves identical migrations and refuses unsafe overwrites', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bv-mig-'));
  try {
    const migPath = path.join(tmpDir, '20260705000399_test_migration.sql');
    const first = writeMigrationImmutably(migPath, '-- initial SQL\nSELECT 1;\n');
    assert.equal(first.status, 'created');

    // Byte-identical regeneration succeeds as unchanged
    const second = writeMigrationImmutably(migPath, '-- initial SQL\nSELECT 1;\n');
    assert.equal(second.status, 'unchanged');

    // Differing content must fail instead of silently rewriting existing migration
    assert.throws(
      () => writeMigrationImmutably(migPath, '-- changed SQL\nSELECT 2;\n'),
      /Refusing to overwrite existing immutable migration/,
    );
    assert.equal(fs.readFileSync(migPath, 'utf8'), '-- initial SQL\nSELECT 1;\n');

    // With explicit emitNextTimestampOnChange, creates a new timestamped migration leaving old one untouched
    const next = writeMigrationImmutably(migPath, '-- changed SQL\nSELECT 2;\n', {
      emitNextTimestampOnChange: true,
      now: new Date('2026-12-16T10:30:00Z'),
    });
    assert.equal(next.status, 'emitted_new');
    assert.ok(path.basename(next.path).startsWith('20261216103000_'));
    assert.equal(fs.readFileSync(migPath, 'utf8'), '-- initial SQL\nSELECT 1;\n');
    assert.equal(fs.readFileSync(next.path, 'utf8'), '-- changed SQL\nSELECT 2;\n');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('hasPinpointLocator rejects generic strings and bare book titles lacking traceable locators', () => {
  assert.equal(hasPinpointLocator('Romila Thapar, Early India.'), false);
  assert.equal(hasPinpointLocator('See standard South Indian history books for overview.'), false);
  assert.equal(hasPinpointLocator('Biographical and historical record of Chandragupta Maurya.'), false);
  assert.equal(hasPinpointLocator('Romila Thapar, Early India (UC Press, 2002), Ch. 6.'), true);
  assert.equal(hasPinpointLocator('Epigraphia Indica Vol. XVIII, Copper Plate No. 4.'), true);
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
