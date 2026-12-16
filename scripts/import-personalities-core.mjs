/**
 * Import-safe pure helpers for BharatVerse personality dataset preparation.
 * This module never creates Supabase clients, never inspects environment secrets,
 * never terminates the host runtime, and never executes CLI entrypoints on import.
 */
import { normalizePersonalityName, slugifyHistoricalName } from './normalize.mjs';

const GENERIC_CITATION_RE =
  /^(Biographical and historical record of|Documented in .+ reference corpus|Documented in historical scholarship\.?)/i;

export function hasPinpointLocator(detail) {
  if (!detail || typeof detail !== 'string') return false;
  const trimmed = detail.trim();
  if (trimmed.length < 28) return false;
  if (GENERIC_CITATION_RE.test(trimmed)) return false;

  // Require an identifiable bibliographic, archival, epigraphic, or primary-treatise locator
  const locatorPattern =
    /(?:entry\/topic on|(?:pp?|ch|chap|vol|vols|pt|sec|no|ed|trans|folio|ms)\.\s*[A-Za-z0-9IVXLCDM]+|\b(?:chapter|volume|part|section|book|sutra|verse|edict|pillar|rock|copper[- ]?plate|inscription|gazetteer|archive|catalogue|treatise|commentary|monograph|prashasti|prasasti|charter|grant|chronicle|memoir|sanad|farman)\b|\b(?:EI|CII|SII|ASIR|EC|HCIP|INSA|OUP)\b|\(\s*[^)]*\d{4}[^)]*\))/i;
  return locatorPattern.test(trimmed);
}

export function hasMeaningfulBiography(rec) {
  const bio = typeof rec?.biography === 'string' ? rec.biography.trim() : '';
  const desc = typeof rec?.short_description === 'string' ? rec.short_description.trim() : '';
  if (bio.length < 80) return false;
  if (bio.toLowerCase() === desc.toLowerCase()) return false;
  return true;
}

export function isEligibleForPublicPublication(r) {
  return Boolean(
    r &&
      r.status === 'published' &&
      r.is_historical !== false &&
      r.editorial_approved === true &&
      r.evidence_reviewed === true &&
      r.identity_reviewed === true &&
      !r.needs_review &&
      hasMeaningfulBiography(r) &&
      hasPinpointLocator(r.citation_detail),
  );
}

export function buildImportRow(r, publish = false) {
  const norm = normalizePersonalityName(r.name);
  const slug = r.slug || slugifyHistoricalName(r.name);
  // Default to 'draft' unless explicitly invoked with --publish AND all editorial/evidence gates pass.
  const isApprovedForPublic = Boolean(publish) && isEligibleForPublicPublication(r);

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
