import fs from 'node:fs';
import path, { basename, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveEffectivePublicationState } from './import-personalities-core.mjs';
import { normalizePersonalityName, slugifyHistoricalName } from './normalize.mjs';
import { validateDataset } from './validate-batches.mjs';

export function formatMigrationTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return [
    date.getUTCFullYear(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
  ].join('');
}

export function writeMigrationImmutably(targetPath, nextContent, options = {}) {
  const { emitNextTimestampOnChange = false, now = new Date() } = options;
  const dir = dirname(targetPath);
  const rawBase = basename(targetPath).replace(/^\d{14}_/, '');
  const normalizedNext = nextContent.replace(/\r\n/g, '\n');

  if (!fs.existsSync(targetPath)) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(targetPath, nextContent, 'utf8');
    return { status: 'created', path: targetPath };
  }

  // Check if the target migration or any previously emitted timestamped revision with the same suffix is already identical.
  const matchingFiles = fs
    .readdirSync(dir)
    .filter((f) => f === basename(targetPath) || f.endsWith(`_${rawBase}`))
    .sort()
    .map((f) => path.join(dir, f));

  const latestExisting = matchingFiles[matchingFiles.length - 1] ?? targetPath;
  const latestContent = fs.readFileSync(latestExisting, 'utf8').replace(/\r\n/g, '\n');
  if (latestContent === normalizedNext) {
    return { status: 'unchanged', path: latestExisting };
  }

  if (!emitNextTimestampOnChange) {
    throw new Error(
      `Refusing to overwrite existing immutable migration ${basename(latestExisting)} with modified content. Pass --emit-next to write a new timestamped additive migration instead.`,
    );
  }

  let tsNum = Number(formatMigrationTimestamp(now));
  let candidatePath = path.join(dir, `${tsNum}_${rawBase}`);
  while (fs.existsSync(candidatePath)) {
    tsNum += 1;
    candidatePath = path.join(dir, `${tsNum}_${rawBase}`);
  }
  fs.writeFileSync(candidatePath, nextContent, 'utf8');
  return { status: 'emitted_new', path: candidatePath, preservedPrevious: latestExisting };
}

export function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

export function sqlArr(arr) {
  if (!arr || arr.length === 0) return 'ARRAY[]::TEXT[]';
  return `ARRAY[${arr.map((x) => sqlStr(x)).join(',')}]::TEXT[]`;
}

export function sqlInt(val) {
  if (val === null || val === undefined || val === 0) return 'NULL';
  return String(Math.trunc(val));
}

export function sqlBool(val, def = false) {
  if (val === null || val === undefined) return def ? 'TRUE' : 'FALSE';
  return val ? 'TRUE' : 'FALSE';
}

