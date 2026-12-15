const DIACRITIC_MAP = {
  'ā': 'a', 'Ā': 'A', 'ī': 'i', 'Ī': 'I', 'ū': 'u', 'Ū': 'U',
  'ṛ': 'r', 'Ṛ': 'R', 'ṝ': 'r', 'Ṝ': 'R', 'ḷ': 'l', 'Ḷ': 'L',
  'ṃ': 'm', 'Ṃ': 'M', 'ḥ': 'h', 'Ḥ': 'H', 'ṅ': 'n', 'Ṅ': 'N',
  'ñ': 'n', 'Ñ': 'N', 'ṭ': 't', 'Ṭ': 'T', 'ḍ': 'd', 'Ḍ': 'D',
  'ṇ': 'n', 'Ṇ': 'N', 'ś': 's', 'Ś': 'S', 'ṣ': 's', 'Ṣ': 'S',
  'ç': 'c', 'Ç': 'C',
};

export function transliterateDiacritics(input) {
  if (!input) return '';
  let out = '';
  for (const ch of String(input)) {
    out += DIACRITIC_MAP[ch] ?? ch;
  }
  return out.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Canonical normalized-name key matching PostgreSQL `public.normalize_personality_name(text)`.
 */
export function normalizePersonalityName(input) {
  return transliterateDiacritics(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Deterministic URL slug matching PostgreSQL `public.slugify_historical_name(text)`.
 */
export function slugifyHistoricalName(input) {
  return transliterateDiacritics(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
