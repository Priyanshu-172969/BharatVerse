export { formatYear, formatDateRange, formatCentury } from './dates';

export const COLORS = {
  charcoal: '#111315',
  charcoal50: '#1A1E22',
  charcoal100: '#242A30',
  charcoal200: '#2E353D',
  bronze: '#B88746',
  bronzeLight: '#D4A05A',
  saffron: '#D68A28',
  indus: '#4F7A52',
  river: '#4C78A8',
  terracotta: '#C65A3A',
  ink: '#F4F1EA',
  inkSecondary: '#C4BEB3',
  inkMuted: '#8E887E',
} as const;

export const EVIDENCE_TYPES = {
  archaeology: { label: 'Archaeology', color: '#4F7A52' },
  inscriptions: { label: 'Inscriptions', color: '#B88746' },
  coins: { label: 'Numismatics', color: '#D68A28' },
  literary: { label: 'Literary Sources', color: '#4C78A8' },
  foreign: { label: 'Foreign Accounts', color: '#4F7A52' },
  carbon: { label: 'Radiocarbon Dating', color: '#4C78A8' },
  academic: { label: 'Academic Research', color: '#B88746' },
  primary: { label: 'Primary Documents', color: '#C65A3A' },
} as const;

export const CONFIDENCE_LEVELS = {
  verified: { label: 'Well-Attested', segments: 5, color: '#4F7A52' },
  strong: { label: 'Strong Consensus', segments: 4, color: '#4F7A52' },
  likely: { label: 'Supported', segments: 3, color: '#B88746' },
  debated: { label: 'Scholarly Debate', segments: 2, color: '#C65A3A' },
  legendary: { label: 'Traditional / Uncertain', segments: 1, color: '#8E887E' },
} as const;

/**
 * Strictly historical categories only — contemporary politics and generic society
 * sections have been removed to maintain an unmistakable historical archive scope.
 */
export const HISTORICAL_CATEGORIES = [
  { id: 'polity', label: 'Polity & Statecraft', color: '#B88746' },
  { id: 'military', label: 'Battles & Expeditions', color: '#C65A3A' },
  { id: 'archaeology', label: 'Archaeology & Ancient Sites', color: '#4F7A52' },
  { id: 'architecture', label: 'Monuments & Architecture', color: '#B88746' },
  { id: 'inscriptions', label: 'Inscriptions & Manuscripts', color: '#D68A28' },
  { id: 'science', label: 'Science, Math & Universities', color: '#4C78A8' },
  { id: 'religion', label: 'Philosophical & Religious History', color: '#4F7A52' },
  { id: 'literature', label: 'Classical Literature & Arts', color: '#4C78A8' },
  { id: 'economy', label: 'Trade & Economic History', color: '#D68A28' },
  { id: 'maritime', label: 'Maritime Expeditions', color: '#4C78A8' },
  { id: 'law', label: 'Treatises & Administration', color: '#B88746' },
  { id: 'numismatics', label: 'Coins & Epigraphy', color: '#D68A28' },
  { id: 'culture', label: 'Cultural History', color: '#4F7A52' },
] as const;

/**
 * Curated historical entry points shown on the homepage discovery grid.
 */
