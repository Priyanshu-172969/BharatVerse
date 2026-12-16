#!/usr/bin/env node
/**
 * Build-time repository-seeded sitemap generator for BharatVerse.
 * Reads version-controlled JSON personality datasets and SQL seed migrations
 * (does not query the live Supabase database at build time) and enforces full
 * editorial publication approval gates before emitting URLs.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isEligibleForPublicPublication } from './import-personalities-core.mjs';
import { slugifyHistoricalName } from './normalize.mjs';

export function isPersonalitySitemapEligible(person) {
  return isEligibleForPublicPublication(person);
}

const SITE_ORIGIN = 'https://bharatverse.org';

const STATIC_ROUTES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/timeline', changefreq: 'weekly', priority: '0.9' },
  { path: '/people', changefreq: 'weekly', priority: '0.9' },
  { path: '/dynasties', changefreq: 'monthly', priority: '0.8' },
  { path: '/eras', changefreq: 'monthly', priority: '0.8' },
  { path: '/places', changefreq: 'monthly', priority: '0.8' },
  { path: '/collections', changefreq: 'monthly', priority: '0.8' },
  { path: '/explore', changefreq: 'weekly', priority: '0.8' },
];

export function cleanCanonicalLoc(pathname, origin = SITE_ORIGIN) {
  const withoutQuery = String(pathname || '/').split('?')[0].split('#')[0].trim();
  const normalizedPath = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  const cleanPath = normalizedPath.length > 1 ? normalizedPath.replace(/\/+$/, '') : '/';
  return `${origin.replace(/\/+$/, '')}${cleanPath}`;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function extractSeededSlugs(rootDir = process.cwd()) {
  const migrationsDir = join(rootDir, 'supabase', 'migrations');
  const erasFile = readFileSync(
    join(migrationsDir, '20260704000003_seed_eras_civilizations_events_places.sql'),
    'utf8',
  );
  const dynastiesFile = readFileSync(
    join(migrationsDir, '20260702150713_20260702_insert_unique_dynasties.sql'),
    'utf8',
  );
  const reconcileFile = readFileSync(
    join(migrationsDir, '20260704000002_reconcile_duplicates_and_invalid_records.sql'),
    'utf8',
  );
  const collectionsFile = readFileSync(
    join(migrationsDir, '20260705000201_enrich_collections_and_relationships.sql'),
    'utf8',
  );

  const eraSlugs = [];
  for (const match of erasFile.matchAll(/\('era-[a-z0-9-]+',\s*'([a-z0-9-]+)'/g)) {
    eraSlugs.push(match[1]);
  }

  const deletedDynastyIds = new Set();
  const deleteBlock = reconcileFile.match(/DELETE FROM dynasties WHERE id IN\s*\(([\s\S]*?)\);/i);
  if (deleteBlock) {
    for (const match of deleteBlock[1].matchAll(/'([a-z0-9-]+)'/g)) {
      deletedDynastyIds.add(match[1]);
    }
  }

  const dynastySlugs = [];
  for (const match of dynastiesFile.matchAll(/^\s*\('([a-z0-9-]+)',\s*'[^']+'/gm)) {
    const slug = match[1];
    if (!deletedDynastyIds.has(slug)) {
      dynastySlugs.push(slug);
    }
  }

  // Extract seeded events that are explicitly marked 'published'
  const eventSlugs = [];
  for (const match of erasFile.matchAll(
    /'e\d+',\s*'([a-z0-9-]+)',[\s\S]*?,\s*(?:true|false),\s*'(published|draft|archived)',/g,
  )) {
    if (match[2] === 'published') {
      eventSlugs.push(match[1]);
    }
  }

  const collectionSlugs = new Set();
  for (const match of erasFile.matchAll(/SET slug = '([a-z0-9-]+)'/g)) {
    collectionSlugs.add(match[1]);
  }
  for (const match of erasFile.matchAll(
    /\('([a-z0-9-]+)',\s*'[^']+',[\s\S]*?,\s*(?:true|false),\s*'published'\)/g,
  )) {
    collectionSlugs.add(match[1]);
  }
  for (const match of collectionsFile.matchAll(/SET slug = '([a-z0-9-]+)'/g)) {
    collectionSlugs.add(match[1]);
  }
  for (const match of collectionsFile.matchAll(
    /\('([a-z0-9-]+)',\s*'[^']+',[\s\S]*?'published'/g,
  )) {
    collectionSlugs.add(match[1]);
  }

  return {
    eras: [...new Set(eraSlugs)].sort(),
    dynasties: [...new Set(dynastySlugs)].sort(),
    events: [...new Set(eventSlugs)].sort(),
    collections: [...collectionSlugs].sort(),
  };
}

export function loadPublishedPersonalities(rootDir = process.cwd()) {
  const dataDir = join(rootDir, 'data', 'personalities');
  const baseline = JSON.parse(readFileSync(join(dataDir, 'baseline-enrichment.json'), 'utf8'));
  const batchesDir = join(dataDir, 'batches');
  const batchFiles = readdirSync(batchesDir)
    .filter((file) => file.endsWith('.json'))
    .sort();

  const records = [...baseline];
  for (const file of batchFiles) {
    const rows = JSON.parse(readFileSync(join(batchesDir, file), 'utf8'));
    records.push(...rows);
  }

  const seenSlugs = new Set();
  const resolved = [];
  for (const record of records) {
    if (!record) continue;
    let slug =
      typeof record.slug === 'string' && record.slug.trim().length > 0
        ? record.slug.trim()
        : slugifyHistoricalName(record.name);
    if (!slug) continue;
    if (seenSlugs.has(slug) && record.id) {
      slug = `${slug}-${record.id}`;
    }
    seenSlugs.add(slug);

    if (isPersonalitySitemapEligible(record)) {
      resolved.push({ ...record, slug });
    }
  }
  return resolved;
}

export function buildSitemapEntries({
  origin = SITE_ORIGIN,
  staticRoutes = STATIC_ROUTES,
  eras = [],
  dynasties = [],
  events = [],
  collections = [],
  personalities = [],
} = {}) {
  const seen = new Set();
  const entries = [];

  function pushEntry(path, changefreq, priority) {
    const loc = cleanCanonicalLoc(path, origin);
    if (seen.has(loc)) return;
    seen.add(loc);
    entries.push({ loc, changefreq, priority });
  }

  for (const item of staticRoutes) {
    pushEntry(item.path, item.changefreq, item.priority);
  }

  for (const slug of eras) {
    if (!slug) continue;
    pushEntry(`/eras/${slug}`, 'monthly', '0.7');
  }

  for (const slug of dynasties) {
    if (!slug) continue;
    pushEntry(`/dynasties/${slug}`, 'monthly', '0.7');
  }

  for (const slug of events) {
    if (!slug) continue;
    pushEntry(`/events/${slug}`, 'monthly', '0.8');
  }

  for (const slug of collections) {
    if (!slug) continue;
    pushEntry(`/collections/${slug}`, 'monthly', '0.6');
  }

  const publishedPeople = personalities
    .filter(
      (person) =>
        isPersonalitySitemapEligible(person) &&
        typeof person.slug === 'string' &&
        person.slug.trim().length > 0,
    )
    .map((person) => person.slug.trim())
    .sort();

  for (const slug of publishedPeople) {
    pushEntry(`/people/${slug}`, 'monthly', '0.7');
  }

  return entries;
}

export function renderSitemapXml(entries) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (entry.changefreq) {
      lines.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
    }
    if (entry.priority) {
      lines.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  lines.push('');
  return lines.join('\n');
}

function main() {
  const rootDir = resolve(process.cwd());
  const seeded = extractSeededSlugs(rootDir);
  const personalities = loadPublishedPersonalities(rootDir);
  const entries = buildSitemapEntries({
    eras: seeded.eras,
    dynasties: seeded.dynasties,
    events: seeded.events,
    collections: seeded.collections,
    personalities,
  });

  const outPath = join(rootDir, 'public', 'sitemap.xml');
  const xml = renderSitemapXml(entries);
  writeFileSync(outPath, xml, 'utf8');

  console.log(
    JSON.stringify(
      {
        sitemapPath: 'public/sitemap.xml',
        totalUrls: entries.length,
        staticRoutes: STATIC_ROUTES.length,
        publishedEras: seeded.eras.length,
        publishedDynasties: seeded.dynasties.length,
        publishedEvents: seeded.events.length,
        publishedCollections: seeded.collections.length,
        publishedPersonalities: personalities.length,
      },
      null,
      2,
    ),
  );
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  basename(process.argv[1]).startsWith('generate-sitemap') &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isEntrypoint) {
  main();
}
