import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { normalizePersonalityName, slugifyHistoricalName } from './normalize.mjs';
import { isPinpointCitation, isSufficientBiography, validateDataset } from './validate-batches.mjs';

function loadBatchRecords(batchArg) {
  const records = [];
  if (!batchArg || batchArg === 'baseline') {
    const baseline = JSON.parse(
      fs.readFileSync(path.resolve('data/personalities/baseline-enrichment.json'), 'utf8'),
    );
    records.push(...baseline.map((r) => ({ ...r, _sourceFile: 'baseline-enrichment.json' })));
  }

  const batchDir = path.resolve('data/personalities/batches');
  const files = fs.readdirSync(batchDir).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    if (batchArg && batchArg !== 'all' && !file.includes(batchArg)) continue;
    const items = JSON.parse(fs.readFileSync(path.join(batchDir, file), 'utf8'));
    records.push(...items.map((r) => ({ ...r, _sourceFile: file })));
  }
  return records;
}

export function buildImportRow(r, publish) {
  const norm = normalizePersonalityName(r.name);
  const slug = r.slug || slugifyHistoricalName(r.name);
  // Enforce editorial qualification gate: --publish only publishes editorially approved historical entries
  const isApprovedForPublic =
    publish &&
    r.status === 'published' &&
    r.is_historical !== false &&
    r.editorial_approved === true &&
    r.evidence_reviewed === true &&
    r.identity_reviewed === true &&
    !r.needs_review &&
    isSufficientBiography(r) &&
    isPinpointCitation(r.citation_detail);

  const resolvedStatus = r.status === 'archived' ? 'archived' : isApprovedForPublic ? 'published' : 'draft';

  return {
    id: r.id,
    name: r.name,
    normalized_name: norm,
    slug,
    alternate_names: r.alternate_names ?? [],
    search_aliases: r.search_aliases ?? [],
    title: r.title ?? null,
    role: r.title ?? r.occupation?.[0] ?? 'Historical Figure',
    era: r.historical_period,
    legacy: r.famous_for,
    historical_period: r.historical_period,
    era_id: r.era_id,
    civilization: r.civilization ?? null,
    dynasty: r.dynasty ?? null,
    primary_dynasty_id: r.primary_dynasty_id ?? null,
    occupation: r.occupation ?? [],
    categories: r.categories ?? [],
    birth_year: r.birth_year === 0 ? null : r.birth_year ?? null,
    death_year: r.death_year === 0 ? null : r.death_year ?? null,
    birth_text: r.birth_text ?? null,
    death_text: r.death_text ?? null,
    active_start_year: r.active_start_year === 0 ? null : r.active_start_year ?? null,
    active_end_year: r.active_end_year === 0 ? null : r.active_end_year ?? null,
    century: r.century ?? null,
    date_precision: r.date_precision ?? (r.birth_year || r.death_year ? 'year' : r.century ? 'century' : 'unknown'),
    birth_approximate: r.birth_approximate ?? true,
    death_approximate: r.death_approximate ?? true,
    region: r.region ?? null,
    present_state: r.present_state ?? null,
    present_country: r.present_country ?? 'India',
    short_description: r.short_description,
    famous_for: r.famous_for,
    biography: r.biography ?? null,
    achievements: r.achievements ?? [],
    notable_works: r.notable_works ?? [],
    confidence: r.confidence ?? 'debated',
    is_historical: r.is_historical ?? true,
    verified: Boolean(isApprovedForPublic && (r.confidence === 'verified' || r.confidence === 'strong')),
    needs_review: Boolean(r.needs_review),
    editorial_review_notes: r.identity_review_notes ?? r.editorial_review_notes ?? null,
    status: resolvedStatus,
  };
}

