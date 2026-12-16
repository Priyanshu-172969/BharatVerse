import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildBatchSql, writeMigrationImmutably } from '../scripts/generate-batch-migrations.mjs';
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
    source_catalog_id: 'src-thapar-early-india',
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
    id: 'p2',
    name: 'Ashoka Maurya',
    era_id: 'era-mauryan',
    source_catalog_id: 'src-thapar-early-india',
    status: 'published',
    is_historical: true,
    needs_review: false,
    identity_reviewed: true,
    evidence_reviewed: true,
    editorial_approved: true,
    famous_for: 'Promulgated imperial rock and pillar edicts across South Asia.',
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

test('buildBatchSql enforces unified publication gates across all 9 publication cases in INSERT and ON CONFLICT SQL', () => {
  const validBase = {
    id: 'sql-test-1',
    name: 'Test Historical Figure',
    slug: 'test-historical-figure',
    historical_period: 'Mauryan Period',
    era_id: 'era-mauryan',
    source_catalog_id: 'src-thapar-early-india',
    short_description: 'Documented Mauryan administrator recorded in royal pillar inscriptions.',
    famous_for: 'Oversaw provincial irrigation and rock edict dissemination.',
    biography:
      'Appointed to govern western provinces during the third century BCE, this administrator oversaw canal maintenance and supervised public inscribing of Mauryan edicts.',
    citation_detail: 'Romila Thapar, Early India (UC Press, 2002), Ch. 6, pp. 180-184.',
    confidence: 'verified',
    is_historical: true,
    identity_reviewed: true,
    evidence_reviewed: true,
    editorial_approved: true,
    needs_review: false,
    status: 'published',
  };

  function sqlFor(override) {
    return buildBatchSql([{ ...validBase, ...override }], 'Test SQL Case', false);
  }

  // Case 1: Fully approved published record -> status='published', verified=TRUE, needs_review=FALSE
  const sql1 = sqlFor({});
  assert.match(sql1, /TRUE, TRUE, TRUE, TRUE, FALSE, NULL, 'published'\)/);
  assert.match(sql1, /identity_reviewed = EXCLUDED\.identity_reviewed/);
  assert.match(sql1, /evidence_reviewed = EXCLUDED\.evidence_reviewed/);
  assert.match(sql1, /editorial_approved = EXCLUDED\.editorial_approved/);
  assert.match(sql1, /status = EXCLUDED\.status/);

  // Case 2: Published missing identity approval -> status='draft', verified=FALSE, needs_review=TRUE
  assert.match(sqlFor({ identity_reviewed: false }), /FALSE, FALSE, TRUE, TRUE, TRUE, NULL, 'draft'\)/);

  // Case 3: Published missing evidence approval -> status='draft', verified=FALSE, needs_review=TRUE
  assert.match(sqlFor({ evidence_reviewed: false }), /FALSE, TRUE, FALSE, TRUE, TRUE, NULL, 'draft'\)/);

  // Case 4: Published missing editorial approval -> status='draft', verified=FALSE, needs_review=TRUE
  assert.match(sqlFor({ editorial_approved: false }), /FALSE, TRUE, TRUE, FALSE, TRUE, NULL, 'draft'\)/);

  // Case 5: Published with needs_review=true -> status='draft', verified=FALSE, needs_review=TRUE
  assert.match(sqlFor({ needs_review: true }), /FALSE, TRUE, TRUE, TRUE, TRUE, NULL, 'draft'\)/);

  // Case 6: Published with inadequate locator -> status='draft', verified=FALSE, needs_review=TRUE
  assert.match(sqlFor({ citation_detail: 'Romila Thapar, Early India.' }), /FALSE, TRUE, TRUE, TRUE, TRUE, NULL, 'draft'\)/);

  // Case 7: Published with inadequate biography -> status='draft', verified=FALSE, needs_review=TRUE
  assert.match(sqlFor({ biography: 'Short bio.' }), /FALSE, TRUE, TRUE, TRUE, TRUE, NULL, 'draft'\)/);

  // Case 8: Explicit archived record -> preserves status='archived', verified=FALSE
  assert.match(sqlFor({ status: 'archived', is_historical: false }), /FALSE, TRUE, TRUE, TRUE, FALSE, NULL, 'archived'\)/);

  // Case 9: Ordinary draft record -> remains status='draft', verified=FALSE (even with reviews complete)
  assert.match(sqlFor({ status: 'draft' }), /FALSE, TRUE, TRUE, TRUE, FALSE, NULL, 'draft'\)/);
});