export const DISCOVERY_GATEWAYS = [
  {
    id: 'ancient-india',
    title: 'Ancient India',
    subtitle: 'Indus Valley, Vedic Age & Mahajanapadas',
    to: '/eras/indus-valley-civilization',
    color: '#4F7A52',
    icon: 'archaeology',
  },
  {
    id: 'medieval-india',
    title: 'Medieval India',
    subtitle: 'Cholas, Rashtrakutas, Delhi Sultanate & Vijayanagara',
    to: '/eras/early-medieval-kingdoms',
    color: '#B88746',
    icon: 'crown',
  },
  {
    id: 'early-modern',
    title: 'Early Modern India',
    subtitle: 'Mughal Empire, Maratha Swarajya & Sikh Empire',
    to: '/eras/early-modern-mughal-maratha',
    color: '#D68A28',
    icon: 'landmark',
  },
  {
    id: 'modern-history',
    title: 'Modern Indian History',
    subtitle: 'Colonial Period, 1857 Uprising & Freedom Struggle',
    to: '/eras/colonial-era-and-independence',
    color: '#C65A3A',
    icon: 'flag',
  },
  {
    id: 'historical-figures',
    title: 'Historical Personalities',
    subtitle: 'Rulers, scholars, astronomers, poets & reformers',
    to: '/people',
    color: '#B88746',
    icon: 'users',
  },
  {
    id: 'dynasties-empires',
    title: 'Dynasties & Empires',
    subtitle: 'Ruling houses across three millennia',
    to: '/dynasties',
    color: '#D68A28',
    icon: 'crown',
  },
  {
    id: 'battles-expeditions',
    title: 'Battles & Expeditions',
    subtitle: 'Kalinga, Panipat, and Chola naval voyages',
    to: '/explore?category=military',
    color: '#C65A3A',
    icon: 'swords',
  },
  {
    id: 'archaeology-sites',
    title: 'Archaeology & Ancient Sites',
    subtitle: 'Harappa, Mohenjo-daro, Dholavira & Mehrgarh',
    to: '/places?type=archaeological_site',
    color: '#4F7A52',
    icon: 'compass',
  },
  {
    id: 'monuments-architecture',
    title: 'Monuments & Architecture',
    subtitle: 'Temples, rock-cut caves, forts & capitals',
    to: '/places?type=monument',
    color: '#B88746',
    icon: 'building',
  },
  {
    id: 'inscriptions-discoveries',
    title: 'Discoveries & Inscriptions',
    subtitle: 'Ashokan edicts, Aryabhatiya & ancient universities',
    to: '/explore?category=inscriptions',
    color: '#4C78A8',
    icon: 'scroll',
  },
] as const;

/**
 * Verified historical quotations with explicit epigraphic or textual provenance.
 */
export const VERIFIED_HISTORICAL_QUOTES = [
  {
    text: 'All men are my children. Just as I desire for my own children that they may obtain welfare and happiness in this world and the next, so do I desire for all men.',
    source: 'Emperor Ashoka, Separate Kalinga Edict I (Dhauli / Jaugada)',
    year: -257,
  },
  {
    text: 'In the happiness of his subjects lies the king\'s happiness; in their welfare his welfare.',
    source: 'Kautilya, Arthashastra (Book I, Chapter 19)',
    year: -300,
  },
  {
    text: 'Just as a man in a boat moving forward sees the stationary objects on the shore as moving backward, so are the stationary stars seen by people at Lanka as moving westward.',
    source: 'Aryabhata, Aryabhatiya (Golapada, Verse 9)',
    year: 499,
  },
  {
    text: 'One should not honor only one\'s own sect and condemn the sects of others; rather, the sects of others ought to be honored for this reason or that.',
    source: 'Emperor Ashoka, Major Rock Edict XII (Girnar / Shahbazgarhi)',
    year: -256,
  },
] as const;

export const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: 'Home' },
  { to: '/explore', label: 'Explore History', icon: 'Compass' },
  { to: '/timeline', label: 'Timeline', icon: 'Clock' },
  { to: '/people', label: 'Historical Figures', icon: 'Users' },
  { to: '/dynasties', label: 'Dynasties & Kingdoms', icon: 'Crown' },
  { to: '/places', label: 'Historical Places', icon: 'MapPin' },
  { to: '/collections', label: 'Collections', icon: 'FolderOpen' },
  { to: '/saved', label: 'Saved Items', icon: 'Bookmark' },
] as const;

export const NAV_SECTIONS = [
  {
    label: 'Archive',
    items: [
      { to: '/', label: 'Home', icon: 'Home' },
      { to: '/explore', label: 'Explore History', icon: 'Compass' },
      { to: '/timeline', label: 'Timeline', icon: 'Clock' },
    ],
  },
  {
    label: 'Chronicles & Entities',
    items: [
      { to: '/people', label: 'Historical Figures', icon: 'Users' },
      { to: '/dynasties', label: 'Dynasties & Kingdoms', icon: 'Crown' },
      { to: '/eras', label: 'Historical Eras', icon: 'Layers' },
      { to: '/places', label: 'Historical Places', icon: 'MapPin' },
    ],
  },
  {
    label: 'Curated Library',
    items: [
      { to: '/collections', label: 'Collections', icon: 'FolderOpen' },
      { to: '/saved', label: 'Saved Items', icon: 'Bookmark' },
    ],
  },
] as const;

export const PLACE_TYPE_LABELS: Record<string, string> = {
  capital: 'Historical Capital',
  archaeological_site: 'Archaeological Site',
  monument: 'Monument & Fort',
  university: 'Center of Learning',
  battlefield: 'Historic Battlefield',
  port: 'Ancient Port',
  sacred_site: 'Historic Sacred Site',
};