export async function runDatabaseDryRunDiff(supabase, records) {
  const existing = [];
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .from('personalities')
      .select('id, name, normalized_name, slug, status')
      .order('id')
      .range(from, from + pageSize - 1);
    if (error) {
      throw new Error(`Dry-run DB comparison failed querying personalities: ${error.message}`);
    }
    if (!data || data.length === 0) break;
    existing.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  const byNorm = new Map(existing.map((e) => [e.normalized_name ?? normalizePersonalityName(e.name), e]));
  const byId = new Map(existing.map((e) => [e.id, e]));

  let wouldInsert = 0;
  let wouldUpdate = 0;
  const canonicalIdRemaps = [];

  for (const r of records) {
    const norm = normalizePersonalityName(r.name);
    const hitById = byId.get(r.id);
    const hitByNorm = byNorm.get(norm);
    if (hitByNorm && hitByNorm.id !== r.id) {
      canonicalIdRemaps.push({ candidateId: r.id, canonicalDbId: hitByNorm.id, name: r.name });
      wouldUpdate++;
    } else if (hitById || hitByNorm) {
      wouldUpdate++;
    } else {
      wouldInsert++;
    }
  }

  return {
    existingDbRows: existing.length,
    wouldInsert,
    wouldUpdate,
    canonicalIdRemapCount: canonicalIdRemaps.length,
    sampleRemaps: canonicalIdRemaps.slice(0, 10),
  };
}

