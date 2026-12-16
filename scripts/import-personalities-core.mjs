/**
 * Import-safe pure helpers for BharatVerse personality dataset preparation.
 * Single authoritative source of truth for citation locator validation and
 * public publication eligibility across the importer, migration generator,
 * validator, and build-time sitemap generator.
 *
 * This module never creates Supabase clients, never reads env secrets,
 * never terminates the host runtime, and never executes CLI entrypoints.
 */
import { normalizePersonalityName, slugifyHistoricalName } from './normalize.mjs';

const GENERIC_CITATION_RE =
  /^(Biographical and historical record of|Documented in .+ reference corpus|Documented in historical scholarship\.?|Documented in Epigraphia Indica corpus|See\s+standard\b)/i;

const MALFORMED_LOCATOR_RE =
  /(?:\b(?:p|pp|ch|chap|vol|vols|pt|sec|no|folio|ms)\.\s*(?:\?+|tbd|n\/?a|0+(?:\s*[–\-]\s*0+)?\b|xx\?|placeholder)|\?\?\?)/i;

export function hasPinpointLocator(detail) {
  if (!detail || typeof detail !== 'string') return false;
  const trimmed = detail.trim();
  if (trimmed.length < 28) return false;
  if (GENERIC_CITATION_RE.test(trimmed)) return false;
  if (MALFORMED_LOCATOR_RE.test(trimmed)) return false;

  const hasExplicitNumericOrRomanPrefix =
    /(?:pp?|ch|chap|vol|vols|pt|sec|no|art|para|fol|folio|ms|plate)\.\s*(?:[IVXLCDM]+\b|\d+[a-z]?(?:\s*[–\-]\s*[A-Za-z0-9]+)?)/i.test(
      trimmed,
    );

  const hasNumberedWordLocator =
    /\b(?:chapter|volume|part|section|book|canto|kanda|mandala|parva|adhyaya|sutra|verse|edict|pillar|rock|copper[- ]?plate|inscription|grant|charter|sanad|farman|folio|catalogue|gazetteer|file|series|box|dossier|bundle)\s+(?:No\.?\s*)?(?:[IVXLCDM]+\b|[A-Za-z0-9./-]*\d+[A-Za-z0-9./-]*)/i.test(
      trimmed,
    );

  const hasNamedEpigraphicCorpus =
    /\b(?:EI|CII|SII|ASIR|EC|HCIP)\s+(?:Vol\.?\s*)?(?:[IVXLCDM]+|\d+)\b|\b(?:Major|Minor)\s+(?:Rock|Pillar)\s+Edict\s+[IVXLCDM\d]+\b/i.test(
      trimmed,
    );

  const hasNamedMonographEntry = /entry\/topic on\s+[^:]{2,}:/i.test(trimmed);

  const hasMultiVolumeEdition = /\b\d+\s+vols?\./i.test(trimmed);

  // Named Title-Case inscription/prashasti (never bare lowercase "an inscription")
  const hasTitledInscription =
    /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Inscription|Prashasti|Prasasti|Copper[- ]?Plate)\b/.test(trimmed);

  return Boolean(
    hasExplicitNumericOrRomanPrefix ||
      hasNumberedWordLocator ||
      hasNamedEpigraphicCorpus ||
      hasNamedMonographEntry ||
      hasMultiVolumeEdition ||
      hasTitledInscription,
  );
}

export function hasMeaningfulBiography(rec) {
  const bio = typeof rec?.biography === 'string' ? rec.biography.trim() : '';
  const desc = typeof rec?.short_description === 'string' ? rec.short_description.trim() : '';
  if (bio.length < 80) return false;
  if (bio.toLowerCase() === desc.toLowerCase()) return false;
  return true;
}

export function evaluatePublicationGates(r) {
  const shortDesc = typeof r?.short_description === 'string' ? r.short_description.trim() : '';
  const famousFor = typeof r?.famous_for === 'string' ? r.famous_for.trim() : '';
  const structOk = Boolean(r && r.id && r.name && r.era_id && shortDesc.length >= 25 && famousFor.length >= 5);
  const historicalOk = r?.is_historical !== false && (r?.confidence ?? 'debated') !== 'legendary';
  const identityOk = Boolean(r?.identity_reviewed === true && !r?.needs_review);
  const evidenceOk = Boolean(
    r?.evidence_reviewed === true &&
      r?.source_catalog_id &&
      hasMeaningfulBiography(r) &&
      hasPinpointLocator(r?.citation_detail),
  );
  const editorialOk = Boolean(r?.editorial_approved === true);
  const eligible = structOk && historicalOk && identityOk && evidenceOk && editorialOk;

  return { structOk, historicalOk, identityOk, evidenceOk, editorialOk, eligible };
}

export function isEligibleForPublicPublication(r) {
  return Boolean(r && r.status === 'published' && evaluatePublicationGates(r).eligible);
}

export function resolveEffectivePublicationState(r, allowPublish = true) {
  const gates = evaluatePublicationGates(r);
  if (r?.status === 'archived') {
    return {
      status: 'archived',
      verified: false,
      needs_review: Boolean(r.needs_review),
      identity_reviewed: Boolean(r.identity_reviewed),
      evidence_reviewed: Boolean(r.evidence_reviewed),
      editorial_approved: Boolean(r.editorial_approved),
      gates,
    };
  }

  const published = Boolean(allowPublish) && r?.status === 'published' && gates.eligible;
  const publishedButRejected = r?.status === 'published' && !gates.eligible;
  return {
    status: published ? 'published' : 'draft',
    verified: Boolean(published && (r.confidence === 'verified' || r.confidence === 'strong')),
    needs_review: Boolean(r?.needs_review || publishedButRejected),
    identity_reviewed: Boolean(r?.identity_reviewed),
    evidence_reviewed: Boolean(r?.evidence_reviewed),
    editorial_approved: Boolean(r?.editorial_approved),
    gates,
  };
}

export function buildImportRow(r, publish = false) {
  const norm = normalizePersonalityName(r.name);
  const slug = r.slug || slugifyHistoricalName(r.name);
  // Default to 'draft' unless explicitly authorized via publish=true AND all shared gates pass.
  const effective = resolveEffectivePublicationState(r, publish);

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
    verified: effective.verified,
    identity_reviewed: effective.identity_reviewed,
    evidence_reviewed: effective.evidence_reviewed,
    editorial_approved: effective.editorial_approved,
    needs_review: effective.needs_review,
    editorial_review_notes: r.identity_review_notes ?? r.editorial_review_notes ?? null,
    status: effective.status,
  };
}