export function buildBatchSql(records, title, isBaselineEnrichment = false, options = {}) {
  const allowPublish = options.allowPublish ?? true;
  const lines = [
    `/*`,
    `# ${title}`,
    `Generated deterministically from validated JSON personality dataset.`,
    `Records: ${records.length}`,
    `*/`,
    ``,
  ];

  const CHUNK = 50;
  for (let i = 0; i < records.length; i += CHUNK) {
    const slice = records.slice(i, i + CHUNK);
    lines.push(
      `INSERT INTO personalities (id, name, normalized_name, slug, alternate_names, search_aliases, title, role, era, legacy, historical_period, era_id, civilization, dynasty, primary_dynasty_id, occupation, categories, birth_year, death_year, birth_text, death_text, active_start_year, active_end_year, century, date_precision, birth_approximate, death_approximate, region, present_state, present_country, short_description, famous_for, biography, achievements, notable_works, confidence, is_historical, verified, identity_reviewed, evidence_reviewed, editorial_approved, needs_review, editorial_review_notes, status) VALUES`,
    );

    const tuples = slice.map((r) => {
      const norm = normalizePersonalityName(r.name);
      const slug = r.slug || slugifyHistoricalName(r.name);
      const role = r.title ?? r.occupation?.[0] ?? 'Historical Figure';
      const precision = r.date_precision ?? (r.birth_year || r.death_year ? 'year' : r.century ? 'century' : 'unknown');
      const effective = resolveEffectivePublicationState(r, allowPublish);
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
        sqlStr(r.biography ?? null),
        sqlArr(r.achievements ?? []),
        sqlArr(r.notable_works ?? []),
        sqlStr(r.confidence ?? 'debated'),
        sqlBool(r.is_historical, true),
        sqlBool(effective.verified, false),
        sqlBool(effective.identity_reviewed, false),
        sqlBool(effective.evidence_reviewed, false),
        sqlBool(effective.editorial_approved, false),
        sqlBool(effective.needs_review, false),
        sqlStr(r.identity_review_notes ?? r.editorial_review_notes ?? null),
        sqlStr(effective.status),
      ].join(', ')})`;
    });

    lines.push(tuples.join(',\n'));

    const conflictClause = isBaselineEnrichment ? 'ON CONFLICT (id)' : 'ON CONFLICT (normalized_name)';
    lines.push(`${conflictClause} DO UPDATE SET
  era_id = COALESCE(EXCLUDED.era_id, personalities.era_id),
  historical_period = COALESCE(EXCLUDED.historical_period, personalities.historical_period),
  civilization = COALESCE(EXCLUDED.civilization, personalities.civilization),
  dynasty = COALESCE(EXCLUDED.dynasty, personalities.dynasty),
  primary_dynasty_id = COALESCE(EXCLUDED.primary_dynasty_id, personalities.primary_dynasty_id),
  title = COALESCE(EXCLUDED.title, personalities.title),
  role = COALESCE(EXCLUDED.role, personalities.role),
  era = COALESCE(EXCLUDED.era, personalities.era),
  legacy = COALESCE(EXCLUDED.legacy, personalities.legacy),
  alternate_names = CASE WHEN EXCLUDED.alternate_names IS NOT NULL AND array_length(EXCLUDED.alternate_names, 1) > 0 THEN EXCLUDED.alternate_names ELSE personalities.alternate_names END,
  search_aliases = CASE WHEN EXCLUDED.search_aliases IS NOT NULL AND array_length(EXCLUDED.search_aliases, 1) > 0 THEN EXCLUDED.search_aliases ELSE personalities.search_aliases END,
  occupation = CASE WHEN EXCLUDED.occupation IS NOT NULL AND array_length(EXCLUDED.occupation, 1) > 0 THEN EXCLUDED.occupation ELSE personalities.occupation END,
  categories = CASE WHEN EXCLUDED.categories IS NOT NULL AND array_length(EXCLUDED.categories, 1) > 0 THEN EXCLUDED.categories ELSE personalities.categories END,
  region = COALESCE(EXCLUDED.region, personalities.region),
  present_state = COALESCE(EXCLUDED.present_state, personalities.present_state),
  present_country = COALESCE(EXCLUDED.present_country, personalities.present_country),
  birth_year = COALESCE(EXCLUDED.birth_year, personalities.birth_year),
  death_year = COALESCE(EXCLUDED.death_year, personalities.death_year),
  birth_text = COALESCE(EXCLUDED.birth_text, personalities.birth_text),
  death_text = COALESCE(EXCLUDED.death_text, personalities.death_text),
  active_start_year = COALESCE(EXCLUDED.active_start_year, personalities.active_start_year),
  active_end_year = COALESCE(EXCLUDED.active_end_year, personalities.active_end_year),
  century = COALESCE(EXCLUDED.century, personalities.century),
  date_precision = COALESCE(EXCLUDED.date_precision, personalities.date_precision),
  birth_approximate = EXCLUDED.birth_approximate,
  death_approximate = EXCLUDED.death_approximate,
  short_description = COALESCE(EXCLUDED.short_description, personalities.short_description),
  famous_for = COALESCE(EXCLUDED.famous_for, personalities.famous_for),
  biography = COALESCE(EXCLUDED.biography, personalities.biography),
  achievements = CASE WHEN EXCLUDED.achievements IS NOT NULL AND array_length(EXCLUDED.achievements, 1) > 0 THEN EXCLUDED.achievements ELSE personalities.achievements END,
  notable_works = CASE WHEN EXCLUDED.notable_works IS NOT NULL AND array_length(EXCLUDED.notable_works, 1) > 0 THEN EXCLUDED.notable_works ELSE personalities.notable_works END,
  confidence = COALESCE(EXCLUDED.confidence, personalities.confidence),
  is_historical = EXCLUDED.is_historical,
  verified = EXCLUDED.verified,
  identity_reviewed = EXCLUDED.identity_reviewed,
  evidence_reviewed = EXCLUDED.evidence_reviewed,
  editorial_approved = EXCLUDED.editorial_approved,
  needs_review = EXCLUDED.needs_review,
  editorial_review_notes = COALESCE(EXCLUDED.editorial_review_notes, personalities.editorial_review_notes),
  status = EXCLUDED.status,
  updated_at = now();`);
    lines.push('');
  }

  lines.push(`-- Sync personality_dynasties join table for this batch`);
  lines.push(`INSERT INTO personality_dynasties (personality_id, dynasty_id, role)`);
  lines.push(`SELECT p.id, p.primary_dynasty_id, 'member'`);
  lines.push(`FROM personalities p`);
  lines.push(`JOIN dynasties d ON d.id = p.primary_dynasty_id`);
  lines.push(`WHERE p.id IN (${records.map((r) => sqlStr(r.id)).join(', ')})`);
  lines.push(`ON CONFLICT (personality_id, dynasty_id) DO NOTHING;`);
  lines.push('');

  lines.push(`-- Upsert verifiable pinpoint source citations for every personality in this batch`);
  lines.push(`INSERT INTO evidence_sources (personality_id, entity_type, entity_id, catalog_id, evidence_type, source_title, author_or_institution, publication_info, url, description, confidence)`);
  lines.push(`SELECT p.id, 'personality', p.id, sc.id, sc.evidence_type, sc.source_title, sc.author_or_institution, sc.publication_info, sc.url, v.detail, v.conf`);
  lines.push(`FROM (VALUES`);
  lines.push(
    records
      .map(
        (r) =>
          `  (${sqlStr(r.id)}, ${sqlStr(r.source_catalog_id)}, ${sqlStr(r.citation_detail)}, ${sqlStr(r.confidence ?? 'strong')})`,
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

  lines.push(`-- Refresh generic citation descriptions if pre-existing`);
  lines.push(`UPDATE evidence_sources es SET`);
  lines.push(`  description = v.detail,`);
  lines.push(`  source_title = sc.source_title,`);
  lines.push(`  author_or_institution = sc.author_or_institution,`);
  lines.push(`  publication_info = sc.publication_info,`);
  lines.push(`  url = sc.url,`);
  lines.push(`  confidence = v.conf`);
  lines.push(`FROM (VALUES`);
  lines.push(
    records
      .map(
        (r) =>
          `  (${sqlStr(r.id)}, ${sqlStr(r.source_catalog_id)}, ${sqlStr(r.citation_detail)}, ${sqlStr(r.confidence ?? 'strong')})`,
      )
      .join(',\n'),
  );
  lines.push(`) AS v(pid, cat_id, detail, conf)`);
  lines.push(`JOIN source_catalog sc ON sc.id = v.cat_id`);
  lines.push(`WHERE es.personality_id = v.pid AND es.catalog_id = v.cat_id;`);
  lines.push('');

  lines.push(`UPDATE personalities p SET source_count = (`);
  lines.push(`  SELECT count(*)::int FROM evidence_sources es WHERE es.personality_id = p.id`);
  lines.push(`) WHERE p.id IN (${records.map((r) => sqlStr(r.id)).join(', ')});`);
  lines.push('');

  return lines.join('\n');
}

export function buildAdditiveReconciliationSql(manifest) {
  const lines = [
    `/*`,
    `# Phase C.1: Additive Identity Reconciliation & Ambiguous Homonym Review Migration`,
    `Safely reconciles confirmed duplicate historical personalities without modifying already-applied migrations:`,
    `- Snapshots every removed record in personality_archive_log`,
    `- Merges non-conflicting metadata, aliases, and redirects cleanly`,
    `- Reassigns event_personalities, personality_dynasties, personality_relationships, evidence_sources, and collections`,
    `- Archives non-person toponym p796 and flags 4 unresolved homonym pairs in personality_identity_reviews`,
    `*/`,
    ``,
    `CREATE OR REPLACE FUNCTION pg_temp.safe_reconcile_personality(`,
    `  p_keep_id text,`,
    `  p_drop_id text,`,
    `  p_reason text`,
    `) RETURNS void LANGUAGE plpgsql AS $$`,
    `DECLARE`,
    `  v_keep personalities%ROWTYPE;`,
    `  v_drop personalities%ROWTYPE;`,
    `BEGIN`,
    `  IF p_keep_id IS NULL OR p_drop_id IS NULL OR p_keep_id = p_drop_id THEN RETURN; END IF;`,
    `  SELECT * INTO v_keep FROM personalities WHERE id = p_keep_id;`,
    `  SELECT * INTO v_drop FROM personalities WHERE id = p_drop_id;`,
    `  IF v_keep.id IS NULL OR v_drop.id IS NULL THEN RETURN; END IF;`,
    ``,
    `  INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)`,
    `  VALUES (v_drop.id, v_drop.name, p_reason, to_jsonb(v_drop));`,
    ``,
    `  UPDATE personalities SET`,
    `    alternate_names = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.alternate_names, '{}') || coalesce(v_drop.alternate_names, '{}') || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),`,
    `    search_aliases = ARRAY(SELECT DISTINCT x FROM unnest(coalesce(v_keep.search_aliases, '{}') || coalesce(v_drop.search_aliases, '{}') || CASE WHEN lower(v_drop.name) <> lower(v_keep.name) THEN ARRAY[v_drop.name] ELSE '{}'::text[] END) AS x WHERE x IS NOT NULL AND btrim(x) <> ''),`,
    `    birth_year = COALESCE(v_keep.birth_year, v_drop.birth_year),`,
    `    death_year = COALESCE(v_keep.death_year, v_drop.death_year),`,
    `    active_start_year = COALESCE(v_keep.active_start_year, v_drop.active_start_year),`,
    `    active_end_year = COALESCE(v_keep.active_end_year, v_drop.active_end_year),`,
    `    primary_dynasty_id = COALESCE(v_keep.primary_dynasty_id, v_drop.primary_dynasty_id),`,
    `    dynasty = COALESCE(v_keep.dynasty, v_drop.dynasty),`,
    `    biography = COALESCE(v_keep.biography, v_drop.biography),`,
    `    short_description = COALESCE(v_keep.short_description, v_drop.short_description),`,
    `    famous_for = COALESCE(v_keep.famous_for, v_drop.famous_for),`,
    `    updated_at = now()`,
    `  WHERE id = p_keep_id;`,
    ``,
    `  INSERT INTO event_personalities (event_id, personality_id, role)`,
    `  SELECT event_id, p_keep_id, role FROM event_personalities WHERE personality_id = p_drop_id`,
    `  ON CONFLICT (event_id, personality_id) DO NOTHING;`,
    `  DELETE FROM event_personalities WHERE personality_id = p_drop_id;`,
    ``,
    `  INSERT INTO personality_dynasties (personality_id, dynasty_id, role, reign_start_year, reign_end_year)`,
    `  SELECT p_keep_id, dynasty_id, role, reign_start_year, reign_end_year FROM personality_dynasties WHERE personality_id = p_drop_id`,
    `  ON CONFLICT (personality_id, dynasty_id) DO NOTHING;`,
    `  DELETE FROM personality_dynasties WHERE personality_id = p_drop_id;`,
    ``,
    `  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)`,
    `  SELECT p_keep_id, target_id, relationship_type, notes FROM personality_relationships WHERE source_id = p_drop_id AND target_id <> p_keep_id`,
    `  ON CONFLICT (source_id, target_id, relationship_type) DO NOTHING;`,
    `  DELETE FROM personality_relationships WHERE source_id = p_drop_id;`,
    ``,
    `  INSERT INTO personality_relationships (source_id, target_id, relationship_type, notes)`,
    `  SELECT source_id, p_keep_id, relationship_type, notes FROM personality_relationships WHERE target_id = p_drop_id AND source_id <> p_keep_id`,
    `  ON CONFLICT (source_id, target_id, relationship_type) DO NOTHING;`,
    `  DELETE FROM personality_relationships WHERE target_id = p_drop_id;`,
    ``,
    `  UPDATE evidence_sources SET personality_id = p_keep_id, entity_id = CASE WHEN entity_type = 'personality' THEN p_keep_id ELSE entity_id END WHERE personality_id = p_drop_id;`,
    `  UPDATE collections SET personality_ids = array_replace(personality_ids, p_drop_id, p_keep_id) WHERE personality_ids @> ARRAY[p_drop_id]::text[];`,
    `  UPDATE personality_redirect_map SET canonical_id = p_keep_id WHERE canonical_id = p_drop_id AND old_id <> p_keep_id;`,
    ``,
    `  INSERT INTO personality_redirect_map (old_id, canonical_id, old_name, reason)`,
    `  VALUES (v_drop.id, p_keep_id, v_drop.name, p_reason)`,
    `  ON CONFLICT (old_id) DO UPDATE SET canonical_id = EXCLUDED.canonical_id, reason = EXCLUDED.reason;`,
    ``,
    `  DELETE FROM personalities WHERE id = p_drop_id;`,
    `END;`,
    `$$;`,
    ``,
  ];

  for (const m of manifest.merged) {
    lines.push(
      `SELECT pg_temp.safe_reconcile_personality(${sqlStr(m.keep_id)}, ${sqlStr(m.drop_id)}, ${sqlStr(m.evidence)});`,
    );
  }

  lines.push('', '-- Archive and remove non-person toponym p796 (Suvarnadwipa)');
  lines.push(`INSERT INTO personality_archive_log (original_id, original_name, reason, row_snapshot)`);
  lines.push(`SELECT id, name, 'non_person_toponym_entry', to_jsonb(p.*) FROM personalities p WHERE id = 'p796';`);
  lines.push(`DELETE FROM event_personalities WHERE personality_id = 'p796';`);
  lines.push(`DELETE FROM personality_dynasties WHERE personality_id = 'p796';`);
  lines.push(`DELETE FROM personality_relationships WHERE source_id = 'p796' OR target_id = 'p796';`);
  lines.push(`DELETE FROM evidence_sources WHERE personality_id = 'p796';`);
  lines.push(`DELETE FROM personalities WHERE id = 'p796';`);
  lines.push('');

  lines.push('-- Record unresolved homonymous identity-review candidates for editorial disposition');
  for (const u of manifest.unresolved_reviews) {
    lines.push(
      `INSERT INTO personality_identity_reviews (candidate_name, normalized_name, existing_personality_id, match_reason, resolution_status, notes)`,
    );
    lines.push(
      `SELECT ${sqlStr(u.name_b)}, ${sqlStr(normalizePersonalityName(u.name_b))}, p.id, 'homonymous_classical_identity_review', 'pending', ${sqlStr(`${u.id_b} (${u.name_b}) vs ${u.id_a} (${u.name_a}): ${u.reason}`)}`,
    );
    lines.push(`FROM personalities p WHERE p.id = ${sqlStr(u.id_a)}`);
    lines.push(`AND NOT EXISTS (SELECT 1 FROM personality_identity_reviews pir WHERE pir.existing_personality_id = p.id AND pir.candidate_name = ${sqlStr(u.name_b)});`);
  }

  lines.push('');
  return lines.join('\n');
}

export function buildAdditiveEnrichmentSql(catalog, allRecords) {
  const lines = [
    `/*`,
    `# Phase C.2: Additive Source Catalog Enhancement, Biographical Enrichment & Pinpoint Citations`,
    `Applies full narrative biographies, structured achievements, notable works, chronology text,`,
    `bibliographically complete source_catalog rows, and pinpoint citations without mutating prior migrations.`,
    `Records updated: ${allRecords.length}`,
    `*/`,
    ``,
    `-- ─── 1. Enrich & expand authoritative source_catalog entries ─────────────────`,
    `INSERT INTO source_catalog (id, source_title, author_or_institution, publication_info, evidence_type, url, confidence) VALUES`,
  ];

  lines.push(
    catalog
      .map(
        (c) =>
          `  (${sqlStr(c.id)}, ${sqlStr(c.source_title)}, ${sqlStr(c.author_or_institution)}, ${sqlStr(c.publication_info)}, ${sqlStr(c.evidence_type)}, ${sqlStr(c.url)}, ${sqlStr(c.confidence)})`,
      )
      .join(',\n'),
  );
  lines.push(`ON CONFLICT (id) DO UPDATE SET`);
  lines.push(`  source_title = EXCLUDED.source_title,`);
  lines.push(`  author_or_institution = EXCLUDED.author_or_institution,`);
  lines.push(`  publication_info = EXCLUDED.publication_info,`);
  lines.push(`  evidence_type = EXCLUDED.evidence_type,`);
  lines.push(`  url = EXCLUDED.url,`);
  lines.push(`  confidence = EXCLUDED.confidence;`);
  lines.push('');

  lines.push(buildBatchSql(allRecords, 'Full Dataset Enrichment & Pinpoint Citation Update', true));
  return lines.join('\n');
}

const argvPath = process.argv[1];
const isDirectCli =
  Boolean(argvPath) &&
  basename(argvPath) === 'generate-batch-migrations.mjs' &&
  import.meta.url === pathToFileURL(resolve(argvPath)).href;

if (isDirectCli) {
  const emitNext = process.argv.includes('--emit-next');
  const { errors } = validateDataset();
  if (errors.length > 0) {
    console.error('Cannot generate migrations while dataset has validation errors:', errors.slice(0, 10));
    process.exit(1);
  }

  const catalog = JSON.parse(fs.readFileSync(path.resolve('data/personalities/source-catalog.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.resolve('data/personalities/reconciliation-manifest.json'), 'utf8'));
  const baseline = JSON.parse(fs.readFileSync(path.resolve('data/personalities/baseline-enrichment.json'), 'utf8'));

  const batchDir = path.resolve('data/personalities/batches');
  const batchFiles = fs.readdirSync(batchDir).filter((f) => f.endsWith('.json')).sort();
  const batchRecords = [];
  for (const file of batchFiles) {
    batchRecords.push(...JSON.parse(fs.readFileSync(path.join(batchDir, file), 'utf8')));
  }

  const recTarget = path.resolve('supabase/migrations/20260705000301_reconcile_alias_and_fuzzy_identities.sql');
  const recSql = buildAdditiveReconciliationSql(manifest);
  const recRes = writeMigrationImmutably(recTarget, recSql, { emitNextTimestampOnChange: emitNext });

  const enrichTarget = path.resolve('supabase/migrations/20260705000302_enrich_biographies_and_pinpoint_citations.sql');
  const enrichSql = buildAdditiveEnrichmentSql(catalog, [...baseline, ...batchRecords]);
  const enrichRes = writeMigrationImmutably(enrichTarget, enrichSql, { emitNextTimestampOnChange: emitNext });

  console.log('Migration check results:', JSON.stringify({ reconciliation: recRes, enrichment: enrichRes }, null, 2));
}