export async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const publish = args.includes('--publish');
  const batchIdx = args.indexOf('--batch');
  const batchArg = batchIdx !== -1 ? args[batchIdx + 1] : null;

  const { stats, errors } = validateDataset();
  if (errors.length > 0) {
    console.error('Import aborted: dataset validation failed:');
    for (const err of errors.slice(0, 20)) console.error(' -', err);
    process.exit(1);
  }

  const records = loadBatchRecords(batchArg);
  const preparedRows = records.map((r) => buildImportRow(r, publish));
  const draftCount = preparedRows.filter((r) => r.status === 'draft').length;
  const publishedCount = preparedRows.filter((r) => r.status === 'published').length;
  const archivedCount = preparedRows.filter((r) => r.status === 'archived').length;

  console.log(
    `[Import] Prepared ${preparedRows.length} records (published: ${publishedCount}, draft: ${draftCount}, archived: ${archivedCount}; publishedEvidenceQualified total: ${stats.gates.publishedEvidenceQualified}).`,
  );

  // Never permit VITE_ prefixed service role keys in client or import code
  if (process.env.VITE_SUPABASE_SERVICE_ROLE_KEY) {
    console.error('SECURITY VIOLATION: VITE_SUPABASE_SERVICE_ROLE_KEY must never be defined (vite exposes VITE_* to browser bundles).');
    process.exit(1);
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (dryRun) {
    if (supabaseUrl && serviceKey) {
      const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
      const dbDiff = await runDatabaseDryRunDiff(supabase, records);
      console.log('[DRY RUN + DB DIFF]', JSON.stringify(dbDiff, null, 2));
    } else {
      console.log('[DRY RUN] Local validation passed. Live database comparison skipped (set SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY for DB-aware diff).');
    }
    return;
  }

  if (!supabaseUrl || !serviceKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in local environment.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // 1. Load source_catalog ONCE with explicit error check
  const { data: catalogRows, error: catalogErr } = await supabase
    .from('source_catalog')
    .select('id,source_title,author_or_institution,publication_info,evidence_type,url,confidence');

  if (catalogErr) {
    console.error(`Failed to load source_catalog: ${catalogErr.message}`);
    process.exit(1);
  }

  const catalogMap = new Map((catalogRows ?? []).map((c) => [c.id, c]));
  const missingCatalogIds = [...new Set(records.map((r) => r.source_catalog_id).filter((id) => !catalogMap.has(id)))];
  if (missingCatalogIds.length > 0) {
    console.error(`Missing required source_catalog entries in DB: ${missingCatalogIds.join(', ')}. Apply latest migrations first.`);
    process.exit(1);
  }

  const CHUNK = 100;
  const summary = {
    totalPrepared: preparedRows.length,
    succeededPersonalities: 0,
    failedPersonalities: [],
    citationsInsertedOrUpdated: 0,
    failedCitations: [],
    canonicalRemaps: [],
  };

  for (let i = 0; i < records.length; i += CHUNK) {
    const rawSlice = records.slice(i, i + CHUNK);
    const rowSlice = preparedRows.slice(i, i + CHUNK);

    // 2. Upsert personalities and return canonical DB IDs
    const { data: upsertedRows, error: upsertErr } = await supabase
      .from('personalities')
      .upsert(rowSlice, { onConflict: 'normalized_name' })
      .select('id, normalized_name, slug');

    if (upsertErr) {
      for (const r of rowSlice) {
        summary.failedPersonalities.push({ id: r.id, name: r.name, error: upsertErr.message });
      }
      console.error(`Chunk ${i}-${i + CHUNK} upsert failed: ${upsertErr.message}`);
      continue;
    }

    const normToDbRow = new Map((upsertedRows ?? []).map((row) => [row.normalized_name, row]));
    summary.succeededPersonalities += upsertedRows?.length ?? 0;

    // 3. Link evidence using ACTUAL canonical DB IDs and verify every result
    for (const r of rawSlice) {
      const norm = normalizePersonalityName(r.name);
      const dbRow = normToDbRow.get(norm);
      if (!dbRow) {
        summary.failedPersonalities.push({ id: r.id, name: r.name, error: 'Missing returned canonical row after upsert' });
        continue;
      }
      const canonicalId = dbRow.id;
      if (canonicalId !== r.id) {
        summary.canonicalRemaps.push({ candidateId: r.id, canonicalDbId: canonicalId, name: r.name });
      }

      const cat = catalogMap.get(r.source_catalog_id);
      if (!cat) {
        summary.failedCitations.push({ personalityId: canonicalId, catalogId: r.source_catalog_id, error: 'Missing catalog entry' });
        continue;
      }

      const { data: existingEv, error: selErr } = await supabase
        .from('evidence_sources')
        .select('id')
        .eq('personality_id', canonicalId)
        .eq('catalog_id', cat.id)
        .maybeSingle();

      if (selErr) {
        summary.failedCitations.push({ personalityId: canonicalId, catalogId: cat.id, error: selErr.message });
        continue;
      }

      const description = r.citation_detail;
      if (existingEv) {
        const { error: updErr } = await supabase
          .from('evidence_sources')
          .update({ description, confidence: r.confidence ?? cat.confidence })
          .eq('id', existingEv.id);
        if (updErr) {
          summary.failedCitations.push({ personalityId: canonicalId, catalogId: cat.id, error: updErr.message });
        } else {
          summary.citationsInsertedOrUpdated++;
        }
      } else {
        const { error: insErr } = await supabase.from('evidence_sources').insert({
          personality_id: canonicalId,
          entity_type: 'personality',
          entity_id: canonicalId,
          catalog_id: cat.id,
          evidence_type: cat.evidence_type,
          source_title: cat.source_title,
          author_or_institution: cat.author_or_institution,
          publication_info: cat.publication_info,
          url: cat.url,
          description,
          confidence: r.confidence ?? cat.confidence,
        });
        if (insErr) {
          summary.failedCitations.push({ personalityId: canonicalId, catalogId: cat.id, error: insErr.message });
        } else {
          summary.citationsInsertedOrUpdated++;
        }
      }
    }
  }

  console.log('[Import Audit Summary]', JSON.stringify({
    totalPrepared: summary.totalPrepared,
    succeededPersonalities: summary.succeededPersonalities,
    failedPersonalityCount: summary.failedPersonalities.length,
    citationsInsertedOrUpdated: summary.citationsInsertedOrUpdated,
    failedCitationCount: summary.failedCitations.length,
    canonicalRemapCount: summary.canonicalRemaps.length,
    failedPersonalitiesSample: summary.failedPersonalities.slice(0, 10),
    failedCitationsSample: summary.failedCitations.slice(0, 10),
  }, null, 2));

  if (summary.failedPersonalities.length > 0 || summary.failedCitations.length > 0) {
    console.error('Import completed WITH ERRORS. See failedPersonalities / failedCitations above.');
    process.exit(1);
  }
}

if (
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
    process.argv[1].endsWith('import-personalities.mjs'))
) {
  await main();
}
