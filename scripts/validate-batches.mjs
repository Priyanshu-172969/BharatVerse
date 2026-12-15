import fs from 'node:fs';
import path from 'node:path';
import { normalizePersonalityName, slugifyHistoricalName } from './normalize.mjs';

const VALID_ERAS = new Set([
  'era-indus',
  'era-vedic',
  'era-mahajanapadas',
  'era-mauryan',
  'era-post-mauryan',
  'era-gupta',
  'era-early-medieval',
  'era-sultanate-deccan',
  'era-mughal-maratha',
  'era-colonial-freedom',
]);

const VALID_CONFIDENCE = new Set(['verified', 'strong', 'likely', 'debated']);
const VALID_STATUS = new Set(['draft', 'published', 'archived']);
const NON_PERSON_RE = /^(raja|maharaja|nawab|nizam|sultan|rani)\s+of\s+|\b(additional|context|collective|borderline|kingdom|dynasty rulers|families)\b/i;

export function loadSourceCatalogIds() {
  const sql = fs.readFileSync(
    path.resolve('supabase/migrations/20260705000003_rls_security_hardening.sql'),
    'utf8',
  );
  const ids = new Set();
  for (const m of sql.matchAll(/\('(src-[a-z0-9-]+)'/g)) {
    ids.add(m[1]);
  }
  return ids;
}

export function validateDataset() {
  const catalogIds = loadSourceCatalogIds();
  const baselinePath = path.resolve('data/personalities/baseline-enrichment.json');
  const batchesDir = path.resolve('data/personalities/batches');

  const errors = [];
  const allRecords = [];

  if (!fs.existsSync(baselinePath)) {
    errors.push(`Missing baseline enrichment file: ${baselinePath}`);
  } else {
    const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
    for (const r of baseline) {
      allRecords.push({ ...r, _batch: 'baseline-enrichment' });
    }
  }

  if (fs.existsSync(batchesDir)) {
    const files = fs.readdirSync(batchesDir).filter((f) => f.endsWith('.json')).sort();
    for (const file of files) {
      const items = JSON.parse(fs.readFileSync(path.join(batchesDir, file), 'utf8'));
      for (const r of items) {
        allRecords.push({ ...r, _batch: file });
      }
    }
  }

  const seenIds = new Map();
  const seenNorm = new Map();
  const seenSlugs = new Map();

  const stats = {
    total: allRecords.length,
    publishedHistorical: 0,
    draft: 0,
    archived: 0,
    missingDescriptions: 0,
    missingCitations: 0,
    missingEra: 0,
    byEra: {},
    byRegion: {},
    byCategory: {},
    byConfidence: {},
    byBatch: {},
  };

  for (const r of allRecords) {
    stats.byBatch[r._batch] = (stats.byBatch[r._batch] ?? 0) + 1;

    if (!r.id || !r.name) {
      errors.push(`[${r._batch}] Record missing id or name: ${JSON.stringify(r)}`);
      continue;
    }

    if (NON_PERSON_RE.test(r.name)) {
      errors.push(`[${r._batch}] Invalid non-person label detected: ${r.id} (${r.name})`);
    }

    const norm = normalizePersonalityName(r.name);
    if (!norm) {
      errors.push(`[${r._batch}] Empty normalized_name for ${r.id} (${r.name})`);
    }
    const slug = r.slug || slugifyHistoricalName(r.name);

    if (seenIds.has(r.id)) {
      errors.push(`Duplicate ID "${r.id}" in ${r._batch} (previously in ${seenIds.get(r.id)})`);
    } else {
      seenIds.set(r.id, r._batch);
    }

    if (seenNorm.has(norm)) {
      errors.push(`Duplicate normalized_name "${norm}" (${r.id} "${r.name}" in ${r._batch} vs ${seenNorm.get(norm)})`);
    } else {
      seenNorm.set(norm, `${r.id} "${r.name}" (${r._batch})`);
    }

    if (seenSlugs.has(slug)) {
      errors.push(`Duplicate slug "${slug}" (${r.id} in ${r._batch} vs ${seenSlugs.get(slug)})`);
    } else {
      seenSlugs.set(slug, `${r.id} (${r._batch})`);
    }

    for (const yf of ['birth_year', 'death_year', 'active_start_year', 'active_end_year']) {
      if (r[yf] === 0) {
        errors.push(`[${r._batch}] Year zero forbidden in ${yf} for ${r.id} (${r.name})`);
      }
      if (r[yf] !== null && r[yf] !== undefined && typeof r[yf] !== 'number') {
        errors.push(`[${r._batch}] Non-numeric ${yf} for ${r.id}`);
      }
    }

    if (!r.era_id || !VALID_ERAS.has(r.era_id)) {
      stats.missingEra++;
      errors.push(`[${r._batch}] Invalid or missing era_id "${r.era_id}" for ${r.id} (${r.name})`);
    }

    if (!r.short_description || r.short_description.trim().length < 20) {
      stats.missingDescriptions++;
      errors.push(`[${r._batch}] Missing/short description for ${r.id} (${r.name})`);
    }

    if (!r.source_catalog_id || !catalogIds.has(r.source_catalog_id)) {
      stats.missingCitations++;
      errors.push(`[${r._batch}] Invalid or missing source_catalog_id "${r.source_catalog_id}" for ${r.id} (${r.name})`);
    }

    const conf = r.confidence ?? 'verified';
    if (!VALID_CONFIDENCE.has(conf)) {
      errors.push(`[${r._batch}] Invalid confidence "${conf}" for ${r.id}`);
    }

    const status = r.status ?? 'published';
    if (!VALID_STATUS.has(status)) {
      errors.push(`[${r._batch}] Invalid status "${status}" for ${r.id}`);
    }

    if (status === 'published' && r.is_historical !== false) {
      stats.publishedHistorical++;
    } else if (status === 'draft') {
      stats.draft++;
    } else {
      stats.archived++;
    }

    stats.byEra[r.era_id ?? 'unknown'] = (stats.byEra[r.era_id ?? 'unknown'] ?? 0) + 1;
    stats.byRegion[r.region ?? 'Unspecified'] = (stats.byRegion[r.region ?? 'Unspecified'] ?? 0) + 1;
    const cat = r.categories?.[0] ?? 'Other';
    stats.byCategory[cat] = (stats.byCategory[cat] ?? 0) + 1;
    stats.byConfidence[conf] = (stats.byConfidence[conf] ?? 0) + 1;
  }

  if (stats.publishedHistorical < 3000) {
    errors.push(`Published unique historical personality count is ${stats.publishedHistorical}, below required 3,000 minimum.`);
  }

  return { stats, errors, uniqueCount: seenNorm.size };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('validate-batches.mjs')) {
  const { stats, errors, uniqueCount } = validateDataset();
  console.log('=== BharatVerse Personality Dataset Validation Report ===');
  console.log(JSON.stringify({ ...stats, uniqueNormalizedNames: uniqueCount, errorCount: errors.length }, null, 2));
  if (errors.length > 0) {
    console.error('\nValidation errors (first 30):');
    for (const err of errors.slice(0, 30)) {
      console.error(' -', err);
    }
    process.exit(1);
  }
  console.log('\nPASS: All batches validated with 0 errors and >= 3,000 unique historical personalities.');
}
