import fs from 'node:fs';
import path from 'node:path';
import { normalizePersonalityName, slugifyHistoricalName } from './normalize.mjs';
import { validateDataset } from './validate-batches.mjs';

function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sqlArr(arr) {
  if (!arr || arr.length === 0) return 'ARRAY[]::TEXT[]';
  return `ARRAY[${arr.map((x) => sqlStr(x)).join(',')}]::TEXT[]`;
}

function sqlInt(val) {
  if (val === null || val === undefined || val === 0) return 'NULL';
  return String(Math.trunc(val));
}

function sqlBool(val, def = false) {
  if (val === null || val === undefined) return def ? 'TRUE' : 'FALSE';
  return val ? 'TRUE' : 'FALSE';
}

function buildBatchSql(records, title, isBaselineEnrichment = false) {
  const lines = [
    `/*`,
    `# ${title}`,
    `Generated deterministically from validated JSON personality dataset.`,
    `Records: ${records.length}`,
    `*/`,
    ``,
  ];

  // Chunk into multi-row INSERTs of 50 for fast, clean PostgreSQL execution
  const CHUNK = 50;
  for (let i = 0; i < records.length; i += CHUNK) {
    const slice = records.slice(i, i + CHUNK);
    lines.push(
      `INSERT INTO personalities (id, name, normalized_name, slug, alternate_names, search_aliases, title, role, era, legacy, historical_period, era_id, civilization, dynasty, primary_dynasty_id, occupation, categories, birth_year, death_year, birth_text, death_text, active_start_year, active_end_year, century, date_precision, birth_approximate, death_approximate, region, present_state, present_country, short_description, famous_for, confidence, is_historical, verified, status) VALUES`,
    );

    const tuples = slice.map((r) => {
      const norm = normalizePersonalityName(r.name);
      const slug = r.slug || slugifyHistoricalName(r.name);
      const role = r.title ?? r.occupation?.[0] ?? 'Historical Figure';
      const precision = r.date_precision ?? (r.birth_year || r.death_year ? 'year' : 'century');
      return `  (${[
        sqlStr(r.id),
        sqlStr(r.name),
        sqlStr(norm),
        sqlStr(slug),
        sqlArr(r.alternate_names ?? []),
        sqlArr(r.search_aliases ?? []),
        sqlStr(r.title ?? null),
        sqlStr(role),
        sqlStr(r.historical_period),
        sqlStr(r.famous_for),
        sqlStr(r.historical_period),
        sqlStr(r.era_id),
        sqlStr(r.civilization ?? null),
        sqlStr(r.dynasty ?? null),
        sqlStr(r.primary_dynasty_id ?? null),
        sqlArr(r.occupation ?? []),
        sqlArr(r.categories ?? []),
        sqlInt(r.birth_year),
        sqlInt(r.death_year),
        sqlStr(r.birth_text ?? null),
        sqlStr(r.death_text ?? null),
        sqlInt(r.active_start_year),
        sqlInt(r.active_end_year),
        sqlStr(r.century ?? null),
        sqlStr(precision),
        sqlBool(r.birth_approximate, true),
        sqlBool(r.death_approximate, true),
        sqlStr(r.region ?? null),
        sqlStr(r.present_state ?? null),
        sqlStr(r.present_country ?? 'India'),
        sqlStr(r.short_description),
        sqlStr(r.famous_for),
        sqlStr(r.confidence ?? 'verified'),
        sqlBool(r.is_historical, true),
        sqlBool(r.verified, true),
        sqlStr(r.status ?? 'published'),
      ].join(', ')})`;
    });

    lines.push(tuples.join(',\n'));

    if (isBaselineEnrichment) {
      // Preserve rich hand-written fields if already populated (COALESCE), while filling all missing metadata
      lines.push(`ON CONFLICT (id) DO UPDATE SET
  era_id = COALESCE(personalities.era_id, EXCLUDED.era_id),
  historical_period = COALESCE(personalities.historical_period, EXCLUDED.historical_period),
  civilization = COALESCE(personalities.civilization, EXCLUDED.civilization),
  dynasty = COALESCE(personalities.dynasty, EXCLUDED.dynasty),
  primary_dynasty_id = COALESCE(personalities.primary_dynasty_id, EXCLUDED.primary_dynasty_id),
  title = COALESCE(personalities.title, EXCLUDED.title),
  role = COALESCE(personalities.role, EXCLUDED.role),
  era = COALESCE(personalities.era, EXCLUDED.era),
  legacy = COALESCE(personalities.legacy, EXCLUDED.legacy),
  occupation = CASE WHEN personalities.occupation IS NOT NULL AND array_length(personalities.occupation, 1) > 0 THEN personalities.occupation ELSE EXCLUDED.occupation END,
  categories = CASE WHEN personalities.categories IS NOT NULL AND array_length(personalities.categories, 1) > 0 THEN personalities.categories ELSE EXCLUDED.categories END,
  region = COALESCE(personalities.region, EXCLUDED.region),
  present_state = COALESCE(personalities.present_state, EXCLUDED.present_state),
  present_country = COALESCE(personalities.present_country, EXCLUDED.present_country),
  birth_year = COALESCE(personalities.birth_year, EXCLUDED.birth_year),
  death_year = COALESCE(personalities.death_year, EXCLUDED.death_year),
  birth_text = COALESCE(personalities.birth_text, EXCLUDED.birth_text),
  death_text = COALESCE(personalities.death_text, EXCLUDED.death_text),
  active_start_year = COALESCE(personalities.active_start_year, EXCLUDED.active_start_year),
  active_end_year = COALESCE(personalities.active_end_year, EXCLUDED.active_end_year),
  century = COALESCE(personalities.century, EXCLUDED.century),
  short_description = COALESCE(personalities.short_description, EXCLUDED.short_description),
  famous_for = COALESCE(personalities.famous_for, EXCLUDED.famous_for),
  confidence = COALESCE(personalities.confidence, EXCLUDED.confidence),
  is_historical = TRUE,
  verified = COALESCE(personalities.verified, EXCLUDED.verified),
  status = EXCLUDED.status,
  updated_at = now();`);
    } else {
      lines.push(`ON CONFLICT (normalized_name) DO UPDATE SET
  short_description = COALESCE(personalities.short_description, EXCLUDED.short_description),
  famous_for = COALESCE(personalities.famous_for, EXCLUDED.famous_for),
  era_id = COALESCE(personalities.era_id, EXCLUDED.era_id),
  primary_dynasty_id = COALESCE(personalities.primary_dynasty_id, EXCLUDED.primary_dynasty_id),
  historical_period = COALESCE(personalities.historical_period, EXCLUDED.historical_period),
  region = COALESCE(personalities.region, EXCLUDED.region),
  title = COALESCE(personalities.title, EXCLUDED.title),
  occupation = CASE WHEN personalities.occupation IS NOT NULL AND array_length(personalities.occupation, 1) > 0 THEN personalities.occupation ELSE EXCLUDED.occupation END,
  categories = CASE WHEN personalities.categories IS NOT NULL AND array_length(personalities.categories, 1) > 0 THEN personalities.categories ELSE EXCLUDED.categories END,
  status = EXCLUDED.status,
  updated_at = now();`);
    }
    lines.push('');
  }

  // Link primary_dynasty_id into personality_dynasties join table
  lines.push(`-- Sync personality_dynasties join table for this batch`);
  lines.push(`INSERT INTO personality_dynasties (personality_id, dynasty_id, role)`);
  lines.push(`SELECT p.id, p.primary_dynasty_id, 'member'`);
  lines.push(`FROM personalities p`);
  lines.push(`JOIN dynasties d ON d.id = p.primary_dynasty_id`);
  lines.push(`WHERE p.id IN (${records.map((r) => sqlStr(r.id)).join(', ')})`);
  lines.push(`ON CONFLICT (personality_id, dynasty_id) DO NOTHING;`);
  lines.push('');

  // Attach evidence_sources via source_catalog
  lines.push(`-- Attach verifiable source citations for every personality in this batch`);
  lines.push(`INSERT INTO evidence_sources (personality_id, entity_type, entity_id, catalog_id, evidence_type, source_title, author_or_institution, publication_info, url, description, confidence)`);
  lines.push(`SELECT p.id, 'personality', p.id, sc.id, sc.evidence_type, sc.source_title, sc.author_or_institution, sc.publication_info, sc.url, v.detail, v.conf`);
  lines.push(`FROM (VALUES`);
  lines.push(
    records
      .map(
        (r) =>
          `  (${sqlStr(r.id)}, ${sqlStr(r.source_catalog_id)}, ${sqlStr(r.citation_detail ?? `Documented in historical scholarship.`)}, ${sqlStr(r.confidence ?? 'verified')})`,
      )
      .join(',\n'),
  );
  lines.push(`) AS v(pid, cat_id, detail, conf)`);
  lines.push(`JOIN personalities p ON p.id = v.pid`);
  lines.push(`JOIN source_catalog sc ON sc.id = v.cat_id`);
  lines.push(`WHERE NOT EXISTS (`);
  lines.push(`  SELECT 1 FROM evidence_sources es WHERE es.personality_id = p.id AND es.catalog_id = sc.id`);
  lines.push(`);`);
  lines.push('');

  // Update source_count
  lines.push(`UPDATE personalities p SET source_count = (`);
  lines.push(`  SELECT count(*)::int FROM evidence_sources es WHERE es.personality_id = p.id`);
  lines.push(`) WHERE p.id IN (${records.map((r) => sqlStr(r.id)).join(', ')});`);
  lines.push('');

  return lines.join('\n');
}

const { errors } = validateDataset();
if (errors.length > 0) {
  console.error('Cannot generate migrations while dataset has validation errors:', errors.slice(0, 10));
  process.exit(1);
}

const baseline = JSON.parse(fs.readFileSync(path.resolve('data/personalities/baseline-enrichment.json'), 'utf8'));
fs.writeFileSync(
  path.resolve('supabase/migrations/20260705000101_enrich_baseline_personalities.sql'),
  buildBatchSql(baseline, 'Phase 2.0: Enrich All Surviving Baseline Historical Personalities', true),
  'utf8',
);

const batchDir = path.resolve('data/personalities/batches');
const batchFiles = fs.readdirSync(batchDir).filter((f) => f.endsWith('.json')).sort();
batchFiles.forEach((file, idx) => {
  const num = String(idx + 2).padStart(2, '0');
  const records = JSON.parse(fs.readFileSync(path.join(batchDir, file), 'utf8'));
  const outName = `202607050001${num}_${file.replace('.json', '.sql')}`;
  fs.writeFileSync(
    path.resolve('supabase/migrations', outName),
    buildBatchSql(records, `Phase 2.${idx + 1}: ${file}`, false),
    'utf8',
  );
  console.log(`Generated ${outName} (${records.length} records)`);
});
