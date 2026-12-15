import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { normalizePersonalityName, slugifyHistoricalName } from './normalize.mjs';

function loadEnv() {
  const envPath = path.resolve('.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const publish = args.includes('--publish');
const batchFlagIdx = args.indexOf('--batch');
const targetBatch = batchFlagIdx !== -1 ? args[batchFlagIdx + 1] : null;

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!dryRun && (!supabaseUrl || !serviceRoleKey)) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them in .env (never prefix service_role with VITE_) or pass --dry-run.',
  );
  process.exit(1);
}

const filesToImport = [];
if (targetBatch) {
  filesToImport.push(path.resolve(targetBatch));
} else {
  filesToImport.push(path.resolve('data/personalities/baseline-enrichment.json'));
  const batchDir = path.resolve('data/personalities/batches');
  if (fs.existsSync(batchDir)) {
    for (const f of fs.readdirSync(batchDir).filter((x) => x.endsWith('.json')).sort()) {
      filesToImport.push(path.join(batchDir, f));
    }
  }
}

const records = [];
for (const filePath of filesToImport) {
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  for (const r of parsed) records.push(r);
}

console.log(`Loaded ${records.length} candidate records from ${filesToImport.length} file(s).`);
console.log(`Mode: ${dryRun ? 'DRY RUN (no database writes)' : publish ? 'LIVE IMPORT + PUBLISH' : 'LIVE IMPORT (draft until --publish)'}`);

if (dryRun) {
  const normSet = new Set();
  let dupes = 0;
  for (const r of records) {
    const n = normalizePersonalityName(r.name);
    if (normSet.has(n)) dupes++;
    normSet.add(n);
  }
  console.log(`Unique normalized names: ${normSet.size}, duplicates detected: ${dupes}`);
  process.exit(dupes > 0 ? 1 : 0);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CHUNK_SIZE = 100;
let upserted = 0;
let citationsInserted = 0;

for (let i = 0; i < records.length; i += CHUNK_SIZE) {
  const chunk = records.slice(i, i + CHUNK_SIZE);
  const rows = chunk.map((r) => ({
    id: r.id,
    name: r.name,
    normalized_name: normalizePersonalityName(r.name),
    slug: r.slug || slugifyHistoricalName(r.name),
    alternate_names: r.alternate_names ?? [],
    search_aliases: r.search_aliases ?? [],
    title: r.title ?? null,
    role: r.title ?? r.occupation?.[0] ?? null,
    era: r.historical_period ?? null,
    legacy: r.famous_for ?? null,
    historical_period: r.historical_period,
    era_id: r.era_id,
    civilization: r.civilization ?? null,
    dynasty: r.dynasty ?? null,
    primary_dynasty_id: r.primary_dynasty_id ?? null,
    occupation: r.occupation ?? [],
    categories: r.categories ?? [],
    birth_year: r.birth_year === 0 ? null : (r.birth_year ?? null),
    death_year: r.death_year === 0 ? null : (r.death_year ?? null),
    birth_text: r.birth_text ?? null,
    death_text: r.death_text ?? null,
    active_start_year: r.active_start_year === 0 ? null : (r.active_start_year ?? null),
    active_end_year: r.active_end_year === 0 ? null : (r.active_end_year ?? null),
    century: r.century ?? null,
    date_precision: r.date_precision ?? (r.birth_year || r.death_year ? 'year' : 'century'),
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
    confidence: r.confidence ?? 'verified',
    is_historical: r.is_historical ?? true,
    verified: r.verified ?? true,
    status: publish ? (r.status ?? 'published') : 'draft',
  }));

  const { error } = await supabase
    .from('personalities')
    .upsert(rows, { onConflict: 'normalized_name' });

  if (error) {
    console.error(`Upsert failed at chunk ${i}:`, error.message);
    process.exit(1);
  }
  upserted += rows.length;

  // Idempotently attach evidence_sources via catalog_id
  const { data: catalogRows } = await supabase
    .from('source_catalog')
    .select('id,source_title,author_or_institution,publication_info,evidence_type,url,confidence');

  const catalogById = new Map((catalogRows ?? []).map((c) => [c.id, c]));

  for (const r of chunk) {
    const cat = catalogById.get(r.source_catalog_id);
    if (!cat) continue;
    const { data: existing } = await supabase
      .from('evidence_sources')
      .select('id')
      .eq('personality_id', r.id)
      .eq('catalog_id', cat.id)
      .maybeSingle();
    if (!existing) {
      const { error: evErr } = await supabase.from('evidence_sources').insert({
        personality_id: r.id,
        entity_type: 'personality',
        entity_id: r.id,
        catalog_id: cat.id,
        evidence_type: cat.evidence_type,
        source_title: cat.source_title,
        author_or_institution: cat.author_or_institution,
        publication_info: cat.publication_info,
        url: cat.url,
        description: r.citation_detail ?? `Biographical and chronological entry documented in ${cat.source_title}.`,
        confidence: r.confidence ?? cat.confidence,
      });
      if (!evErr) citationsInserted++;
    }
  }
}

console.log(`Import complete. Upserted personalities: ${upserted}, new citations inserted: ${citationsInserted}.`);