test('hasPinpointLocator rejects false positives and accepts valid locator systems across source types', () => {
  // 7 required negative cases
  assert.equal(hasPinpointLocator('Romila Thapar, Early India.'), false); // Bare book title
  assert.equal(hasPinpointLocator('Discussed in a chapter on Mauryan provincial governance.'), false); // Word 'chapter' without number
  assert.equal(hasPinpointLocator('Romila Thapar, Early India (Penguin Books, 2002).'), false); // Year without meaningful locator
  assert.equal(hasPinpointLocator('National Archives of India government record file.'), false); // Generic archive without item identifier
  assert.equal(hasPinpointLocator('Recorded in a copper plate inscription from the Deccan.'), false); // Unidentifiable inscription
  assert.equal(hasPinpointLocator('Documented in Epigraphia Indica corpus reference.'), false); // Generic source description
  assert.equal(hasPinpointLocator('Romila Thapar, Early India, p. TBD.'), false); // Malformed/placeholder locator
  assert.equal(hasPinpointLocator('ASI Report, Vol. XX?, Inscription #TBD.'), false);
  assert.equal(hasPinpointLocator('Madras Gazette, Ch. 0, pp. 0-0.'), false);

  // 6 positive cases across books, inscriptions, manuscripts, archives, catalogues, primary texts
  assert.equal(hasPinpointLocator('Romila Thapar, Early India (UC Press, 2002), Ch. 6, pp. 175-182.'), true);
  assert.equal(hasPinpointLocator('Epigraphia Indica Vol. XVIII, Gwalior Prashasti of Bhoja.'), true);
  assert.equal(hasPinpointLocator('Asiatic Society Manuscript MS. Or. 1423, Folio 12r.'), true);
  assert.equal(hasPinpointLocator('National Archives of India, Home Political Series 18/1930, File No. 4.'), true);
  assert.equal(hasPinpointLocator('Dictionary of National Biography (IHS Calcutta, Vol. II, p. 114).'), true);
  assert.equal(hasPinpointLocator("Dignaga, Pramanasamuccaya, Ch. 1 (trans. Masaaki Hattori, 1968)."), true);
});

test('public SEO assets, audit SQL, and RLS verification scripts satisfy remediation checks', () => {
  assert.ok(fs.existsSync(path.resolve('public/og-image.png')), 'public/og-image.png must exist');
  const sitemapXml = fs.readFileSync(path.resolve('public/sitemap.xml'), 'utf8');
  assert.ok(sitemapXml.includes('<urlset'), 'public/sitemap.xml must be valid XML urlset');
  assert.ok((sitemapXml.match(/<loc>/g) ?? []).length > 3400, 'Sitemap must include full published archive URLs');

  const auditSql = fs.readFileSync(path.resolve('supabase/audit_database.sql'), 'utf8');
  assert.ok(auditSql.includes('published_evidence_qualified_rows'));
  assert.ok(auditSql.includes('published_failing_identity_approval'));
  assert.ok(auditSql.includes('published_failing_evidence_approval'));
  assert.ok(auditSql.includes('published_failing_editorial_approval'));
  assert.ok(auditSql.includes('published_failing_locator'));
  assert.ok(auditSql.includes('self_referential_relationships'));

  const rlsSql = fs.readFileSync(path.resolve('supabase/verify_rls_and_reconciliation.sql'), 'utf8');
  assert.ok(rlsSql.includes('SET LOCAL ROLE anon'));
  assert.ok(rlsSql.includes('SET LOCAL ROLE authenticated'));
  assert.ok(rlsSql.includes('safe_reconcile_personality'));
});
