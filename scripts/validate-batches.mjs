import fs from 'node:fs';
import path, { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  evaluatePublicationGates,
  hasMeaningfulBiography,
  hasPinpointLocator,
  isEligibleForPublicPublication,
} from './import-personalities-core.mjs';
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

const VALID_CONFIDENCE = new Set(['verified', 'strong', 'likely', 'debated', 'legendary']);
const VALID_STATUS = new Set(['draft', 'published', 'archived']);
const NON_PERSON_RE = /^(raja|maharaja|nawab|nizam|sultan|rani)\s+of\s+|\b(additional|context|collective|borderline|kingdom|dynasty rulers|families)\b/i;
const GENERIC_DESC_RE = /\bwas a (documented|central|prominent|classical|ruler|sovereign|physician|king|pioneer|philosopher|minister|architect|saint-poet|mathematician|regional|leading|early|sultan|chief|court|medieval)\b.*\b(figure|scholar|monarch|leader|thinker|composer)\b/i;

export function loadSourceCatalogMap(rootDir = process.cwd()) {
  const catalogJsonPath = path.resolve(rootDir, 'data/personalities/source-catalog.json');
  const map = new Map();
  if (fs.existsSync(catalogJsonPath)) {
    const entries = JSON.parse(fs.readFileSync(catalogJsonPath, 'utf8'));
    for (const c of entries) {
      map.set(c.id, c);
    }
    return map;
  }

  // Fallback to migration SQL if catalog JSON is absent
  const sql = fs.readFileSync(
    path.resolve(rootDir, 'supabase/migrations/20260705000003_rls_security_hardening.sql'),
    'utf8',
  );
  for (const m of sql.matchAll(/\('(src-[a-z0-9-]+)'/g)) {
    map.set(m[1], { id: m[1], source_title: m[1], author_or_institution: 'Migration Catalog', publication_info: '' });
  }
  return map;
}

export function loadSourceCatalogIds(rootDir = process.cwd()) {
  return new Set(loadSourceCatalogMap(rootDir).keys());
}

export const isPinpointCitation = hasPinpointLocator;

export const isSufficientBiography = hasMeaningfulBiography;

export function hasUsableBibliography(catalogEntry) {
  if (!catalogEntry) return false;
  if (typeof catalogEntry.url === 'string' && catalogEntry.url.startsWith('http')) return true;
  const pub = typeof catalogEntry.publication_info === 'string' ? catalogEntry.publication_info.trim() : '';
  const auth = typeof catalogEntry.author_or_institution === 'string' ? catalogEntry.author_or_institution.trim() : '';
  return pub.length >= 20 && auth.length >= 4;
}

export function validateRecords(allRecords, options = {}) {
  const rootDir = options.rootDir ?? process.cwd();
  const minPublishedThreshold = options.minPublishedThreshold ?? 3000;
  const catalogMap = options.catalogMap ?? loadSourceCatalogMap(rootDir);
  const manifestPath = path.resolve(rootDir, 'data/personalities/reconciliation-manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : null;

  const errors = [];
  const seenIds = new Map();
  const seenNorm = new Map();
  const seenSlugs = new Map();
  const aliasIndex = new Map();

  const stats = {
    totalRows: allRecords.length,
    distinctNormalizedNames: 0,
    duplicateIds: 0,
    duplicateCanonicalNormalizedNames: 0,
    duplicateSlugs: 0,
    aliasToCanonicalCandidates: 0,
    resolvedDuplicateHumanIdentities: manifest?.summary?.merged_duplicates_removed ?? 0,
    unresolvedIdentityReviewCandidates: 0,
    sufficientBiographyCount: 0,
    missingBiographyCount: 0,
    missingAchievementsWhereApplicable: 0,
    populatedNotableWorksCount: 0,
    missingNotableWorksCount: 0,
    genericOrInsufficientDescriptionCount: 0,
    validSourceCatalogReferenceCount: 0,
    pinpointCitationCount: 0,
    usableSourceBibliographicCount: 0,
    missingChronologyCount: 0,
    honestUnknownDatesCount: 0,
    byEra: {},
    byRegion: {},
    byOccupationAndCategory: { occupation: {}, category: {} },
    byConfidenceAndStatus: { confidence: {}, status: {} },
    byBatch: {},
    gates: {
      structurallyValid: 0,
      identityReviewed: 0,
      evidenceReviewed: 0,
      editoriallyApproved: 0,
      publishedEvidenceQualified: 0,
    },
    publishedTotal: 0,
    publishedEligible: 0,
    publishedRejectedByGate: {
      structuralOrHistorical: 0,
      identity: 0,
      evidence: 0,
      editorial: 0,
      needsReview: 0,
    },
    draft: 0,
    archived: 0,
  };

  // First pass: index canonical names & check structural constraints
  const parsed = [];
  for (const r of allRecords) {
    stats.byBatch[r._batch ?? 'unknown'] = (stats.byBatch[r._batch ?? 'unknown'] ?? 0) + 1;

    if (!r.id || !r.name) {
      errors.push(`[${r._batch}] Record missing id or name`);
      continue;
    }

    let isStructValid = true;
    if (NON_PERSON_RE.test(r.name)) {
      errors.push(`[${r._batch}] Invalid non-person label detected: ${r.id} (${r.name})`);
      isStructValid = false;
    }

    const norm = normalizePersonalityName(r.name);
    if (!norm) {
      errors.push(`[${r._batch}] Empty normalized_name for ${r.id} (${r.name})`);
      isStructValid = false;
    }
    const slug = r.slug || slugifyHistoricalName(r.name);

    if (seenIds.has(r.id)) {
      stats.duplicateIds++;
      errors.push(`Duplicate ID "${r.id}" in ${r._batch} (previously in ${seenIds.get(r.id)})`);
      isStructValid = false;
    } else {
      seenIds.set(r.id, r._batch);
    }

    if (seenNorm.has(norm)) {
      stats.duplicateCanonicalNormalizedNames++;
      errors.push(`Duplicate normalized_name "${norm}" (${r.id} "${r.name}" in ${r._batch} vs ${seenNorm.get(norm).label})`);
      isStructValid = false;
    } else {
      seenNorm.set(norm, { id: r.id, label: `${r.id} "${r.name}" (${r._batch})` });
    }

    if (seenSlugs.has(slug)) {
      stats.duplicateSlugs++;
      errors.push(`Duplicate slug "${slug}" (${r.id} in ${r._batch} vs ${seenSlugs.get(slug)})`);
      isStructValid = false;
    } else {
      seenSlugs.set(slug, `${r.id} (${r._batch})`);
    }

    for (const yf of ['birth_year', 'death_year', 'active_start_year', 'active_end_year']) {
      if (r[yf] === 0) {
        errors.push(`[${r._batch}] Year zero forbidden in ${yf} for ${r.id} (${r.name})`);
        isStructValid = false;
      }
      if (r[yf] !== null && r[yf] !== undefined && typeof r[yf] !== 'number') {
        errors.push(`[${r._batch}] Non-numeric ${yf} for ${r.id}`);
        isStructValid = false;
      }
    }

    if (!r.era_id || !VALID_ERAS.has(r.era_id)) {
      errors.push(`[${r._batch}] Invalid or missing era_id "${r.era_id}" for ${r.id} (${r.name})`);
      isStructValid = false;
    }

    const desc = typeof r.short_description === 'string' ? r.short_description.trim() : '';
    const badDesc = desc.length < 25 || GENERIC_DESC_RE.test(desc);
    if (badDesc) {
      stats.genericOrInsufficientDescriptionCount++;
      if (desc.length < 25) {
        errors.push(`[${r._batch}] Missing/insufficient short_description for ${r.id} (${r.name})`);
        isStructValid = false;
      }
    }

    const conf = r.confidence ?? 'debated';
    if (!VALID_CONFIDENCE.has(conf)) {
      errors.push(`[${r._batch}] Invalid confidence "${conf}" for ${r.id}`);
      isStructValid = false;
    }

    const status = r.status ?? 'draft';
    if (!VALID_STATUS.has(status)) {
      errors.push(`[${r._batch}] Invalid status "${status}" for ${r.id}`);
      isStructValid = false;
    }

    const catEntry = r.source_catalog_id ? catalogMap.get(r.source_catalog_id) : null;
    if (!catEntry) {
      errors.push(`[${r._batch}] Missing or unknown source_catalog_id "${r.source_catalog_id}" for ${r.id} (${r.name})`);
      isStructValid = false;
    } else {
      stats.validSourceCatalogReferenceCount++;
    }

    if (isStructValid) stats.gates.structurallyValid++;
    parsed.push({ r, norm, slug, status, conf, catEntry, isStructValid, badDesc });
  }

  // Build normalized alias index to detect any remaining alias->canonical collisions
  for (const { r } of parsed) {
    const aliases = [...(r.alternate_names ?? []), ...(r.search_aliases ?? [])];
    for (const al of aliases) {
      const na = normalizePersonalityName(al);
      if (!na) continue;
      if (!aliasIndex.has(na)) aliasIndex.set(na, new Set());
      aliasIndex.get(na).add(r.id);
    }
  }

  // Second pass: evaluate identity, evidence, chronology, editorial approval, and breakdown metrics
  for (const item of parsed) {
    const { r, norm, status, conf, catEntry, isStructValid, badDesc } = item;

    // Check alias collisions against other records' canonical normalized_name
    const matchingCanonical = seenNorm.get(norm);
    let hasAliasCollision = false;
    for (const al of [...(r.alternate_names ?? []), ...(r.search_aliases ?? [])]) {
      const na = normalizePersonalityName(al);
      if (!na) continue;
      const target = seenNorm.get(na);
      if (target && target.id !== r.id) {
        hasAliasCollision = true;
        stats.aliasToCanonicalCandidates++;
        errors.push(`Unresolved alias-to-canonical collision: ${r.id} ("${r.name}") alias "${al}" matches ${target.label}`);
      }
      if (aliasIndex.get(na) && aliasIndex.get(na).size > 1 && target?.id !== r.id) {
        // Shared alias across multiple distinct records without reconciliation
        hasAliasCollision = true;
      }
    }

    const bioOk = isSufficientBiography(r);
    if (bioOk) stats.sufficientBiographyCount++;
    else stats.missingBiographyCount++;

    const hasAch = Array.isArray(r.achievements) && r.achievements.length > 0;
    if (!hasAch && status === 'published') stats.missingAchievementsWhereApplicable++;

    const hasWorks = Array.isArray(r.notable_works) && r.notable_works.length > 0;
    if (hasWorks) stats.populatedNotableWorksCount++;
    else stats.missingNotableWorksCount++;

    const pinpointOk = isPinpointCitation(r.citation_detail);
    if (pinpointOk) stats.pinpointCitationCount++;

    const bibOk = hasUsableBibliography(catEntry);
    if (bibOk) stats.usableSourceBibliographicCount++;

    const hasNumericDate =
      r.birth_year != null || r.death_year != null || r.active_start_year != null || r.active_end_year != null;
    const hasDisplayChron = Boolean(r.century || r.birth_text || r.death_text);
    if (!hasNumericDate && !hasDisplayChron) {
      stats.missingChronologyCount++;
    } else if (!hasNumericDate && hasDisplayChron && r.date_precision !== 'year') {
      stats.honestUnknownDatesCount++;
    }

    if (status === 'draft') stats.draft++;
    else if (status === 'archived') stats.archived++;

    const needsReview = Boolean(r.needs_review);
    if (needsReview) stats.unresolvedIdentityReviewCandidates++;

    const gateStatus = evaluatePublicationGates(r);
    const identityOk = isStructValid && !hasAliasCollision && gateStatus.identityOk;
    if (identityOk) stats.gates.identityReviewed++;

    const evidenceOk = Boolean(catEntry) && bibOk && !badDesc && gateStatus.evidenceOk;
    if (evidenceOk) stats.gates.evidenceReviewed++;

    const editorialOk = status === 'published' && gateStatus.historicalOk && gateStatus.editorialOk;
    if (editorialOk) stats.gates.editoriallyApproved++;

    const fullyEligible =
      isEligibleForPublicPublication(r) &&
      isStructValid &&
      !hasAliasCollision &&
      Boolean(catEntry) &&
      bibOk &&
      !badDesc;

    if (status === 'published') {
      stats.publishedTotal++;
      if (fullyEligible) {
        stats.publishedEligible++;
        stats.gates.publishedEvidenceQualified++;
      } else {
        const failedReasons = [];
        if (!isStructValid || !gateStatus.historicalOk) {
          stats.publishedRejectedByGate.structuralOrHistorical++;
          failedReasons.push('structural/historical');
        }
        if (!identityOk) {
          stats.publishedRejectedByGate.identity++;
          failedReasons.push('identity_reviewed');
        }
        if (needsReview) {
          stats.publishedRejectedByGate.needsReview++;
          failedReasons.push('needs_review=false');
        }
        if (!evidenceOk) {
          stats.publishedRejectedByGate.evidence++;
          failedReasons.push('evidence_reviewed/locator/biography');
        }
        if (!editorialOk) {
          stats.publishedRejectedByGate.editorial++;
          failedReasons.push('editorial_approved');
        }
        errors.push(
          `[${r._batch}] Published record ${r.id} ("${r.name}") failed mandatory publication gate(s): ${failedReasons.join(', ')}`,
        );
      }
    }

    // Breakdown maps
    stats.byEra[r.era_id ?? 'unknown'] = (stats.byEra[r.era_id ?? 'unknown'] ?? 0) + 1;
    stats.byRegion[r.region ?? 'Unspecified'] = (stats.byRegion[r.region ?? 'Unspecified'] ?? 0) + 1;
    const occ = r.occupation?.[0] ?? 'Unspecified';
    const cat = r.categories?.[0] ?? 'Other';
    stats.byOccupationAndCategory.occupation[occ] = (stats.byOccupationAndCategory.occupation[occ] ?? 0) + 1;
    stats.byOccupationAndCategory.category[cat] = (stats.byOccupationAndCategory.category[cat] ?? 0) + 1;
    stats.byConfidenceAndStatus.confidence[conf] = (stats.byConfidenceAndStatus.confidence[conf] ?? 0) + 1;
    stats.byConfidenceAndStatus.status[status] = (stats.byConfidenceAndStatus.status[status] ?? 0) + 1;
  }

  stats.distinctNormalizedNames = seenNorm.size;

  if (stats.gates.publishedEvidenceQualified < minPublishedThreshold) {
    errors.push(
      `Published evidence-qualified unique historical personality count is ${stats.gates.publishedEvidenceQualified}, below required ${minPublishedThreshold} threshold.`,
    );
  }

  return { stats, errors, uniqueCount: seenNorm.size };
}

export function validateDataset(options = {}) {
  const rootDir = options.rootDir ?? process.cwd();
  const baselinePath = path.resolve(rootDir, 'data/personalities/baseline-enrichment.json');
  const batchesDir = path.resolve(rootDir, 'data/personalities/batches');

  const preErrors = [];
  const allRecords = [];

  if (!fs.existsSync(baselinePath)) {
    preErrors.push(`Missing baseline enrichment file: ${baselinePath}`);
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

  const res = validateRecords(allRecords, options);
  res.errors.unshift(...preErrors);
  return res;
}

const argvPath = process.argv[1];
const isDirectCli =
  Boolean(argvPath) &&
  basename(argvPath) === 'validate-batches.mjs' &&
  import.meta.url === pathToFileURL(resolve(argvPath)).href;

if (isDirectCli) {
  const structuralOnly = process.argv.includes('--structural-only');
  const { stats, errors } = validateDataset({
    minPublishedThreshold: structuralOnly ? 0 : 3000,
  });

  console.log(
    structuralOnly
      ? '=== BharatVerse Personality Dataset Structural Validation Report ==='
      : '=== BharatVerse Personality Evidence & Quality Validation Report ===',
  );
  console.log(
    JSON.stringify(
      {
        ...stats,
        errorCount: errors.length,
        validationScopeNote:
          'Automated checks verify structural integrity, canonical uniqueness, approval flags, and locator syntax; they do not substitute for independent human historical fact-checking.',
      },
      null,
      2,
    ),
  );

  if (errors.length > 0) {
    console.error('\nValidation errors (first 30):');
    for (const err of errors.slice(0, 30)) {
      console.error(' -', err);
    }
    process.exit(1);
  }

  if (structuralOnly) {
    console.log(
      `\nPASS (STRUCTURAL ONLY): ${stats.gates.structurallyValid} structurally valid rows; ${stats.gates.publishedEvidenceQualified} records passing structural, locator, and recorded approval flags.`,
    );
  } else {
    console.log(
      `\nPASS (STRUCTURAL + LOCATOR + RECORDED APPROVAL GATES): ${stats.gates.publishedEvidenceQualified} (>= 3,000) distinct published personalities passed all automated checks (0 errors).`,
    );
  }
}
