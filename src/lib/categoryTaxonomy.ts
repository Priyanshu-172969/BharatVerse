/**
 * Canonical taxonomy normalization for BharatVerse historical disciplines and occupational categories.
 * Reconciles Title Case legacy tags ('Freedom Fighter', 'Poet') and lowercase taxonomy keys ('freedom_struggle', 'literature')
 * without collapsing genuinely distinct disciplines.
 */

export interface CategoryOption {
  value: string;
  label: string;
}

export const DIRECTORY_CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'all', label: 'All Roles & Disciplines' },
  { value: 'Ruler', label: 'Rulers, Queens & Polities' },
  { value: 'Military', label: 'Military & Strategists' },
  { value: 'Freedom Fighter', label: 'Freedom Struggle & Reformers' },
  { value: 'Philosopher', label: 'Philosophers & Thinkers' },
  { value: 'Scholar', label: 'Scholars, Historians & Jurists' },
  { value: 'Mathematician', label: 'Mathematicians & Astronomers' },
  { value: 'Physician', label: 'Physicians & Surgeons' },
  { value: 'Poet', label: 'Poets, Writers & Musicians' },
  { value: 'Architecture', label: 'Architects, Sculptors & Arts' },
  { value: 'Administrator', label: 'Administrators, Economists & Mariners' },
];

const CATEGORY_EQUIVALENTS: Record<string, string[]> = {
  ruler: ['Ruler', 'Emperor', 'Monarch', 'Queen', 'polity', 'Polity'],
  polity: ['Ruler', 'Emperor', 'Monarch', 'Queen', 'polity', 'Polity'],
  military: ['Military', 'military'],
  'freedom fighter': ['Freedom Fighter', 'freedom_struggle', 'social_reform', 'Reformer', 'Social Reform'],
  freedom_struggle: ['Freedom Fighter', 'freedom_struggle', 'social_reform', 'Reformer', 'Social Reform'],
  social_reform: ['social_reform', 'Freedom Fighter', 'freedom_struggle', 'Reformer', 'Social Reform'],
  philosopher: ['Philosopher', 'philosophy', 'Religion', 'Religious Founder', 'Patron of Buddhism'],
  philosophy: ['Philosopher', 'philosophy', 'Religion', 'Religious Founder', 'Patron of Buddhism'],
  religion: ['Religion', 'Philosopher', 'philosophy', 'Religious Founder', 'Patron of Buddhism'],
  scholar: ['Scholar', 'Grammarian', 'Linguist', 'Historian', 'historiography', 'Inscriptions', 'Archaeology', 'education', 'Law', 'law'],
  historian: ['Historian', 'historiography', 'Inscriptions', 'Archaeology'],
  historiography: ['Historian', 'historiography', 'Inscriptions', 'Archaeology'],
  law: ['Law', 'law', 'Jurist'],
  mathematician: ['Mathematician', 'Astronomer', 'Science', 'Scientist'],
  astronomer: ['Astronomer', 'Mathematician', 'Science', 'Scientist'],
  science: ['Science', 'Scientist', 'Mathematician', 'Astronomer', 'Physician', 'medicine'],
  physician: ['Physician', 'medicine'],
  medicine: ['Physician', 'medicine'],
  poet: ['Poet', 'Literature', 'literature', 'Dramatist', 'music', 'Patron of Arts'],
  literature: ['Literature', 'literature', 'Poet', 'Dramatist', 'music'],
  music: ['music', 'Poet', 'arts', 'Patron of Arts'],
  architecture: ['Architecture', 'architecture', 'arts', 'Patron of Arts'],
  arts: ['arts', 'Architecture', 'architecture', 'Patron of Arts', 'music'],
  administrator: ['Administrator', 'Diplomacy', 'Economy', 'economy', 'Maritime', 'maritime'],
  economy: ['Economy', 'economy'],
  maritime: ['Maritime', 'maritime'],
};

const LABEL_MAP: Record<string, string> = {
  polity: 'Ruler & Polity',
  ruler: 'Ruler & Polity',
  military: 'Military',
  freedom_struggle: 'Freedom Struggle',
  'freedom fighter': 'Freedom Struggle',
  social_reform: 'Social Reform',
  philosophy: 'Philosophy',
  philosopher: 'Philosopher',
  literature: 'Literature',
  poet: 'Poet & Literature',
  historiography: 'Historiography',
  historian: 'Historian',
  science: 'Science',
  mathematician: 'Mathematician',
  astronomer: 'Astronomer',
  physician: 'Physician',
  medicine: 'Medicine & Ayurveda',
  architecture: 'Architecture',
  arts: 'Arts & Culture',
  music: 'Music',
  law: 'Law & Jurisprudence',
  economy: 'Economy & Trade',
  maritime: 'Maritime',
  education: 'Education',
  archaeology: 'Archaeology',
  inscriptions: 'Epigraphy & Inscriptions',
  numismatics: 'Numismatics',
};

export function normalizeCategoryKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function expandCategoryFilterValues(category: string): string[] {
  const trimmed = category.trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') return [];
  const key = normalizeCategoryKey(trimmed);
  const direct = CATEGORY_EQUIVALENTS[key];
  if (direct) {
    return Array.from(new Set([trimmed, ...direct]));
  }
  const snake = key.replace(/\s+/g, '_');
  const title = trimmed
    .split(/[\s_]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
  return Array.from(new Set([trimmed, key, snake, title].filter(Boolean)));
}

export function formatCategoryLabel(raw: string): string {
  const key = normalizeCategoryKey(raw);
  if (LABEL_MAP[key]) return LABEL_MAP[key];
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function isUndatedPersonality(p: {
  birth_year: number | null;
  death_year?: number | null;
  active_start_year?: number | null;
  active_end_year?: number | null;
}): boolean {
  return (
    p.birth_year == null &&
    p.death_year == null &&
    p.active_start_year == null &&
    p.active_end_year == null
  );
}
